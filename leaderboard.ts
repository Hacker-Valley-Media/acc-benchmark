// Builds the leaderboard from data/browser-*.jsonl: docs/index.html (the web page) and the
// generated blocks in README.md. Each model and tool pair is shown from its newest run date; the
// previous Interceptor run is kept for the version comparison in its section. Usage: bun leaderboard.ts
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const ROOT = import.meta.dir
const REPO = "https://github.com/Hacker-Valley-Media/acc-benchmark"
const TOP = 10
interface Row { date: string; model: string; tool: string; toolVersion: string; rep: number; task: string; suite: string; pass: boolean; gradeMode: string; reason: string; secs: number; input: number; commands: number; cleanupCommands: number }

const files = readdirSync(join(ROOT, "data")).filter((f) => /^browser-.*\.jsonl$/.test(f)).sort()
const allRows: Row[] = files.flatMap((f) => readFileSync(join(ROOT, "data", f), "utf8").trim().split("\n").map((l) => JSON.parse(l)))
const pair = (r: { model: string; tool: string }) => `${r.model}|${r.tool}`
const newest = new Map<string, string>()
for (const r of allRows) if (!newest.has(pair(r)) || r.date > newest.get(pair(r))!) newest.set(pair(r), r.date)
const rows = allRows.filter((r) => r.date === newest.get(pair(r)))

const AGENT = { claude: "Claude Code, high effort", codex: "Codex CLI, high effort", agy: "Antigravity CLI, high", grok: "Grok CLI, high effort", ollama: "OpenCode (Ollama cloud)" }
const C = { anthropic: "#d97757", openai: "#0f172a", google: "#4285f4", xai: "#64748b", deepseek: "#4d6bfe", zai: "#2563eb", amazon: "#ff9900", tencent: "#0052d9", reflection: "#7c3aed", moonshot: "#111827", minimax: "#e23b4a", mistral: "#fa520f", xiaomi: "#ff6900", other: "#94a3b8" }
export const MODELS: Record<string, { name: string; vendor: string; agent: string; color: string }> = {
  terra: { name: "GPT 6.1 Terra", vendor: "OpenAI", agent: AGENT.codex, color: C.openai },
  astra: { name: "GPT 6.3 Astra", vendor: "OpenAI", agent: AGENT.codex, color: C.openai },
  sol: { name: "GPT 6.2 Sol", vendor: "OpenAI", agent: AGENT.codex, color: C.openai },
  luna: { name: "GPT 6 Luna", vendor: "OpenAI", agent: AGENT.codex, color: C.openai },
  opus: { name: "Claude Opus 5.5", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  "opus-5-6-high": { name: "Claude Opus 5.6", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  "fable-5-2-high": { name: "Claude Fable 5.2", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  sonnet: { name: "Claude Sonnet 5.5", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  "sonnet-5-6-high": { name: "Claude Sonnet 5.6", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  haiku: { name: "Claude Haiku 5.5", vendor: "Anthropic", agent: AGENT.claude, color: C.anthropic },
  neon: { name: "Gemini 4 Neon", vendor: "Google", agent: AGENT.agy, color: C.google },
  carbon: { name: "Gemini 4 Carbon", vendor: "Google", agent: AGENT.agy, color: C.google },
  hydrogen: { name: "Gemini 4 Hydrogen", vendor: "Google", agent: AGENT.agy, color: C.google },
  helium: { name: "Gemini 4 Helium", vendor: "Google", agent: AGENT.agy, color: C.google },
  grok: { name: "Grok 4.7", vendor: "xAI", agent: AGENT.grok, color: C.xai },
  "grok-fast": { name: "Grok 4.7 Build Fast", vendor: "xAI", agent: AGENT.grok, color: C.xai },
  deepseek: { name: "DeepSeek 4.1 Flash", vendor: "DeepSeek", agent: AGENT.ollama, color: C.deepseek },
  "glm-5.3": { name: "GLM-5.3", vendor: "Z.ai", agent: AGENT.ollama, color: C.zai },
  "glm-5.3-flash": { name: "GLM-5.3 Flash", vendor: "Z.ai", agent: AGENT.ollama, color: C.zai },
  "glm-5.4": { name: "GLM-5.4", vendor: "Z.ai", agent: AGENT.ollama, color: C.zai },
  ergo: { name: "Ergo", vendor: "Amazon", agent: AGENT.ollama, color: C.amazon },
  hy4: { name: "HY4", vendor: "Tencent", agent: AGENT.ollama, color: C.tencent },
  beam: { name: "Beam", vendor: "Reflection", agent: AGENT.ollama, color: C.reflection },
  "kimi-k3.1-pro": { name: "Kimi K3.1 Pro", vendor: "Moonshot AI", agent: AGENT.ollama, color: C.moonshot },
  "kimi-k3": { name: "Kimi K3", vendor: "Moonshot AI", agent: AGENT.ollama, color: C.moonshot },
  "minimax-m3.1-flash": { name: "MiniMax M3.1 Flash", vendor: "MiniMax", agent: AGENT.ollama, color: C.minimax },
  "mistral-large-4": { name: "Mistral Large 4", vendor: "Mistral", agent: AGENT.ollama, color: C.mistral },
  "inkling-2-small": { name: "Inkling 2 Small", vendor: "", agent: AGENT.ollama, color: C.other },
  "muse-spark-open": { name: "Muse Spark Open", vendor: "", agent: AGENT.ollama, color: C.other },
  "mimo-v2.6-flash": { name: "MiMo V2.6 Flash", vendor: "Xiaomi", agent: AGENT.ollama, color: C.xiaomi },
  "mimo-v2.6-pro": { name: "MiMo V2.6 Pro", vendor: "Xiaomi", agent: AGENT.ollama, color: C.xiaomi },
  gemma4: { name: "Gemma 4", vendor: "Google", agent: AGENT.ollama, color: C.google },
}
export const TOOLS: Record<string, { name: string }> = {
  "playwright-cli": { name: "Playwright CLI" }, "agent-browser": { name: "agent-browser" }, axi: { name: "chrome-devtools-axi" },
  "chrome-devtools": { name: "Chrome DevTools MCP" }, openclaw: { name: "OpenClaw browser" }, interceptor: { name: "Interceptor" },
  "browser-use": { name: "Browser Use" }, opencli: { name: "OpenCLI" }, bsk: { name: "Tencent BrowserSkill" }, "mcp-chrome": { name: "mcp-chrome" },
}
const HOME = "interceptor"
for (const r of rows) if (!MODELS[r.model] || !TOOLS[r.tool]) throw new Error(`no display entry for ${r.model} / ${r.tool}`)
// A tool can show models from different runs, so list every version on the board, newest first.
const versions = (t: string) => [...new Set(rows.filter((r) => r.tool === t).sort((a, b) => b.date.localeCompare(a.date)).map((r) => r.toolVersion))]
const version = (t: string) => versions(t).join(" / ")
const homeMix = versions(HOME).length > 1
  ? ` ${versions(HOME).map((v) => `${new Set(rows.filter((r) => r.tool === HOME && r.toolVersion === v).map((r) => r.model)).size} models ran ${v}`).join(", ")}.` : ""
// The previous Interceptor run of each model (its latest earlier date only), for the version comparison at the bottom.
const prevDate = new Map<string, string>()
for (const r of allRows) if (r.tool === HOME && r.date < newest.get(pair(r))! && r.date > (prevDate.get(pair(r)) ?? "")) prevDate.set(pair(r), r.date)
const prevRows = allRows.filter((r) => r.tool === HOME && r.date === prevDate.get(pair(r)))
const prevVersion = [...new Set(prevRows.map((r) => r.toolVersion))].join(" / ") || undefined

// ── stats ───────────────────────────────────────────────────────────────────
const mean = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN }
export function stats(rs: Row[]) {
  const counted = rs.filter((r) => !/^Setup failure/.test(r.reason)), valid = counted.filter((r) => r.gradeMode !== "invalid")
  return {
    runs: counted.length, passed: counted.filter((r) => r.pass).length, score: counted.length ? (100 * counted.filter((r) => r.pass).length) / counted.length : NaN,
    secs: median(valid.map((r) => r.secs)), cmds: mean(valid.map((r) => r.commands - (r.cleanupCommands ?? 0))), cleanup: mean(valid.map((r) => r.cleanupCommands ?? 0)),
    tokens: mean(valid.map((r) => r.input)), invalid: counted.length - valid.length,
  }
}
type S = ReturnType<typeof stats>
// Rank: score, then fewer commands, then less time.
const byRank = (a: S, b: S) => b.score - a.score || a.cmds - b.cmds || a.secs - b.secs
const of = (f: (r: Row) => boolean) => stats(rows.filter(f))
const modelIds = Object.keys(MODELS).filter((m) => rows.some((r) => r.model === m)).sort((a, b) => byRank(of((r) => r.model === a), of((r) => r.model === b)))
const toolIds = Object.keys(TOOLS).filter((t) => rows.some((r) => r.tool === t)).sort((a, b) => byRank(of((r) => r.tool === a), of((r) => r.tool === b)))
const TASK_NAMES: Record<string, string> = Object.fromEntries(["tasks-public.json", "tasks-lab.json"].flatMap((f) => JSON.parse(readFileSync(join(ROOT, "browser", "config", f), "utf8")).tasks.map((t: any) => [t.id, t.name])))
const tasks = [...new Set(rows.map((r) => r.task))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const M = Object.fromEntries(modelIds.map((m) => [m, of((r) => r.model === m)]))
const T = Object.fromEntries(toolIds.map((t) => [t, of((r) => r.tool === t)]))
const cell = (m: string, t: string) => of((r) => r.model === m && r.tool === t)
const all = stats(rows)
// Effort levels (data/effort-*.jsonl) ran with Interceptor only. They stay out of `rows`: a model scored on one tool would skew the rankings.
const effortFiles = readdirSync(join(ROOT, "data")).filter((f) => /^effort-.*\.jsonl$/.test(f)).sort()
const effortRows: Row[] = effortFiles.flatMap((f) => readFileSync(join(ROOT, "data", f), "utf8").trim().split("\n").map((l) => JSON.parse(l)))
const efforts = ["opus-5-6", "fable-5-2", "sonnet-5-6"].flatMap((m) => ["low", "medium", "high", "xhigh", "max"].map((level) => ({ model: `${m}-high`, level, s: stats(effortRows.filter((r) => r.model === `${m}-${level}`)) })))
const effortNote = `${effortRows.length} runs with Interceptor ${[...new Set(effortRows.map((r) => r.toolVersion))].join(" / ")}: every task twice at each Claude Code effort level. These runs had a VM to themselves, so their times are lower than in the tables above and are not comparable with them. They do not count toward any ranking.`
const homeIds = [...modelIds].sort((a, b) => byRank(cell(a, HOME), cell(b, HOME)))

const pct = (x: number) => Number.isFinite(x) ? `${x.toFixed(1)}%` : "-"
const s1 = (x: number) => Number.isFinite(x) ? x.toFixed(1) : "-"
const k = (x: number) => Number.isFinite(x) ? `${Math.round(x / 1000)}K` : "-"
const mName = (m: string) => MODELS[m].name, tName = (t: string) => TOOLS[t].name
const lowest = (ids: string[], f: (id: string) => number) => [...ids].sort((a, b) => f(a) - f(b))
const bestModelFor = (t: string) => [...modelIds].filter((m) => cell(m, t).runs).sort((a, b) => byRank(cell(a, t), cell(b, t)))[0]
const toolRankFor = (m: string) => [...toolIds].sort((a, b) => byRank(cell(m, a), cell(m, b)))
const prev = (m?: string) => stats(prevRows.filter((r) => !m || r.model === m))
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
// The first five models have two passes per task; models added later have one, plus the second-pass runs done before the round was cut to one pass.
const passNote = cellRunsNote()
function cellRunsNote() { const reps = new Set(rows.map((r) => r.rep)); return reps.size > 1 && modelIds.some((m) => M[m].runs < Math.max(...modelIds.map((x) => M[x].runs))) ? "one or two passes per task (the Runs column shows how many)" : reps.size > 1 ? "two passes per task" : "one pass per task" }
const dates = rows.map((r) => r.date).sort()
const span = dates[0] === dates.at(-1) ? fmtDate(dates[0]) : `${fmtDate(dates[0])} to ${fmtDate(dates.at(-1)!)}`
const cellRuns = modelIds.flatMap((m) => toolIds.map((t) => cell(m, t).runs)).filter(Boolean)
const runsPerCell = Math.min(...cellRuns) === Math.max(...cellRuns) ? String(cellRuns[0]) : `${Math.min(...cellRuns)} to ${Math.max(...cellRuns)}`

const cards = [
  { title: "Browser control score", text: `${mName(modelIds[0])} (${pct(M[modelIds[0]].score)}) and ${mName(modelIds[1])} (${pct(M[modelIds[1]].score)}) pass the most tasks across all ${toolIds.length} browser tools.` },
  { title: "Time per task", text: (() => { const l = lowest(modelIds, (m) => M[m].secs); return `${mName(l[0])} (${s1(M[l[0]].secs)} s) and ${mName(l[1])} (${s1(M[l[1]].secs)} s) finish tasks fastest (median).` })() },
  { title: "Commands per task", text: (() => { const l = lowest(modelIds, (m) => M[m].cmds); return `${mName(l[0])} uses the fewest tool commands per task (${s1(M[l[0]].cmds)}), followed by ${mName(l[1])} (${s1(M[l[1]].cmds)}).` })() },
  { title: "Input tokens", text: (() => { const l = lowest(modelIds, (m) => M[m].tokens); return `${mName(l[0])} reads the least context per task (${k(M[l[0]].tokens)} input tokens), followed by ${mName(l[1])} (${k(M[l[1]].tokens)}).` })() },
  { title: "Best browser tool", text: `${tName(toolIds[0])} (${pct(T[toolIds[0]].score)}) and ${tName(toolIds[1])} (${pct(T[toolIds[1]].score)}) score highest when every model's runs are counted.` },
]

// ── README blocks: the top 10 rows, the rest in a <details> block ───────────
const bold = (s: string, on: boolean) => on ? `**${s}**` : s
const mdTable = (head: string[], align: string[], body: string[][], more: string) => {
  const t = (rs: string[][]) => [`| ${head.join(" | ")} |`, `|${align.join("|")}|`, ...rs.map((r) => `| ${r.join(" | ")} |`)].join("\n")
  return body.length <= TOP || !more ? t(body) : `${t(body.slice(0, TOP))}\n\n<details><summary>${more}</summary>\n\n${t(body.slice(TOP))}\n\n</details>`
}
const md = {
  top: [
    `**${rows.length.toLocaleString("en-US")} runs, ${span}:** ${modelIds.length} models × ${toolIds.length} browser tools × ${tasks.length} tasks, ${passNote}. Score = share of runs that passed.`,
    "",
    ...cards.map((c) => `- **${c.title}:** ${c.text}`),
    "",
    "### Model leaderboard",
    "",
    mdTable(["Rank", "Model", "Agent", "ACC Browser score", "Runs", "Median time per task", "Commands per task", "Input tokens per task"], ["---:", "---", "---", "---:", "---:", "---:", "---:", "---:"],
      modelIds.map((m, i) => [String(i + 1), `**${mName(m)}**`, MODELS[m].agent, `**${pct(M[m].score)}**`, String(M[m].runs), `${s1(M[m].secs)} s`, s1(M[m].cmds), k(M[m].tokens)]), `Show all ${modelIds.length} models`),
    "",
    "### Score by model and tool",
    "",
    `Each cell is one model driving one tool (${runsPerCell} runs). Bold marks the best model for each tool.`,
    "",
    mdTable(["Model", ...toolIds.map(tName), "All tools"], ["---", ...toolIds.map(() => "---:"), "---:"],
      modelIds.map((m) => [`**${mName(m)}**`, ...toolIds.map((t) => bold(pct(cell(m, t).score), bestModelFor(t) === m)), `**${pct(M[m].score)}**`]), `Show all ${modelIds.length} models`),
    "",
    `All models: ${toolIds.map((t) => `${tName(t)} ${pct(T[t].score)}`).join(", ")}.`,
    "",
    "### Tool leaderboard",
    "",
    mdTable(["Rank", "Tool", "Version", "Score (all models)", "Median time per task", "Commands per task", "Input tokens per task", "Best model with it"], ["---:", "---", "---", "---:", "---:", "---:", "---:", "---"],
      toolIds.map((t, i) => [String(i + 1), bold(tName(t), t === HOME), version(t), pct(T[t].score), `${s1(T[t].secs)} s`, s1(T[t].cmds), k(T[t].tokens), `${mName(bestModelFor(t))} (${pct(cell(bestModelFor(t), t).score)})`]), `Show all ${toolIds.length} tools`),
  ].join("\n"),
  home: [
    `Interceptor ${version(HOME)} with each model, best first.${homeMix}${prevVersion ? ` The last column is the same model with Interceptor ${prevVersion}, where it was run.` : ""}`,
    "",
    mdTable(["Model", `Score with Interceptor ${version(HOME)}`, `Rank among the ${toolIds.length} tools`, "Median time per task", "Commands per task", "Cleanup commands per task", "Input tokens per task", ...(prevVersion ? [`Score with ${prevVersion}`] : [])],
      ["---", "---:", "---:", "---:", "---:", "---:", "---:", ...(prevVersion ? ["---:"] : [])],
      homeIds.map((m) => { const c = cell(m, HOME); return [`**${mName(m)}**`, `**${pct(c.score)}**`, `${toolRankFor(m).indexOf(HOME) + 1} of ${toolIds.length}`, `${s1(c.secs)} s`, s1(c.cmds), s1(c.cleanup), k(c.tokens), ...(prevVersion ? [pct(prev(m).score)] : [])] }), `Show all ${modelIds.length} models`),
    "",
    `All models: **${pct(T[HOME].score)}**, rank ${toolIds.indexOf(HOME) + 1} of ${toolIds.length}, ${s1(T[HOME].secs)} s, ${s1(T[HOME].cmds)} commands, ${k(T[HOME].tokens)} input tokens per task.`,
    "",
    "Passes per task with Interceptor (out of 2 runs):",
    "",
    mdTable(["Model", ...tasks], ["---", ...tasks.map(() => "---:")],
      homeIds.map((m) => [mName(m), ...tasks.map((task) => { const s = of((r) => r.tool === HOME && r.model === m && r.task === task); return `${s.passed}/${s.runs}` })]), `Show all ${modelIds.length} models`),
    "",
    `Tasks: ${tasks.map((t) => `${t} ${TASK_NAMES[t] ?? ""}`).join(", ")}.`,
    "",
    "### Effort levels",
    "",
    effortNote,
    "",
    mdTable(["Model", "Effort", "Passed", "Median time per task", "Commands per task", "Input tokens per task"], ["---", "---", "---:", "---:", "---:", "---:"],
      efforts.map(({ model, level, s }) => [`**${mName(model)}**`, level, `${s.passed}/${s.runs}`, `${s1(s.secs)} s`, s1(s.cmds), k(s.tokens)]), ""),
  ].join("\n"),
}
let readme = readFileSync(join(ROOT, "README.md"), "utf8")
for (const [key, body] of Object.entries(md)) {
  const re = new RegExp(`(<!-- ${key}:start -->)[\\s\\S]*?(<!-- ${key}:end -->)`)
  if (!re.test(readme)) throw new Error(`README.md is missing the ${key} markers`)
  readme = readme.replace(re, `$1\n${body}\n$2`)
}
writeFileSync(join(ROOT, "README.md"), readme)

// ── web page ────────────────────────────────────────────────────────────────
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const heat = (x: number) => !Number.isFinite(x) ? "" : x >= 98 ? "h5" : x >= 95 ? "h4" : x >= 90 ? "h3" : x >= 85 ? "h2" : "h1"
const num = (v: number, text: string) => `<td data-v="${Number.isFinite(v) ? v : ""}">${text}</td>`
const modelCell = (m: string) => `<td class="name"><span class="bar" style="background:${MODELS[m].color}"></span><b>${esc(mName(m))}</b><small>${esc([MODELS[m].vendor, MODELS[m].agent].filter(Boolean).join(" · "))}</small></td>`
const th = (label: string, sort = true) => `<th${sort ? ' class="s"' : ""}>${label}</th>`
// A table that shows its first 10 body rows until "Show all" is pressed (every row when noun is empty).
const table = (cls: string, head: string, body: string[], noun: string, foot = "") =>
  `<div class="wrap${body.length > TOP && noun ? " fold" : ""}"><table class="${cls}"><thead>${head}</thead><tbody>\n${body.join("\n")}\n</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ""}</table></div>` +
  (body.length > TOP && noun ? `<button class="more" data-all="Show all ${body.length} ${noun}" data-top="Show top ${TOP}">Show all ${body.length} ${noun}</button>` : "")
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ACC Benchmark: Agentic Computer Control leaderboard</title>
<meta name="description" content="How well AI models drive browser-control tools: ${rows.length} runs across ${modelIds.length} models and ${toolIds.length} tools, by Hacker Valley Media.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
:root{--blue:#0050e8;--blue-h:#0040c0;--red:#e30000;--gold:#f4ba42;--ink:#0f172a;--muted:#475569;--line:#cbd5e1;--soft:#f8fafc;--canvas:#06080e;--elev:#0c1220;--cline:#2e3445;--cdim:#b5bfd1}
*{box-sizing:border-box}body{margin:0;font:15px/1.55 Montserrat,system-ui,sans-serif;color:var(--ink);background:var(--soft);-webkit-font-smoothing:antialiased}
a{color:inherit}h1,h2,h3{font-weight:900;text-transform:uppercase;letter-spacing:.01em;margin:0}
.eyebrow{display:block;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--blue);margin:0 0 8px}
header.top{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;padding:14px 32px;background:#000;color:#fff}
.logo{display:flex;align-items:center;gap:10px;font-weight:900;font-size:16px;letter-spacing:.06em;text-transform:uppercase;text-decoration:none}
.mark{width:26px;height:20px;background:linear-gradient(115deg,var(--red) 0 46%,transparent 46% 54%,var(--blue) 54%);clip-path:polygon(22% 0,100% 0,78% 100%,0 100%)}
nav{display:flex;align-items:center;gap:22px}nav a{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;text-decoration:none;color:#fff}nav a:hover{color:var(--gold)}
.btn{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;padding:12px 20px;border-radius:3px;border:2px solid var(--blue);background:var(--blue);color:#fff}
.btn:hover{background:var(--blue-h);border-color:var(--blue-h)}.btn.ghost{background:transparent;border-color:#e2e8f0;color:#fff}.btn.ghost:hover{border-color:var(--gold);color:var(--gold)}nav .btn{padding:8px 14px}
.hero{position:relative;overflow:hidden;background:var(--canvas);color:#f8fafc;padding:64px 32px 52px;
  background-image:radial-gradient(ellipse 60% 70% at 0% 0%,rgba(227,0,0,.22),transparent 60%),radial-gradient(ellipse 60% 80% at 100% 30%,rgba(0,80,232,.28),transparent 60%),
  linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:auto,auto,40px 40px,40px 40px}
.hero .eyebrow{color:var(--gold)}.hero-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:56px;align-items:end;max-width:1440px;margin:0 auto}
h1{font-size:clamp(38px,4.6vw,68px);line-height:.98}.lede{color:var(--cdim);margin:0 0 12px;font-size:16px}.lede b{color:#fff}.actions{display:flex;gap:12px;margin-top:28px}
.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;max-width:1440px;margin:44px auto 0}
.card{background:rgba(12,18,32,.88);border:1px solid var(--cline);border-top:3px solid var(--blue);border-radius:4px;padding:18px 18px 20px}
.card h3{font-size:12px;font-weight:800;letter-spacing:.12em;color:var(--gold);margin-bottom:10px}.card p{margin:0;color:#e2e8f0;font-size:14px}
main{max-width:1440px;margin:0 auto;padding:12px 32px 40px}section.block{margin-top:56px}
h2{font-size:clamp(26px,2.4vw,36px);line-height:1}.sub{color:var(--muted);margin:10px 0 18px;font-size:14px}
.wrap{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:4px;box-shadow:0 1px 2px rgba(15,23,42,.05)}
table{border-collapse:collapse;width:100%;font-size:13.5px}
th{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:right;padding:12px 14px;border-bottom:2px solid var(--ink);white-space:nowrap;background:#fff}
th:first-child,th.l{text-align:left}th.s{cursor:pointer}th.s:hover{color:var(--blue)}th.s:after{content:" ⇅";color:#94a3b8}tr.grp th{text-align:center;color:var(--blue);border-bottom:0;padding-bottom:0}
td{padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}td.l{text-align:left}tbody tr:last-child td{border-bottom:0}
tbody tr:hover td{background-image:linear-gradient(rgba(0,80,232,.05),rgba(0,80,232,.05))}
td.name{text-align:left;position:relative;padding-left:24px}td.name b{display:block;font-weight:700}td.name small{color:var(--muted);font-size:11.5px}
.bar{position:absolute;left:10px;top:11px;bottom:11px;width:4px;border-radius:2px}.score{font-weight:800}.rank{color:var(--muted);font-weight:700}
.h5{background:#d7e3ff}.h4{background:#e9f0ff}.h3{background:#f4f7fd}.h2{background:#fdf2d8}.h1{background:#fde1e1}td.best{font-weight:800;box-shadow:inset 0 0 0 2px var(--blue)}
tfoot td{font-weight:800;border-top:2px solid var(--ink);border-bottom:0;background:#f1f5f9}tr.ic td{font-weight:700}tr.ic td.name,tr.ic td.l:first-child{box-shadow:inset 4px 0 0 var(--gold)}
.wrap.fold:not(.open) tbody tr:nth-child(n+${TOP + 1}){display:none}
button.more{display:block;margin:14px auto 0;font:700 12px Montserrat,sans-serif;letter-spacing:.12em;text-transform:uppercase;padding:11px 22px;border:2px solid var(--blue);border-radius:3px;background:transparent;color:var(--blue);cursor:pointer}
button.more:hover{background:var(--blue);color:#fff}
.defs{display:grid;grid-template-columns:1fr 1fr;gap:16px 40px;color:#334155;font-size:14px}.defs p{margin:0}.defs b{color:var(--ink);text-transform:uppercase;font-size:12px;letter-spacing:.08em;display:block;margin-bottom:2px}
.home{margin-top:64px;background:var(--canvas);color:#f8fafc;padding:52px 32px 56px;
  background-image:radial-gradient(ellipse 50% 60% at 100% 0%,rgba(0,80,232,.25),transparent 60%),linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:auto,40px 40px,40px 40px}
.home-in{max-width:1440px;margin:0 auto}.home .eyebrow{color:var(--gold)}.home .sub{color:var(--cdim)}.home h3{font-size:14px;letter-spacing:.1em;color:#fff;margin:34px 0 0}
.home .wrap{background:var(--elev);border-color:var(--cline);box-shadow:none}.home th{background:var(--elev);color:var(--cdim);border-bottom-color:var(--gold)}.home td{border-bottom-color:#1c2435;color:#e2e8f0}
.home td.name small{color:#94a3b8}.home tfoot td{background:#111a2e;border-top-color:var(--gold);color:#fff}.home tbody tr:hover td{background-image:linear-gradient(rgba(244,186,66,.06),rgba(244,186,66,.06))}
.home .h5{background:rgba(0,80,232,.42)}.home .h4{background:rgba(0,80,232,.26)}.home .h3{background:rgba(0,80,232,.12)}.home .h2{background:rgba(244,186,66,.2)}.home .h1{background:rgba(227,0,0,.3)}
.home button.more{border-color:var(--gold);color:var(--gold)}.home button.more:hover{background:var(--gold);color:var(--canvas)}
.tasks td,.tasks th{padding-left:9px;padding-right:9px}.tasks td.name{padding-left:24px}.legend{color:#94a3b8;font-size:12px;margin-top:12px}
footer{background:var(--blue);color:#fff;padding:40px 32px;font-size:13px}.foot{max-width:1440px;margin:0 auto;display:flex;justify-content:space-between;gap:32px;flex-wrap:wrap}
footer strong{display:block;font-size:20px;font-weight:900;letter-spacing:.08em;text-transform:uppercase}footer a{color:#fff}footer p{margin:6px 0 0;color:#dbe7ff}
@media(max-width:1100px){.cards{grid-template-columns:repeat(2,1fr)}.hero-grid,.defs{grid-template-columns:1fr}nav a:not(.btn){display:none}}
</style></head><body>
<header class="top"><a class="logo" href="#"><span class="mark"></span>ACC Benchmark</a><nav><a href="#models">Models</a><a href="#matrix">Model × tool</a><a href="#tools">Tools</a><a href="#method">Method</a><a href="#interceptor">Interceptor</a><a class="btn" href="${REPO}">GitHub</a></nav></header>
<section class="hero"><div class="hero-grid"><div><span class="eyebrow">Agentic Computer Control · Browser</span><h1>How well AI models drive browser tools</h1>
<div class="actions"><a class="btn" href="${REPO}">Code and raw data</a><a class="btn ghost" href="#method">Methodology</a></div></div>
<div><p class="lede">The <b>ACC Benchmark</b> measures how well AI agents control a computer through the tools built for them. This board covers browser control: <b>${modelIds.length} models</b> each drove <b>${toolIds.length} browser tools</b> through ${tasks.length} tasks, ${passNote}. <b>${rows.length.toLocaleString("en-US")} runs</b>, ${span}.</p>
<p class="lede">Score is the share of runs that passed. Time, commands and tokens are per task, counted on runs that followed the rules.</p></div></div>
<div class="cards">${cards.map((c) => `<div class="card"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div>`).join("")}</div></section>
<main>
<section class="block" id="models"><span class="eyebrow">Leaderboard</span><h2>Models</h2><p class="sub">Each model's score across all ${toolIds.length} tools. Runs is how many graded runs the score is based on. Click a column to sort.</p>
${table("sortable", `<tr class="grp"><th></th><th></th><th colspan="2">Accuracy</th><th>Speed</th><th colspan="2">Efficiency</th></tr><tr>${th("Model", false)}${th("Rank")}${th("ACC Browser score")}${th("Runs")}${th("Median time per task (s)")}${th("Commands per task")}${th("Input tokens per task")}</tr>`,
  modelIds.map((m, i) => `<tr>${modelCell(m)}<td class="rank" data-v="${i + 1}">${i + 1}</td><td class="score ${heat(M[m].score)}" data-v="${M[m].score}">${pct(M[m].score)}</td>${num(M[m].runs, String(M[m].runs))}${num(M[m].secs, s1(M[m].secs))}${num(M[m].cmds, s1(M[m].cmds))}${num(M[m].tokens, k(M[m].tokens))}</tr>`), "models")}</section>
<section class="block" id="matrix"><span class="eyebrow">Matrix</span><h2>Score by model and tool</h2><p class="sub">Each cell is one model driving one tool (${runsPerCell} runs). Outlined cells mark the best model for each tool. Tools are ordered by their score across all models.</p>
${table("", `<tr><th class="l">Model</th>${toolIds.map((t) => `<th>${esc(tName(t))}</th>`).join("")}<th>All tools</th></tr>`,
  modelIds.map((m) => `<tr>${modelCell(m)}${toolIds.map((t) => { const c = cell(m, t); return `<td class="${heat(c.score)}${bestModelFor(t) === m ? " best" : ""}">${pct(c.score)}</td>` }).join("")}<td class="score ${heat(M[m].score)}">${pct(M[m].score)}</td></tr>`), "models",
  `<tr><td class="l">All models</td>${toolIds.map((t) => `<td class="${heat(T[t].score)}">${pct(T[t].score)}</td>`).join("")}<td>${pct(all.score)}</td></tr>`)}</section>
<section class="block" id="tools"><span class="eyebrow">Leaderboard</span><h2>Tools</h2><p class="sub">Each tool's score across all ${modelIds.length} models (${T[toolIds[0]].runs.toLocaleString("en-US")} runs for the top tool).</p>
${table("sortable", `<tr>${th("Tool", false)}${th("Rank")}<th class="l">Version</th>${th("Score")}${th("Median time per task (s)")}${th("Commands per task")}${th("Input tokens per task")}<th class="l">Best model with it</th></tr>`,
  toolIds.map((t, i) => `<tr${t === HOME ? ' class="ic"' : ""}><td class="l"><b>${esc(tName(t))}</b></td><td class="rank" data-v="${i + 1}">${i + 1}</td><td class="l">${version(t)}</td><td class="score ${heat(T[t].score)}" data-v="${T[t].score}">${pct(T[t].score)}</td>${num(T[t].secs, s1(T[t].secs))}${num(T[t].cmds, s1(T[t].cmds))}${num(T[t].tokens, k(T[t].tokens))}<td class="l">${esc(mName(bestModelFor(t)))} (${pct(cell(bestModelFor(t), t).score)})</td></tr>`), "tools")}</section>
<section class="block" id="method"><span class="eyebrow">Methodology</span><h2>How it is measured</h2><div class="defs" style="margin-top:20px">
<p><b>Tasks</b>${tasks.length} tasks: 10 on live public sites (Wikipedia, GitHub, example.com, httpbin) and 9 on local lab pages (single-page app panels, nested scrolling, network capture and request override, hidden editor surfaces, scene notes, a trusted-input gate, a multi-step flow).</p>
<p><b>Models</b>Each model runs in its maker's agent CLI at high reasoning effort: Claude Code, Codex CLI, Antigravity CLI and Grok CLI. Open-weights models run in OpenCode through Ollama cloud.</p>
<p><b>Isolation</b>Each agent sees only the tool under test and that tool's own skill. Each tool runs in its own fresh browser in a macOS VM, kept in the background with another app in front, as when a person works in another app. Web search, curl, python and other browser tools count as rule breaks.</p>
<p><b>Grading</b>Deterministic checks on the final answer where possible; an LLM judge for the one open-ended task and for answers the checks cannot settle (GPT 6.1 Terra; Gemini 4 Neon for the Dec 22 round, see the README). A run that breaks a rule, gives no answer or uses more than 8 tool commands fails. A run the provider refused before the model saw it (a usage limit) is run again.</p>
<p><b>Cleanup is free</b>Commands that only close the agent's own session, tab or group do not count toward the 8-command cap and are left out of the command counts.</p>
<p><b>Passes</b>The first five models (GPT 6.1 Terra, Gemini 4 Neon, Claude Sonnet 5.5, Grok 4.7, DeepSeek 4.1 Flash) and Gemini 4 Helium ran every task twice with every tool. Models added on Dec 17 ran every task once with every tool, plus the second-pass runs that finished before that round was cut to one pass. Claude Opus 5.6 and Claude Fable 5.2 (Dec 21) and Claude Sonnet 5.6 (Dec 22) ran every task once with every tool. The Runs column shows how many runs each score is based on.</p>
<p><b>Numbers</b>Score counts every run. Time is the median wall-clock seconds; commands and input tokens are means over runs that followed the rules. Each model and tool pair is shown from its newest run, so a tool can show different versions for different models (the Version column lists them). All runs share the same harness, tasks and VMs. Times depend on host load and compare less well across days than scores; the Dec 21 and Dec 22 rounds (Claude Opus 5.6, Fable 5.2 and Sonnet 5.6) ran on a heavily loaded host, so their times are likely high.</p>
<p><b>Who made this</b>Hacker Valley Media, which also makes Interceptor. The lab tasks were first written to exercise features Interceptor has. Every tool runs the same tasks under the same rules, and every run's answer, grade and command log is in the repo.</p>
</div></section>
</main>
<section class="home" id="interceptor"><div class="home-in"><span class="eyebrow">Interceptor ${version(HOME)}</span><h2>Interceptor across all models</h2>
<p class="sub">Interceptor with each model, best first. Rank is Interceptor's place among the ${toolIds.length} tools for that model.${homeMix}${prevVersion ? ` The last column is the same model with Interceptor ${prevVersion}, where it was run.` : ""}</p>
${table("sortable", `<tr>${th("Model", false)}${th(`Score with ${version(HOME)}`)}${th("Rank among tools")}${th("Median time per task (s)")}${th("Commands per task")}${th("Cleanup commands")}${th("Input tokens per task")}${prevVersion ? th(`Score with ${prevVersion}`) : ""}</tr>`,
  homeIds.map((m) => { const c = cell(m, HOME), r = toolRankFor(m).indexOf(HOME) + 1, p = prev(m); return `<tr>${modelCell(m)}<td class="score ${heat(c.score)}" data-v="${c.score}">${pct(c.score)}</td><td data-v="${r}">${r} of ${toolIds.length}</td>${num(c.secs, s1(c.secs))}${num(c.cmds, s1(c.cmds))}${num(c.cleanup, s1(c.cleanup))}${num(c.tokens, k(c.tokens))}${prevVersion ? `<td class="${heat(p.score)}" data-v="${Number.isFinite(p.score) ? p.score : -1}">${pct(p.score)}</td>` : ""}</tr>` }), "models",
  `<tr><td class="l">All models</td><td>${pct(T[HOME].score)}</td><td>${toolIds.indexOf(HOME) + 1} of ${toolIds.length}</td><td>${s1(T[HOME].secs)}</td><td>${s1(T[HOME].cmds)}</td><td>${s1(T[HOME].cleanup)}</td><td>${k(T[HOME].tokens)}</td>${prevVersion ? `<td>${pct(prev().score)}</td>` : ""}</tr>`)}
<h3>Passes per task, out of 2 runs</h3><p class="sub">${tasks.map((t) => `${t} ${esc(TASK_NAMES[t] ?? "")}`).join(" · ")}</p>
${table("tasks", `<tr><th class="l">Model</th>${tasks.map((t) => `<th title="${esc(TASK_NAMES[t] ?? "")}">${t}</th>`).join("")}</tr>`,
  homeIds.map((m) => `<tr>${modelCell(m)}${tasks.map((task) => { const s = of((r) => r.tool === HOME && r.model === m && r.task === task); return `<td class="${heat(s.score)}">${s.passed}/${s.runs}</td>` }).join("")}</tr>`), "models")}
<h3>Effort levels</h3><p class="sub">${effortNote}</p>
${table("", `<tr><th class="l">Model</th><th class="l">Effort</th><th>Passed</th><th>Median time per task (s)</th><th>Commands per task</th><th>Input tokens per task</th></tr>`,
  efforts.map(({ model, level, s }) => `<tr>${modelCell(model).replace(", high effort", "")}<td class="l">${level}</td><td class="score ${heat(s.score)}">${s.passed}/${s.runs}</td><td>${s1(s.secs)}</td><td>${s1(s.cmds)}</td><td>${k(s.tokens)}</td></tr>`), "")}
</div></section>
<footer><div class="foot"><div><strong>Hacker Valley Media</strong><p>ACC Benchmark · Agentic Computer Control</p></div>
<div>Data: ${[...files, ...effortFiles].map((f) => `<a href="${REPO}/blob/main/data/${f}">data/${f}</a>`).join(", ")}<p>Code: <a href="${REPO}">${REPO.replace("https://", "")}</a></p></div></div></footer>
<script>
for (const b of document.querySelectorAll("button.more")) b.addEventListener("click", () => {
  const w = b.previousElementSibling, open = w.classList.toggle("open"); b.textContent = open ? b.dataset.top : b.dataset.all
})
for (const table of document.querySelectorAll("table.sortable")) {
  const heads = table.tHead.rows[table.tHead.rows.length - 1].cells
  ;[...heads].forEach((h, i) => h.classList.contains("s") && h.addEventListener("click", () => {
    const body = table.tBodies[0], up = h.dataset.dir !== "up"; h.dataset.dir = up ? "up" : "down"
    const v = (r) => parseFloat(r.cells[i].dataset.v ?? r.cells[i].textContent)
    ;[...body.rows].sort((a, b) => (up ? 1 : -1) * (v(a) - v(b))).forEach((r) => body.appendChild(r))
  }))
}
</script>
</body></html>
`
writeFileSync(join(ROOT, "docs", "index.html"), html)
console.log(`leaderboard: ${rows.length} runs, ${modelIds.length} models, ${toolIds.length} tools -> docs/index.html, README.md`)
