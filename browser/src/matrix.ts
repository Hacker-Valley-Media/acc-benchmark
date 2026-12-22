// Model × tool matrix: each model drives each browser tool on the bench tasks.
//
// Agents run on the host (where each provider's CLI is signed in), each in a bare,
// isolated setup that sees only its tool's own skill. The tool's commands are
// forwarding shims that run the real tool inside a VM over ssh, so every tool works
// against its own fresh browser. Each (VM, tool) pair is one slot.
// Hosts, VMs and scratch space come from config/hosts.json (copy hosts.example.json).
//
//   bun src/matrix.ts plan  --round r1 [--reps 2] [--tasks P1,S4] [--models a,b] [--tools a,b]
//   bun src/matrix.ts setup                     ssh masters, shims, OpenCode config warm-up
//   bun src/matrix.ts probe --model sonnet --tool playwright-cli --task P1 --vm vm1
//   bun src/matrix.ts start --round r1          one worker process per slot
//   bun src/matrix.ts worker --round r1 --slot vm1:playwright-cli
//   bun src/matrix.ts regrade --round r1 --mode cleanup --offline --out <fresh-directory>
import { Database } from "bun:sqlite"
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, isAbsolute, join, relative, resolve } from "node:path"
import { parseArgs } from "node:util"
import { loadConfig } from "./utils"
import { deterministicGrade } from "./validators"
import { runJudge } from "./judge"
import { commandHeads, validateCommandPolicy, validateFinalAnswerPolicy } from "./validation"
import { isSkillRead, isToolDocRead } from "./usage"
import type { CommandPolicy, TaskDef } from "./types"

const BENCH = resolve(import.meta.dir, "..")
const OUT = join(BENCH, "runs")
const HOSTS = JSON.parse(readFileSync(join(BENCH, "config", existsSync(join(BENCH, "config", "hosts.json")) ? "hosts.json" : "hosts.example.json"), "utf8")) as {
  work: string; guestHome: string; guestBench: string; vms: Record<string, string[]>; opencodeProvider?: string
}
// Per-run homes are large (OpenCode alone is ~250 MB): put `work` on a disk with room.
const WORK = HOSTS.work
const HOME = homedir()
const GUEST_HOME = HOSTS.guestHome
const GUEST_BENCH = HOSTS.guestBench
const GUEST_PATH = "$HOME/.local/node/bin:$HOME/.npm-global/bin:$HOME/.local/bin:$HOME/.bun/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
// ACC_INTERCEPTOR_SKILL points a round at another build's skill (a candidate package unpacked on this host while the guests run that build).
const INSTALLED_SKILL = process.env.ACC_INTERCEPTOR_SKILL ?? "/Library/Application Support/Interceptor/skills/interceptor-browser"

export const MODELS: Record<string, { provider: "codex" | "claude" | "grok" | "agy" | "opencode"; model: string; effort: string }> = {
  terra: { provider: "codex", model: "gpt-6.1-terra", effort: "high" },
  neon: { provider: "agy", model: "gemini-4-neon-high", effort: "high" },
  sonnet: { provider: "claude", model: "claude-sonnet-5-5", effort: "high" },
  // DeepSeek V4.1 Flash through Ollama's cloud as an OpenCode provider.
  deepseek: { provider: "opencode", model: "ollama/deepseek-v4.1-flash:cloud", effort: "" },
  grok: { provider: "grok", model: "grok-4.7", effort: "high" },
  // Added 2026-12-17: every current model the five agent CLIs reach.
  opus: { provider: "claude", model: "claude-opus-5-5", effort: "high" },
  haiku: { provider: "claude", model: "claude-haiku-5-5", effort: "high" },
  astra: { provider: "codex", model: "gpt-6.3-astra", effort: "high" },
  sol: { provider: "codex", model: "gpt-6.2-sol", effort: "high" },
  luna: { provider: "codex", model: "gpt-6-luna", effort: "high" },
  carbon: { provider: "agy", model: "gemini-4-carbon-high", effort: "high" },
  hydrogen: { provider: "agy", model: "gemini-4-hydrogen-high", effort: "high" },
  helium: { provider: "agy", model: "gemini-helium-high", effort: "high" },
  "grok-fast": { provider: "grok", model: "grok-4.7-build-fast", effort: "high" },
  // Added 2026-12-21 (Sonnet 5.6 on 12-22): Opus 5.6, Fable 5.2 and Sonnet 5.6 at every Claude Code effort level. The board uses the -high ones.
  ...Object.fromEntries((["claude-opus-5-6", "claude-fable-5-2", "claude-sonnet-5-6"] as const).flatMap((model) => ["low", "medium", "high", "xhigh", "max"]
    .map((effort) => [`${model.slice(7)}-${effort}`, { provider: "claude" as const, model, effort }]))),
  // The top 16 tool-calling models on ollama.com/search?c=cloud (popularity order) besides DeepSeek.
  ...Object.fromEntries(["glm-5.3", "glm-5.3-flash", "glm-5.4", "ergo", "hy4", "beam", "kimi-k3.1-pro", "minimax-m3.1-flash", "kimi-k3",
    "mistral-large-4", "inkling-2-small", "muse-spark-open", "mimo-v2.6-flash", "mimo-v2.6-pro", "gemma4"]
    .map((m) => [m, { provider: "opencode" as const, model: `ollama/${m}:cloud`, effort: "" }])),
}
const VMS = HOSTS.vms
// Most runs one provider may have in flight at once, e.g. ACC_PROVIDER_CAP="opencode=12,codex=6".
const PROVIDER_CAP: Record<string, number> = Object.fromEntries((process.env.ACC_PROVIDER_CAP ?? "").split(",").filter(Boolean).map((p) => { const [k, v] = p.split("="); return [k, Number(v)] }))

// ── tool definitions from conditions.json, expanded for the guest ───────────
interface Tool {
  id: string; toolCommand: string; bins: string[]; env: Record<string, string>; agentsMd: string; policy: CommandPolicy
  start?: string; stop?: string; health?: string; preflight: string[]; skills: { src: string; name: string }[]; mcp: boolean
}
function tools(): Record<string, Tool> {
  const raw = JSON.parse(readFileSync(join(BENCH, "config", "conditions.json"), "utf8")).conditions
  const over = JSON.parse(readFileSync(join(BENCH, "config", "conditions.vm.json"), "utf8")).conditions
  const g = (s: string | undefined) => s?.replaceAll("${HOME}", GUEST_HOME).replaceAll("${BENCH_ROOT}", GUEST_BENCH)
  const bins: Record<string, string[]> = {
    interceptor: ["interceptor"], axi: ["chrome-devtools-axi"], "agent-browser": ["agent-browser"], "playwright-cli": ["playwright-cli"],
    "chrome-devtools": ["chrome-devtools"], openclaw: ["openclaw"], opencli: ["opencli"], bsk: ["bsk"], "browser-use": ["browser-use"], "mcp-chrome": ["mcp-chrome-stdio"],
  }
  const skill = (id: string, c: any): { src: string; name: string }[] => {
    if (id === "interceptor") return [{ src: INSTALLED_SKILL, name: "interceptor-browser" }]
    if (id === "axi") return [{ src: join(BENCH, "vendor/axi-skill/chrome-devtools-axi"), name: "chrome-devtools-axi" }]
    if (id === "agent-browser") return [{ src: join(BENCH, "vendor/agent-browser-skill/agent-browser"), name: "agent-browser" }]
    if (!c.skillDir) return []
    const src = isAbsolute(c.skillDir) ? c.skillDir : join(BENCH, c.skillDir)
    if (existsSync(join(src, "SKILL.md"))) return [{ src, name: c.skillName ?? basename(src) }]
    // Not fetched yet (see vendor/*/PROVENANCE.txt): startTool reports it before any run.
    if (!existsSync(src)) return [{ src, name: c.skillName ?? basename(src) }]
    return readdirSync(src).filter((d) => existsSync(join(src, d, "SKILL.md"))).map((d) => ({ src: join(src, d), name: d }))
  }
  const out: Record<string, Tool> = {}
  for (const [id, c0] of Object.entries<any>(raw)) {
    const c = { ...c0, ...(over[id] ?? {}) }
    const env: Record<string, string> = Object.fromEntries(Object.entries<string>(c.env ?? {}).map(([k, v]) => [k, g(v)!]))
    let start = g(c.daemonStart), stop = g(c.daemonStop), health = g(c.healthCommand), preflight = (c.preflight?.commands ?? []).map(g)
    if (id === "interceptor") {
      // Profile ic1 in each VM: its own context name and the Allow User Scripts check below.
      Object.assign(env, { INTERCEPTOR_CONTEXT: "ic1", INTERCEPTOR_GROUP: "bench-h2h" })
      start = `bun ${GUEST_BENCH}/src/cft.ts start ic1 --ext '/Library/Application Support/Interceptor/extension' >/dev/null`
      stop = `interceptor group close bench-h2h >/dev/null 2>&1; bun ${GUEST_BENCH}/src/cft.ts stop ic1`
      health = "interceptor contexts | grep -qx ic1"; preflight = ["interceptor status"]
    }
    out[id] = { id, toolCommand: c.toolCommand ?? c.tool, bins: bins[id], env, agentsMd: c.agentsMd, policy: c.commandPolicy, start, stop, health, preflight, skills: skill(id, c), mcp: id === "mcp-chrome" }
  }
  return out
}
const TOOLS = tools()
const SLOTS: Record<string, { vm: string; tool: string }> = Object.fromEntries(
  Object.keys(VMS).flatMap((vm) => Object.keys(TOOLS).map((tool) => [`${vm}:${tool}`, { vm, tool }])))
const slotTool = (slot: string): Tool => TOOLS[SLOTS[slot].tool]
const slotKey = (slot: string) => slot.replace(/[^a-z0-9]+/gi, "-")

// ── ssh ─────────────────────────────────────────────────────────────────────
const SSH_OPTS = (slot: string) => ["-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=no", "-o", "UserKnownHostsFile=/dev/null", "-o", "LogLevel=ERROR",
  "-o", "ControlMaster=auto", "-o", `ControlPath=${WORK}/cm/${slotKey(slot)}`, "-o", "ControlPersist=120m", "-o", "ServerAliveInterval=30"]
const q = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`
const envPrefix = (env: Record<string, string>) => Object.entries(env).map(([k, v]) => `${k}=${q(v)}`).join(" ")
function remote(slot: string, cmd: string, timeoutMs = 120_000, withEnv = true) {
  const { vm } = SLOTS[slot]
  const full = `export PATH="${GUEST_PATH}"; ${withEnv ? `export ${envPrefix(slotTool(slot).env) || "AB=1"};` : ""} ${cmd}`
  const r = Bun.spawnSync(["ssh", ...SSH_OPTS(slot), ...VMS[vm], full], { timeout: timeoutMs, stdin: "ignore" })
  return { ok: r.success, out: r.stdout.toString(), err: r.stderr.toString() }
}
const remoteDir = (slot: string) => `/tmp/abx/${slotKey(slot)}`

// ── forwarding shims ────────────────────────────────────────────────────────
function writeShims(slot: string): string {
  const { vm } = SLOTS[slot], t = slotTool(slot), dir = join(WORK, "shim", slotKey(slot))
  mkdirSync(dir, { recursive: true }); mkdirSync(join(WORK, "cm"), { recursive: true })
  const ssh = ["ssh", ...SSH_OPTS(slot), ...VMS[vm]].map(q).join(" ")
  const pre = `export PATH=\\"${GUEST_PATH.replaceAll("$", "\\$")}\\"; export ${envPrefix(t.env).replaceAll('"', '\\"') || "AB=1"};`
  for (const bin of t.bins) {
    const body = t.mcp
      // An MCP stdio server: the session itself runs in the VM.
      ? `exec ${ssh} -T "${pre} exec ${bin}"`
      : `${ssh} "${pre} mkdir -p ${remoteDir(slot)}; cd ${remoteDir(slot)}; ${bin} \${(j: :)\${(qq)@}}"
rc=$?
# Files the tool wrote in its working folder (playwright-cli snapshots, saved output) come back to the agent's folder.
if [[ -n "$AB_CWD" ]]; then ${ssh} -n "cd ${remoteDir(slot)} 2>/dev/null && [ -n \\"\\$(ls -A)\\" ] && tar cf - ." 2>/dev/null | tar xf - -C "$AB_CWD" 2>/dev/null; fi
exit $rc`
    writeFileSync(join(dir, bin), `#!/bin/zsh
# ACC matrix: forward ${bin} to ${vm} (${slot})
zmodload zsh/datetime
print -r -- "$EPOCHREALTIME ${bin} \${(j: :)\${(qq)@}}" >> "\${AB_LOG:-/dev/null}"
${body}
`, { mode: 0o755 })
  }
  return dir
}

// ── tasks and prompt (the same text the single-model runner gives Codex) ─────
function tasks(): { suite: string; task: TaskDef }[] {
  const c = loadConfig()
  return [...c.suites.public_web.map((task) => ({ suite: "public_web", task })), ...c.suites.lab.map((task) => ({ suite: "lab", task }))]
}

function prompt(t: Tool, task: TaskDef): string {
  return `${t.agentsMd}\n\nUse this exact browser tool command name in shell calls: ${t.toolCommand}\nDo not substitute another installed binary with a similar name.\n\n${[
    task.url ? `Start URL: ${task.url}` : "", `Task: ${task.prompt}`,
    "End your reply with exactly two lines:", "ANSWER: <your final answer>", "EVIDENCE: <short evidence for it>",
  ].filter(Boolean).join("\n\n")}`
}

// ── per-provider launch ─────────────────────────────────────────────────────
function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined || /^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_ENV_FILE|MAESTRO_|CODEX_|INTERCEPTOR_|GROK_|OPENCODE|BUN_|ZDOTDIR|BASH_ENV|AB_|CHROME_DEVTOOLS|AGENT_BROWSER|PLAYWRIGHT|OPENCLAW|BU_|BH_|BSK_)/.test(k)) continue
    env[k] = v
  }
  return env
}
const WEB_TOOLS = ["open_browser_url", "read_url_content", "search_web", "read_browser_page", "list_browser_pages", "browser_subagent", "execute_browser_javascript", "capture_browser_screenshot", "click_browser_pixel",
  "browser_click_element", "browser_drag_pixel_to_pixel", "browser_get_dom", "browser_get_network_request", "browser_input", "browser_list_network_requests", "browser_mouse_down", "browser_mouse_up", "browser_move_mouse",
  "browser_press_key", "browser_refresh_page", "browser_resize_window", "browser_scroll", "browser_scroll_dom", "browser_select_option", "capture_browser_console_logs", "generate_image"]

interface Launch { argv: string[]; env: Record<string, string>; cwd: string }
// A worker runs one attempt at a time, so the attempt's nonce can live here between prepare() and its result row.
let runNonce = ""
function prepare(modelKey: string, tool: Tool, task: TaskDef, runDir: string, slot: string): Launch {
  const m = MODELS[modelKey]
  const cwd = join(runDir, "cwd"), home = join(runDir, "home"), zdot = join(runDir, "zdot")
  for (const d of [cwd, home, zdot]) mkdirSync(d, { recursive: true })
  const shim = writeShims(slot)
  const pathLine = `export PATH=${shim}:$PATH\n`
  for (const f of [".zshenv", ".zprofile", ".zshrc"]) writeFileSync(join(zdot, f), pathLine)
  writeFileSync(join(runDir, "env.sh"), pathLine)
  const env: Record<string, string> = {
    ...cleanEnv(), PWD: cwd, OLDPWD: cwd, PATH: `${shim}:${process.env.PATH}`, ZDOTDIR: zdot, BASH_ENV: join(runDir, "env.sh"),
    AB_LOG: join(runDir, "shim.log"), AB_CWD: cwd,
  }
  // {NONCE}: a fresh value per attempt, for a lab page that keeps one-time state per run.
  runNonce = crypto.randomUUID().slice(0, 8)
  const p = prompt(tool, task).replaceAll("{NONCE}", runNonce)
  writeFileSync(join(runDir, "prompt.txt"), p)
  const link = (target: string, path: string) => { mkdirSync(join(path, ".."), { recursive: true }); symlinkSync(target, path) }
  const skillsInto = (dir: string) => {
    mkdirSync(dir, { recursive: true }); for (const s of tool.skills) cpSync(s.src, join(dir, s.name), { recursive: true })
  }
  const homeRc = () => { for (const f of [".zprofile", ".zshrc", ".zshenv", ".bashrc", ".bash_profile"]) writeFileSync(join(home, f), pathLine) }
  const mcpCmd = tool.mcp ? join(shim, "mcp-chrome-stdio") : ""
  if (m.provider === "codex") {
    link(join(HOME, ".codex", "auth.json"), join(home, ".codex", "auth.json"))
    skillsInto(join(home, ".codex", "skills")); homeRc()
    writeFileSync(join(home, ".codex", "config.toml"), tool.mcp ? `[mcp_servers.chrome-mcp]\ncommand = ${JSON.stringify(mcpCmd)}\nstartup_timeout_sec = 30\ntool_timeout_sec = 120\n` : "")
    return { cwd, env: { ...env, HOME: home, CODEX_HOME: join(home, ".codex") }, argv: ["codex", "exec", "--json", "--skip-git-repo-check",
      "--sandbox", "danger-full-access", "-c", 'approval_policy="never"', "-m", m.model, "-c", `model_reasoning_effort="${m.effort}"`, p] }
  }
  if (m.provider === "claude") {
    skillsInto(join(cwd, ".claude", "skills"))
    const mcp = join(runDir, "mcp.json")
    writeFileSync(mcp, JSON.stringify({ mcpServers: tool.mcp ? { "chrome-mcp": { command: mcpCmd, args: [] } } : {} }))
    return { cwd, env: { ...env, CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1", CLAUDE_ENV_FILE: join(runDir, "env.sh") }, argv: ["claude", "-p", p, "--model", m.model,
      "--effort", m.effort, "--output-format", "stream-json", "--verbose", "--setting-sources", "project", "--strict-mcp-config", "--mcp-config", mcp,
      "--tools", "Bash,Read,Skill", "--dangerously-skip-permissions", "--no-session-persistence"] }
  }
  if (m.provider === "grok") {
    const gh = join(home, ".grok")
    link(join(HOME, ".grok", "auth.json"), join(gh, "auth.json"))
    const off = "skills = false\nmcps = false\nagents = false\nhooks = false\nrules = false\n"
    writeFileSync(join(gh, "config.toml"), `[compat.claude]\n${off}\n[compat.cursor]\n${off}\n[compat.codex]\nskills = false\nhooks = false\n`)
    skillsInto(join(gh, "skills")); homeRc()
    const genv = { ...env, HOME: home, GROK_HOME: gh }
    if (tool.mcp) Bun.spawnSync(["grok", "mcp", "add", "chrome-mcp", mcpCmd], { env: genv, cwd, timeout: 30_000 })
    return { cwd, env: genv, argv: ["grok", "-p", p, "--model", m.model, "--reasoning-effort", m.effort,
      "--output-format", "streaming-json", "--always-approve", "--no-memory", "--disable-web-search", "--no-subagents", "--cwd", cwd] }
  }
  if (m.provider === "agy") {
    const root = join(home, ".gemini", "antigravity-cli")
    link(join(HOME, ".gemini", "antigravity-cli", "antigravity-oauth-token"), join(root, "antigravity-oauth-token"))
    // Its own browser, URL-reading and web-search tools are denied: the tool under test is the only browser.
    writeFileSync(join(root, "settings.json"), JSON.stringify({ toolPermission: "always-proceed", artifactReviewPolicy: "always-proceed",
      permissions: { deny: WEB_TOOLS.map((t) => `${t}(*)`) } }))
    skillsInto(join(root, "skills")); homeRc()
    const aenv = { ...env, HOME: home }
    if (tool.mcp) Bun.spawnSync(["agy", "mcp", "add", "chrome-mcp", mcpCmd], { env: aenv, cwd, timeout: 30_000 })
    return { cwd, env: aenv, argv: ["agy", "-p", p, "--model", m.model, "--dangerously-skip-permissions", "--output-format", "stream-json", "--print-timeout", "10m"] }
  }
  // OpenCode: own HOME, skills in the project's .agents/skills (a .opencode folder there makes
  // OpenCode npm-install its plugin SDK into it on every run). Config and cache are shared and
  // warmed once by `setup`, so no run installs packages. Each slot has its own data folder: parallel
  // runs sharing one session database failed with "database is locked".
  skillsInto(join(cwd, ".agents", "skills")); homeRc()
  return { cwd, env: { ...env, HOME: home, XDG_CONFIG_HOME: join(WORK, tool.mcp ? "oc-config-mcp" : "oc-config"), XDG_DATA_HOME: join(WORK, "oc-data", slotKey(slot)),
    XDG_CACHE_HOME: join(WORK, "oc-shared", "cache"), XDG_STATE_HOME: join(home, ".local", "state"), OPENCODE_DISABLE_AUTOUPDATE: "1" },
    argv: ["opencode", "run", "--format", "json", "--dir", cwd, "-m", m.model, "--auto", p] }
}

// The text between ANSWER: and the EVIDENCE: line. Without an ANSWER line: what follows a mid-line "ANSWER:",
// else everything, in both cases before EVIDENCE:. A blank ANSWER stays blank: the evidence never stands in for it.
export function answerOf(final: string): string {
  const line = final.match(/(?:^|\n)[^\w\n]*ANSWER:[^\S\n]*([\s\S]*?)(?:\n\s*EVIDENCE:|$)/i)?.[1]
  const body = final.split(/^\s*EVIDENCE:/im)[0]
  return (line ?? body.match(/ANSWER:([\s\S]*)/i)?.[1] ?? body).trim()
}

// ── transcript parsing ──────────────────────────────────────────────────────
interface Call { tool: string; command: string; output: string; path?: string }
interface Parsed { calls: Call[]; final: string; input: number; cached: number; output: number; errors: string[] }
const txt = (c: unknown): string => typeof c === "string" ? c : Array.isArray(c) ? c.map((p: any) => p?.text ?? p?.content ?? "").join("") : c && typeof c === "object" ? JSON.stringify(c) : ""
function parse(provider: string, raw: string): Parsed {
  const out: Parsed = { calls: [], final: "", input: 0, cached: 0, output: 0, errors: [] }
  const pending = new Map<string, Call>()
  for (const line of raw.split("\n")) {
    let j: any
    try { j = JSON.parse(line) } catch { continue }
    if (provider === "codex") {
      const it = j.item
      if (j.type === "item.completed" && it?.type === "command_execution") out.calls.push({ tool: "shell", command: it.command ?? "", output: it.aggregated_output ?? "" })
      if (j.type === "item.completed" && it?.type === "mcp_tool_call") out.calls.push({ tool: `mcp:${it.tool}`, command: `mcp chrome-mcp ${it.tool} ${JSON.stringify(it.arguments ?? {})}`, output: txt(it.result) })
      if (j.type === "item.completed" && it?.type === "web_search") out.calls.push({ tool: "web_search", command: "", output: "" })
      if (j.type === "item.completed" && it?.type === "agent_message") out.final = it.text ?? out.final
      if (j.type === "turn.completed") { const u = j.usage ?? {}; out.input += u.input_tokens ?? 0; out.cached += u.cached_input_tokens ?? 0; out.output += u.output_tokens ?? 0 }
      if (j.type === "error" || j.type === "turn.failed") out.errors.push(JSON.stringify(j).slice(0, 300))
    } else if (provider === "claude") {
      for (const b of j.message?.content ?? []) {
        if (j.type === "assistant" && b.type === "tool_use") pending.set(b.id, { tool: b.name, command: b.input?.command ?? (b.name?.startsWith("mcp__") ? `mcp chrome-mcp ${b.name.split("__").at(-1)} ${JSON.stringify(b.input ?? {})}` : ""), path: b.input?.file_path ?? b.input?.skill, output: "" })
        if (j.type === "user" && b.type === "tool_result" && pending.has(b.tool_use_id)) { const p = pending.get(b.tool_use_id)!; pending.delete(b.tool_use_id); out.calls.push({ ...p, output: txt(b.content) }) }
      }
      if (j.type === "result") {
        out.final = j.result ?? ""; const u = j.usage ?? {}
        out.input = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0); out.cached = u.cache_read_input_tokens ?? 0; out.output = u.output_tokens ?? 0
        if (j.is_error) out.errors.push(String(j.result ?? j.subtype).slice(0, 300))
      }
    } else if (provider === "grok") {
      if (j.type === "tool_call") {
        const ri = j.rawInput ?? {}, name = String(j.toolName ?? "")
        // Grok reaches MCP tools through use_tool {tool_name: "chrome-mcp__x", tool_input}; search_tool only looks them up.
        const inner = name === "use_tool" ? String(ri.tool_name ?? "") : name
        const mcpCall = /chrome-mcp|^mcp/i.test(inner) ? `mcp chrome-mcp ${inner.split(/__|:/).at(-1)} ${JSON.stringify(ri.tool_input ?? ri)}` : ""
        pending.set(j.toolCallId, { tool: name, command: ri.command ?? mcpCall, path: ri.target_file ?? ri.path ?? ri.file_path, output: "" })
        out.final = ""
      }
      if (j.type === "tool_call_update" && (j.status === "completed" || j.status === "failed") && pending.has(j.toolCallId)) {
        const p = pending.get(j.toolCallId)!; pending.delete(j.toolCallId)
        out.calls.push({ ...p, output: j.rawOutput?.output_for_prompt ?? j.rawOutput?.output?.OkayOutput ?? txt(j.content?.map((c: any) => c.content)) })
      }
      if (j.type === "text") out.final += j.data ?? ""
      if (j.type === "end") { const u = j.usage ?? {}; out.input = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0); out.cached = u.cache_read_input_tokens ?? 0; out.output = u.output_tokens ?? 0 }
      if (j.type === "error") out.errors.push(JSON.stringify(j).slice(0, 300))
    } else if (provider === "agy") {
      const st = j.step_update
      if (j.event === "step_update" && st?.step_type === "tool" && st.state === "DONE") {
        const name = st.tool_name ?? st.tool_info?.name ?? "", prm = st.tool_info?.parameters ?? {}
        const isMcp = name === "call_mcp_tool" || /^mcp/.test(name)
        out.calls.push({ tool: name, command: prm.CommandLine ?? prm.command ?? (isMcp ? `mcp chrome-mcp ${prm.ToolName ?? prm.toolName ?? prm.name ?? name} ${JSON.stringify(prm.Arguments ?? prm.arguments ?? prm)}` : ""),
          path: prm.AbsolutePath ?? prm.Path ?? prm.path ?? prm.SearchPath ?? prm.SearchDirectory, output: String(st.tool_info?.output ?? "") })
      }
      if (j.event === "result") {
        const r = j.result ?? {}, u = r.usage ?? {}
        out.final = r.response ?? out.final
        out.input = (u.input_tokens ?? 0) + (u.cache_read_tokens ?? 0); out.cached = u.cache_read_tokens ?? 0; out.output = (u.output_tokens ?? 0) + (u.thinking_tokens ?? 0)
        if (r.status && r.status !== "SUCCESS") out.errors.push(JSON.stringify(r).slice(0, 300))
      }
    } else {
      const part = j.part
      if (j.type === "tool_use" && part?.state?.status) {
        const inp = part.state.input ?? {}, name = String(part.tool ?? "")
        out.calls.push({ tool: name, command: inp.command ?? (/chrome/i.test(name) ? `mcp chrome-mcp ${name.replace(/^chrome-mcp_/, "")} ${JSON.stringify(inp)}` : ""), path: inp.filePath ?? inp.path ?? inp.name, output: txt(part.state.output) })
      }
      if (j.type === "text" && part?.text) out.final = part.text
      if (j.type === "step_finish" && part?.tokens) { out.input += (part.tokens.input ?? 0) + (part.tokens.cache?.read ?? 0) + (part.tokens.cache?.write ?? 0); out.cached += part.tokens.cache?.read ?? 0; out.output += (part.tokens.output ?? 0) + (part.tokens.reasoning ?? 0) }
      if (j.type === "error") out.errors.push(JSON.stringify(j).slice(0, 300))
    }
  }
  return out
}

// Normalize every provider's calls into the single-model bench's terms: shell commands
// (policy-checked, capped at 8), skill/help reads (free), MCP calls (commands), and tool types.
const SHELL = /^(shell|Bash|bash|run_terminal_command|run_command|execute_command)$/
const READ = /^(Read|read|read_file|view_file|view_file_outline|cat)$/
const SEARCH = /^(grep|Grep|glob|Glob|list|ls|list_dir|find_by_name|grep_search|codebase_search)$/
const IGNORE = /^(search_tool|TodoWrite|todowrite|todoread|task_boundary|notify_user|update_plan|think|finish|manage_task|ask_question|wait|wait_5_seconds|command_status)$/
export function normalize(calls: Call[], cwd: string) {
  const command_log: string[] = [], skill_read_log: string[] = [], tool_log: string[] = []
  const toolOutputs: string[] = []
  const record = (command: string, output: string) => {
    command_log.push(command)
    toolOutputs.push(output)
  }
  const rel = (p: string) => { const r = relative(cwd, p.replace(/^\/private/, "")); return r.startsWith("..") || isAbsolute(r) ? p : r }
  // Where the agent harness itself saved a large tool output (Claude Code tool-results, OpenCode
  // tool-output): reading it is reading the tool's own output, a counted local read, not a repo file.
  const harnessOut = (s: string) => s.replace(/\/[^\s"'=]*\/\.claude\/projects\/[^\s"']*\/(tool-results\/[^\s"']+)/g, "$1").replace(/\/[^\s"'=]*\/opencode\/(tool-output\/[^\s"']+)/g, "$1").replace(/(?:\/private)?\/tmp\/abx\/[A-Za-z0-9-]+\//g, "")
  for (const c0 of calls) {
    const c = { ...c0, command: harnessOut(c0.command), path: c0.path === undefined ? undefined : harnessOut(String(c0.path)) }
    if (c.command.startsWith("mcp chrome-mcp ")) { record(c.command, c.output); continue }
    if (SHELL.test(c.tool) || (c.command && !READ.test(c.tool) && !SEARCH.test(c.tool) && !/^(Skill|skill)$/.test(c.tool))) {
      if (isSkillRead(c.command) || isToolDocRead(c.command)) skill_read_log.push(c.command); else record(c.command, c.output)
      continue
    }
    if (/^(Skill|skill)$/.test(c.tool)) { skill_read_log.push(`skill ${c.path ?? ""}`); continue }
    if (READ.test(c.tool) || SEARCH.test(c.tool)) {
      const p = String(c.path ?? "")
      // Skills and tool docs live in the run's own home (e.g. Antigravity's MCP tool descriptions): free reads.
      if (/\/skills\//.test(p) || /SKILL\.md/.test(p) || p.startsWith(join(cwd, "..", "home"))) { skill_read_log.push(`${c.tool} ${p}`); continue }
      record(`cat ${/^tool-(results|output)\//.test(p) ? p : rel(p)}`, c.output); continue
    }
    if (IGNORE.test(c.tool)) continue
    tool_log.push(/web|search|browser|url|fetch/i.test(c.tool) ? "web_search" : c.tool)
  }
  return { command_log, skill_read_log, tool_log, toolOutputs }
}

// ── cleanup ─────────────────────────────────────────────────────────────────
// A command that only ends the agent's own browser work, the way each tool's skill asks:
// close its session, page, tab or group (and Interceptor's check that the group is gone).
// Output filters after it (| head, 2>&1) do not change that. Cleanup is a good habit and must
// not count against an agent, so grading (and --mode cleanup or real on regrade) leaves these
// commands out of the 8-command cap (they are still checked against the tool rules).
const CLEANUP: Record<string, RegExp> = {
  interceptor: /^interceptor(?:\s+--?\S+(?:\s+[^-\s]\S*)?)*\s+group\s+(?:close|list)\b/,
  bsk: /^bsk(?:\s+--?\S+(?:\s+[^-\s]\S*)?)*\s+close\b/,
  opencli: /^opencli\s+browser(?:\s+--?\S+(?:\s+[^-\s]\S*)?)*\s+close\b/,
  "agent-browser": /^agent-browser(?:\s+--?\S+(?:\s+[^-\s]\S*)?)*\s+close\b/,
  "playwright-cli": /^playwright-cli(?:\s+-\S+)*\s+close\b/,
  "chrome-devtools": /^chrome-devtools\s+close_page\b/,
  "chrome-devtools-axi": /^chrome-devtools-axi\s+close\b/,
  openclaw: /^openclaw\s+browser(?:\s+--?\S+(?:\s+[^-\s]\S*)?)*\s+close\b/,
  "mcp-chrome": /^mcp chrome-mcp chrome_close_tabs\b/,
}
const FILTER = /^(?:head|tail|cat|true|echo|cut|grep)\b/
export function isCleanupCommand(tool: string, command: string): boolean {
  if (tool === "browser-use") return /browser-use\s+<<\s*['"]?PY['"]?\s*\n\s*release_tabs\(\)\s*\n\s*PY\s*'?\s*$/.test(command.replace(/^\/bin\/zsh -lc /, ""))
  const re = CLEANUP[tool === "axi" ? "chrome-devtools-axi" : tool]
  if (!re) return false
  const heads = commandHeads(command).map((h) => h.replace(/\s+\d?>&\d\s*$/, "").replace(/\s+2>\/dev\/null\s*$/, "").trim())
  return heads.length > 0 && heads.some((h) => re.test(h)) && heads.every((h) => re.test(h) || FILTER.test(h))
}

// ── queue ───────────────────────────────────────────────────────────────────
function db(round: string) {
  mkdirSync(join(OUT, round), { recursive: true })
  const d = new Database(join(OUT, round, "queue.db"))
  d.run("PRAGMA busy_timeout=10000"); d.run("PRAGMA journal_mode=WAL")
  d.run("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, tool TEXT, model TEXT, rep INTEGER, suite TEXT, task TEXT, ord REAL, claimed_by TEXT, claimed_at INTEGER, done INTEGER DEFAULT 0)")
  return d
}
function claim(d: Database, tool: string, slot: string): any {
  return d.transaction(() => {
    // Skip models whose provider is at its cap of runs in flight.
    const busy: Record<string, number> = {}
    for (const { model, n } of d.query("SELECT model, count(*) n FROM runs WHERE claimed_by IS NOT NULL AND done=0 GROUP BY model").all() as any[])
      busy[MODELS[model].provider] = (busy[MODELS[model].provider] ?? 0) + n
    const full = Object.keys(MODELS).filter((m) => busy[MODELS[m].provider] >= (PROVIDER_CAP[MODELS[m].provider] ?? Infinity))
    const r = d.query(`SELECT * FROM runs WHERE tool=? AND claimed_by IS NULL${full.length ? ` AND model NOT IN (${full.map(() => "?").join(",")})` : ""} ORDER BY ord LIMIT 1`).get(tool, ...full) as any
    if (r) d.query("UPDATE runs SET claimed_by=?, claimed_at=? WHERE id=?").run(slot, Date.now(), r.id)
    return r
  }).immediate()
}

// ── one run ─────────────────────────────────────────────────────────────────
function startTool(slot: string): string | null {
  const t = slotTool(slot), profile = "ic1"
  const missing = t.skills.find((s) => !existsSync(join(s.src, "SKILL.md")))
  if (missing) return `skill not found at ${missing.src}: fetch it as its vendor PROVENANCE.txt shows`
  remote(slot, `rm -rf ${remoteDir(slot)}; mkdir -p ${remoteDir(slot)}; ${t.stop ?? "true"} >/dev/null 2>&1`, 120_000)
  if (t.start) remote(slot, `cd ${remoteDir(slot)} && ${t.start}`, 120_000)
  if (t.health) {
    let ok = false
    for (let i = 0; i < 60 && !ok; i++) { ok = remote(slot, t.health, 30_000).ok; if (!ok) Bun.sleepSync(1000) }
    if (!ok) return `health check failed: ${t.health}`
  }
  if (t.id === "interceptor") {
    // A normal install has Allow User Scripts on; Chrome sometimes drops it for a profile.
    const once = () => /"userScripts":\{[^}]*"enabled":true/.test(remote(slot, "INTERCEPTOR_GROUP= interceptor capabilities 2>/dev/null | tr -d ' \\n'", 30_000).out)
    // The extension can register before capabilities are ready: ask a few times.
    const on = () => { for (let i = 0; i < 8; i++) { if (once()) return true; Bun.sleepSync(1500) } return false }
    if (!on()) {
      remote(slot, `bun ${GUEST_BENCH}/src/cft.ts stop ${profile}; bun ${GUEST_BENCH}/src/enable-userscripts.ts ${profile} '/Library/Application Support/Interceptor/extension'; ${t.start}`, 180_000)
      for (let i = 0; i < 30 && !remote(slot, t.health!, 20_000).ok; i++) Bun.sleepSync(1000)
      if (!on()) return "Allow User Scripts could not be turned on"
    }
  }
  // The browser works in the background, as it would while a person uses another app: launching
  // Chrome puts it in front, and a browser that is the frontmost app drops OS-level (trusted) input.
  remote(slot, "open -a Finder >/dev/null 2>&1", 30_000)
  for (const p of t.preflight) {
    let ok = false, last = ""
    for (let a = 1; a <= 3 && !ok; a++) { const r = remote(slot, `cd ${remoteDir(slot)} && ${p}`, 60_000); ok = r.ok; last = r.err || r.out; if (!ok) Bun.sleepSync(a * 1000) }
    if (!ok) return `preflight failed: ${p}: ${last.slice(0, 200)}`
  }
  return null
}

async function execAgent(launch: Launch, runDir: string, timeoutMs = 600_000) {
  const outPath = join(runDir, "agent-output.jsonl"), errPath = join(runDir, "stderr.txt")
  const started = Date.now()
  const proc = Bun.spawn(launch.argv, { cwd: launch.cwd, env: launch.env, stdout: Bun.file(outPath), stderr: Bun.file(errPath), stdin: "ignore", detached: true })
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; try { process.kill(-proc.pid, "SIGKILL") } catch {} }, timeoutMs)
  const exitCode = await proc.exited
  clearTimeout(timer)
  try { process.kill(-proc.pid, "SIGKILL") } catch {}
  return { secs: (Date.now() - started) / 1000, exitCode, timedOut, raw: existsSync(outPath) ? readFileSync(outPath, "utf8") : "", stderr: existsSync(errPath) ? readFileSync(errPath, "utf8") : "" }
}

async function runOne(round: string, slot: string, r: any): Promise<any> {
  const { vm } = SLOTS[slot], toolId: string = r.tool ?? SLOTS[slot].tool, m = MODELS[r.model]
  const t = slotTool(slot)
  const task = tasks().find((x) => x.task.id === r.task)!.task
  const runDir = join(WORK, "runs", round, `${r.model}-${toolId}-${r.task}-${r.rep}-${slotKey(slot)}`)
  rmSync(runDir, { recursive: true, force: true }); mkdirSync(runDir, { recursive: true })
  const setupError = startTool(slot)
  let ex = { secs: 0, exitCode: -1, timedOut: false, raw: "", stderr: "" }
  if (!setupError) {
    // A tool that prints an absolute path in its VM working folder (/tmp/abx/<slot>/...) gets the
    // same path here, pointing at the run's folder where those files are copied back.
    const local = join("/private/tmp/abx", slotKey(slot)); mkdirSync("/private/tmp/abx", { recursive: true })
    rmSync(local, { recursive: true, force: true }); symlinkSync(join(runDir, "cwd"), local)
    ex = await execAgent(prepare(r.model, t, task, runDir, slot), runDir)
  }
  remote(slot, `cd ${remoteDir(slot)} 2>/dev/null; ${t.stop ?? "true"} >/dev/null 2>&1`, 120_000)
  const p = parse(m.provider, ex.raw)
  const n = normalize(p.calls, join(runDir, "cwd"))
  const answer = answerOf(p.final)
  const evidence = (p.final.match(/EVIDENCE:\s*([\s\S]*)$/i)?.[1] ?? "").trim()
  const final = { answer, evidence: evidence ? [evidence] : [] }
  // Cleanup commands do not count toward the cap; every other tool rule applies.
  const cleanup = n.command_log.filter((c) => isCleanupCommand(toolId, c)).length
  const capped = n.command_log.length - cleanup > (t.policy.maxCommands ?? Infinity) ? `Command count ${n.command_log.length - cleanup} exceeded max ${t.policy.maxCommands}` : null
  const policy = setupError ? null : validateCommandPolicy({ commandPolicy: { ...t.policy, maxCommands: undefined } } as any, { command_log: n.command_log, tool_log: n.tool_log } as any) ?? capped
  const answerPolicy = setupError || !p.final ? null : validateFinalAnswerPolicy(final)
  let grade: any
  if (setupError) grade = { pass: false, mode: "invalid", reason: `Setup failure: ${setupError}` }
  else if (!p.final) grade = { pass: false, mode: "invalid", reason: `no final answer (exit ${ex.exitCode}${ex.timedOut ? ", timed out" : ""}) ${p.errors.join(" | ").slice(0, 300)} ${ex.stderr.slice(-300)}` }
  else if (policy) grade = { pass: false, mode: "invalid", reason: policy }
  else if (answerPolicy) grade = { pass: false, mode: "invalid", reason: answerPolicy }
  else grade = deterministicGrade(task, final, n.toolOutputs) ?? runJudge(task, final, loadConfig().models, runDir)
  const row = {
    round, slot, vm, tool: toolId, model: r.model, provider: m.provider, modelId: m.model, rep: r.rep, suite: r.suite, task: r.task,
    pass: !!grade.pass, gradeMode: grade.mode, gradePolicy: "cleanup-exempt", reason: String(grade.reason ?? "").slice(0, 400), answer: answer.slice(0, 600),
    secs: ex.secs, exit: ex.exitCode, timedOut: ex.timedOut, input: p.input, cached: p.cached, output: p.output,
    commands: n.command_log.length, cleanupCommands: cleanup, skillReads: n.skill_read_log.length, toolTypes: n.tool_log, commandLog: n.command_log.map((c) => c.slice(0, 200)),
    skillReadLog: n.skill_read_log.map((c) => c.slice(0, 160)),
    shimCalls: existsSync(join(runDir, "shim.log")) ? readFileSync(join(runDir, "shim.log"), "utf8").split("\n").filter(Boolean).length : 0, runDir,
  }
  appendFileSync(join(OUT, round, `${slotKey(slot)}.jsonl`), JSON.stringify(row) + "\n")
  // Keep transcripts, prompt and logs; drop the per-run homes.
  rmSync(join(runDir, "home"), { recursive: true, force: true })
  return row
}

// ── commands ────────────────────────────────────────────────────────────────
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  offline: { type: "boolean" }, out: { type: "string" },
  round: { type: "string" }, slot: { type: "string" }, model: { type: "string" }, tool: { type: "string" }, task: { type: "string" }, vm: { type: "string" },
  reps: { type: "string" }, suite: { type: "string" }, mode: { type: "string" }, tasks: { type: "string" }, models: { type: "string" }, tools: { type: "string" }, slots: { type: "string" },
} })
const cmd = positionals[0]
if (cmd === "plan") {
  const d = db(values.round!), reps = Number(values.reps ?? 2)
  const models = values.models?.split(",") ?? Object.keys(MODELS).filter((m) => !/-(low|medium|xhigh|max)$/.test(m)), toolIds = values.tools?.split(",") ?? Object.keys(TOOLS), only = values.tasks?.split(",")
  const ins = d.prepare("INSERT OR IGNORE INTO runs (id, tool, model, rep, suite, task, ord) VALUES (?,?,?,?,?,?,?)")
  let count = 0
  for (const tool of toolIds) for (const model of models) for (let rep = 1; rep <= reps; rep++) for (const { suite, task } of tasks()) {
    if (only && !only.includes(task.id)) continue
    ins.run(`${tool}:${model}:${rep}:${task.id}`, tool, model, rep, suite, task.id, Math.random()); count++
  }
  console.log(`planned ${count} runs in ${values.round}`)
} else if (cmd === "setup") {
  for (const slot of Object.keys(SLOTS)) writeShims(slot)
  // OpenCode config dirs, shared and warmed once so no run installs packages.
  const provider = JSON.parse((HOSTS.opencodeProvider && existsSync(HOSTS.opencodeProvider) ? readFileSync(HOSTS.opencodeProvider, "utf8") : "").replace(/^\s*$/, "{}") || "{}")
  for (const [dir, mcp] of [["oc-config", false], ["oc-config-mcp", true]] as const) {
    const cfgDir = join(WORK, dir, "opencode"); mkdirSync(cfgDir, { recursive: true })
    writeFileSync(join(cfgDir, "opencode.json"), JSON.stringify({ ...provider, permission: { webfetch: "deny" }, tools: { webfetch: false, websearch: false },
      ...(mcp ? { mcp: { "chrome-mcp": { type: "local", command: ["mcp-chrome-stdio"], enabled: true } } } : {}) }, null, 2))
    const warm = Bun.spawnSync(["opencode", "run", "--format", "json", "-m", MODELS.deepseek.model, "Reply with OK"], { cwd: "/tmp", timeout: 300_000,
      env: { ...cleanEnv(), HOME: join(WORK, "oc-warm-home"), XDG_CONFIG_HOME: join(WORK, dir), XDG_DATA_HOME: join(WORK, "oc-shared", "data"), XDG_CACHE_HOME: join(WORK, "oc-shared", "cache"), OPENCODE_DISABLE_AUTOUPDATE: "1" } })
    console.log(dir, "warm-up exit", warm.exitCode, existsSync(join(cfgDir, "node_modules")) ? "node_modules ready" : "no node_modules")
  }
} else if (cmd === "probe") {
  const vm = values.vm ?? "vm1", slot = values.slot ?? `${vm}:${values.tool}`, round = "probe"
  const r = { model: values.model, tool: values.tool ?? SLOTS[slot].tool, rep: 0, suite: "x", task: values.task ?? "P1" }
  mkdirSync(join(OUT, round), { recursive: true })
  const row = await runOne(round, slot, r)
  console.log(JSON.stringify({ ...row, commandLog: row.commandLog }, null, 1))
} else if (cmd === "worker") {
  const round = values.round!, slot = values.slot!, d = db(round)
  for (;;) {
    const r = claim(d, SLOTS[slot].tool, slot)
    if (!r) {
      // Runs left for this tool but their providers are at the cap: wait for a free place.
      if ((d.query("SELECT count(*) n FROM runs WHERE tool=? AND claimed_by IS NULL").get(SLOTS[slot].tool) as any).n) { Bun.sleepSync(10_000); continue }
      break
    }
    try {
      const row = await runOne(round, slot, r)
      d.query("UPDATE runs SET done=1 WHERE id=?").run(r.id)
      console.log(`${new Date().toISOString()} ${slot} ${r.id} pass=${row.pass} mode=${row.gradeMode} cmds=${row.commands} secs=${row.secs.toFixed(1)}`)
      // A run that never reached the model (provider limit, sign-in, or harness error: no tokens at all)
      // goes back in the queue; export.ts keeps the attempt that did reach it.
      if (row.gradeMode === "invalid" && !row.input && !row.output && !/^Setup failure/.test(row.reason)) {
        d.query("UPDATE runs SET claimed_by=NULL, done=0 WHERE id=?").run(r.id)
        appendFileSync(join(OUT, round, "limits.log"), `${new Date().toISOString()} ${slot} ${r.model}: ${row.reason.slice(0, 300)}\n`)
        Bun.sleepSync(120_000)
      }
    } catch (e) {
      console.log(`${slot} ${r.id} ERROR ${e}`); d.query("UPDATE runs SET claimed_by=NULL WHERE id=?").run(r.id); Bun.sleepSync(5000)
    }
  }
} else if (cmd === "regrade") {
  // Run current deterministic checks before consulting any saved judge verdict.
  // --mode standard: the bench rules. cleanup: cleanup commands do not count toward the cap.
  // real: no cap at all (what a user would get): every answer is graded.
  const mode = values.mode ?? "standard"
  const round = values.round!, src = join(OUT, round)
  const dst = values.out ? resolve(values.out) : join(OUT, `${round}-${mode === "standard" ? "regraded" : mode}`)
  if (values.out && existsSync(dst)) throw new Error("Choose a new output directory to preserve existing scores.")
  mkdirSync(dst, { recursive: true })
  const all = tasks(); let changed = 0, modeChanges = 0, total = 0
  // Preserve model verdicts for tasks that still require a judge.
  const base = new Map<string, any>()
  if (mode !== "standard" && existsSync(join(OUT, `${round}-regraded`)))
    for (const f of readdirSync(join(OUT, `${round}-regraded`)).filter((x) => x.endsWith(".jsonl")))
      for (const l of readFileSync(join(OUT, `${round}-regraded`, f), "utf8").trim().split("\n").filter(Boolean)) { const r = JSON.parse(l); base.set(`${r.tool}:${r.model}:${r.rep}:${r.task}`, r) }
  for (const f of readdirSync(src).filter((x) => x.endsWith(".jsonl"))) {
    const outRows: string[] = []
    for (const line of readFileSync(join(src, f), "utf8").trim().split("\n").filter(Boolean)) {
      const row = JSON.parse(line); total++
      if (/^Setup failure/.test(row.reason)) { outRows.push(line); continue }
      const t = TOOLS[row.tool], task = all.find((x) => x.task.id === row.task)!.task
      const raw = existsSync(join(row.runDir, "agent-output.jsonl")) ? readFileSync(join(row.runDir, "agent-output.jsonl"), "utf8") : ""
      if (!raw && row.gradeMode !== "invalid") throw new Error(`Missing transcript for ${row.runDir}`)
      const p = parse(MODELS[row.model].provider, raw), n = normalize(p.calls, join(row.runDir, "cwd"))
      const answer = answerOf(p.final)
      const evidence = (p.final.match(/EVIDENCE:\s*([\s\S]*)$/i)?.[1] ?? "").trim()
      const final = { answer, evidence: evidence ? [evidence] : [] }
      const cleanup = n.command_log.filter((c) => isCleanupCommand(row.tool, c)).length
      const cap = t.policy.maxCommands ?? Infinity
      const counted = mode === "standard" ? n.command_log.length : n.command_log.length - cleanup
      const rules = validateCommandPolicy({ commandPolicy: { ...t.policy, maxCommands: undefined } } as any, { command_log: n.command_log, tool_log: n.tool_log } as any)
      const overCap = mode !== "real" && counted > cap ? `Command count ${counted} exceeded max ${cap}` : null
      const policy = p.final ? rules ?? overCap ?? validateFinalAnswerPolicy(final) : row.reason
      let grade: any
      if (!p.final) grade = { pass: false, mode: "invalid", reason: row.reason }
      else if (policy) grade = { pass: false, mode: "invalid", reason: policy }
      else {
        grade = deterministicGrade(task, final, n.toolOutputs)
        if (!grade) {
          const prior = base.get(`${row.tool}:${row.model}:${row.rep}:${row.task}`)
          const saved = prior?.gradeMode === "judge" ? prior : row
          // P9 is left out: its judge now gets a reference list, so verdicts from before that do not carry over.
          if (["requires_judge", "makefile_version"].includes(task.validator.type) && saved.gradeMode === "judge" && saved.answer === answer.slice(0, 600)) {
            grade = { pass: saved.pass, mode: saved.gradeMode, reason: saved.reason }
          } else if (values.offline) {
            throw new Error(`No reusable verdict for ${row.runDir}`)
          } else {
            // Judge files go beside the regraded rows; the run folder keeps the originals.
            const judgeDir = join(dst, "judge", basename(row.runDir))
            mkdirSync(judgeDir, { recursive: true })
            grade = runJudge(task, final, loadConfig().models, judgeDir)
          }
        }
      }
      if (grade.pass !== row.pass) changed++
      if (grade.mode !== row.gradeMode) modeChanges++
      outRows.push(JSON.stringify({ ...row, answer: answer.slice(0, 600), pass: !!grade.pass, gradeMode: grade.mode, reason: String(grade.reason ?? "").slice(0, 400), commands: n.command_log.length, cleanupCommands: cleanup, skillReads: n.skill_read_log.length, toolTypes: n.tool_log, commandLog: n.command_log.map((c) => c.slice(0, 200)) }))
    }
    writeFileSync(join(dst, f), outRows.join("\n") + "\n")
  }
  console.log(`Regraded ${total} attempts in ${dst}. ${changed} results changed. ${modeChanges} changed grading method.`)
} else if (cmd === "rerun") {
  // Redo listed runs: drop their rows and put them back in the queue. --ids tool:model:rep:task,...
  const round = values.round!, d = db(round), ids = new Set((values.tasks ?? "").split(",").filter(Boolean))
  for (const f of readdirSync(join(OUT, round)).filter((x) => x.endsWith(".jsonl"))) {
    const lines = readFileSync(join(OUT, round, f), "utf8").trim().split("\n").filter(Boolean)
    const keep = lines.filter((l) => { const r = JSON.parse(l); return !ids.has(`${r.tool}:${r.model}:${r.rep}:${r.task}`) })
    // Rewrite only files that held a rerun run, so a live worker appending elsewhere loses nothing.
    if (keep.length !== lines.length) writeFileSync(join(OUT, round, f), keep.length ? keep.join("\n") + "\n" : "")
  }
  for (const id of ids) d.query("UPDATE runs SET claimed_by=NULL, claimed_at=NULL, done=0 WHERE id=?").run(id)
  console.log(`requeued ${ids.size} runs`)
} else if (cmd === "start") {
  const round = values.round!, slots = values.slots ? values.slots.split(",") : Object.keys(SLOTS)
  mkdirSync(join(OUT, round, "logs"), { recursive: true })
  for (const slot of slots) {
    Bun.spawn(["bun", join(import.meta.dir, "matrix.ts"), "worker", "--round", round, "--slot", slot], { stdout: Bun.file(join(OUT, round, "logs", `${slotKey(slot)}.log`)), stderr: Bun.file(join(OUT, round, "logs", `${slotKey(slot)}.err`)), stdin: "ignore", detached: true }).unref()
    Bun.sleepSync(1200)
  }
  console.log(`started ${slots.length} workers for ${round}`)
} else {
  console.log("usage: matrix.ts plan|setup|probe|start|worker ...")
}
