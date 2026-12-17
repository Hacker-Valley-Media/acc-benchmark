// Builds the leaderboard from data/browser-*.jsonl: docs/index.html (the web page) and the
// generated blocks in README.md. Each tool is shown from its most recent run date; an earlier
// run of Interceptor is kept for the version comparison in its section. Usage: bun leaderboard.ts
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const ROOT = import.meta.dir
const files = readdirSync(join(ROOT, "data")).filter((f) => /^browser-.*\.jsonl$/.test(f)).sort()
const allRows: Row[] = files.flatMap((f) => readFileSync(join(ROOT, "data", f), "utf8").trim().split("\n").map((l) => JSON.parse(l)))
const latest: Record<string, string> = {}
for (const r of allRows) if (!latest[r.tool] || r.date > latest[r.tool]) latest[r.tool] = r.date
const rows = allRows.filter((r) => r.date === latest[r.tool])

interface Row { date: string; model: string; tool: string; toolVersion: string; task: string; suite: string; pass: boolean; gradeMode: string; reason: string; secs: number; input: number; commands: number; cleanupCommands: number }

export const MODELS: Record<string, { name: string; vendor: string; agent: string; color: string }> = {
  terra: { name: "GPT 6.1 Terra", vendor: "OpenAI", agent: "Codex CLI, high effort", color: "#111111" },
  neon: { name: "Gemini 4 Neon", vendor: "Google", agent: "Antigravity CLI, high", color: "#4285f4" },
  sonnet: { name: "Claude Sonnet 5.5", vendor: "Anthropic", agent: "Claude Code, high effort", color: "#d97757" },
  grok: { name: "Grok 4.7", vendor: "xAI", agent: "Grok CLI, high effort", color: "#6b7280" },
  deepseek: { name: "DeepSeek 4.1 Flash", vendor: "DeepSeek", agent: "OpenCode (Ollama cloud)", color: "#4d6bfe" },
}
export const TOOLS: Record<string, { name: string }> = {
  "playwright-cli": { name: "Playwright CLI" }, "agent-browser": { name: "agent-browser" }, axi: { name: "chrome-devtools-axi" },
  "chrome-devtools": { name: "Chrome DevTools MCP" }, openclaw: { name: "OpenClaw browser" }, interceptor: { name: "Interceptor" },
  "browser-use": { name: "Browser Use" }, opencli: { name: "OpenCLI" }, bsk: { name: "Tencent BrowserSkill" }, "mcp-chrome": { name: "mcp-chrome" },
}
const HOME = "interceptor"
const version = (t: string) => rows.find((r) => r.tool === t)!.toolVersion
// The previous Interceptor run, for the version comparison at the bottom.
const prevDate = allRows.filter((r) => r.tool === HOME && r.date < latest[HOME]).map((r) => r.date).sort().at(-1)
const prevRows = allRows.filter((r) => r.tool === HOME && r.date === prevDate)
const prevVersion = prevRows[0]?.toolVersion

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

const pct = (x: number) => Number.isFinite(x) ? `${x.toFixed(1)}%` : "-"
const s1 = (x: number) => Number.isFinite(x) ? x.toFixed(1) : "-"
const k = (x: number) => Number.isFinite(x) ? `${Math.round(x / 1000)}K` : "-"
const mName = (m: string) => MODELS[m].name, tName = (t: string) => TOOLS[t].name
const lowest = (ids: string[], f: (id: string) => number) => [...ids].sort((a, b) => f(a) - f(b))
const bestModelFor = (t: string) => [...modelIds].sort((a, b) => byRank(cell(a, t), cell(b, t)))[0]
const toolRankFor = (m: string) => [...toolIds].sort((a, b) => byRank(cell(m, a), cell(m, b)))
const prev = (m?: string) => stats(prevRows.filter((r) => !m || r.model === m))
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
// Which tools ran on which date: "Interceptor on Dec 17, 2026; the other 9 tools on Dec 13, 2026".
const byDate = [...new Set(toolIds.map((t) => latest[t]))].sort().reverse().map((d) => [d, toolIds.filter((t) => latest[t] === d)] as const)
const runsWhen = byDate.length === 1 ? `all on ${fmtDate(byDate[0][0])}`
  : byDate.map(([d, ts], i) => `${i && ts.length > 3 ? `the other ${ts.length} tools` : ts.map(tName).join(", ")} on ${fmtDate(d)}`).join("; ")

const cards = [
  { title: "Browser control score", text: `${mName(modelIds[0])} (${pct(M[modelIds[0]].score)}) and ${mName(modelIds[1])} (${pct(M[modelIds[1]].score)}) pass the most tasks across all ten browser tools.` },
  { title: "Time per task", text: (() => { const l = lowest(modelIds, (m) => M[m].secs); return `${mName(l[0])} (${s1(M[l[0]].secs)} s) and ${mName(l[1])} (${s1(M[l[1]].secs)} s) finish tasks fastest (median).` })() },
  { title: "Commands per task", text: (() => { const l = lowest(modelIds, (m) => M[m].cmds); return `${mName(l[0])} uses the fewest tool commands per task (${s1(M[l[0]].cmds)}), followed by ${mName(l[1])} (${s1(M[l[1]].cmds)}).` })() },
  { title: "Input tokens", text: (() => { const l = lowest(modelIds, (m) => M[m].tokens); return `${mName(l[0])} reads the least context per task (${k(M[l[0]].tokens)} input tokens), followed by ${mName(l[1])} (${k(M[l[1]].tokens)}).` })() },
  { title: "Best browser tool", text: `${tName(toolIds[0])} (${pct(T[toolIds[0]].score)}) and ${tName(toolIds[1])} (${pct(T[toolIds[1]].score)}) score highest when every model's runs are counted.` },
]

// ── README blocks ───────────────────────────────────────────────────────────
const bold = (s: string, on: boolean) => on ? `**${s}**` : s
const md = {
  top: [
    `**${rows.length.toLocaleString("en-US")} runs:** ${modelIds.length} models × ${toolIds.length} browser tools × ${tasks.length} tasks × 2 passes. Run dates: ${runsWhen}. Score = share of runs that passed.`,
    "",
    ...cards.map((c) => `- **${c.title}:** ${c.text}`),
    "",
    "### Model leaderboard",
    "",
    "| Rank | Model | Agent | ACC Browser score | Median time per task | Commands per task | Input tokens per task |",
    "|---:|---|---|---:|---:|---:|---:|",
    ...modelIds.map((m, i) => `| ${i + 1} | **${mName(m)}** | ${MODELS[m].agent} | **${pct(M[m].score)}** | ${s1(M[m].secs)} s | ${s1(M[m].cmds)} | ${k(M[m].tokens)} |`),
    "",
    "### Score by model and tool",
    "",
    "Each cell is one model driving one tool (38 runs). Bold marks the best model for each tool.",
    "",
    `| Model | ${toolIds.map(tName).join(" | ")} | All tools |`,
    `|---|${toolIds.map(() => "---:").join("|")}|---:|`,
    ...modelIds.map((m) => `| **${mName(m)}** | ${toolIds.map((t) => bold(pct(cell(m, t).score), bestModelFor(t) === m)).join(" | ")} | **${pct(M[m].score)}** |`),
    `| **All models** | ${toolIds.map((t) => `**${pct(T[t].score)}**`).join(" | ")} | **${pct(all.score)}** |`,
    "",
    "### Tool leaderboard",
    "",
    "| Rank | Tool | Version | Run date | Score (all models) | Median time per task | Commands per task | Input tokens per task | Best model with it |",
    "|---:|---|---|---|---:|---:|---:|---:|---|",
    ...toolIds.map((t, i) => `| ${i + 1} | ${bold(tName(t), t === HOME)} | ${version(t)} | ${fmtDate(latest[t])} | ${pct(T[t].score)} | ${s1(T[t].secs)} s | ${s1(T[t].cmds)} | ${k(T[t].tokens)} | ${mName(bestModelFor(t))} (${pct(cell(bestModelFor(t), t).score)}) |`),
  ].join("\n"),
  home: [
    `Interceptor ${version(HOME)}, run ${fmtDate(latest[HOME])}${prevDate ? `. The last column is Interceptor ${prevVersion}, run ${fmtDate(prevDate)}` : ""}.`,
    "",
    `| Model | Score with Interceptor ${version(HOME)} | Rank among the ${toolIds.length} tools | Median time per task | Commands per task | Cleanup commands per task | Input tokens per task |${prevDate ? ` Score with ${prevVersion} |` : ""}`,
    `|---|---:|---:|---:|---:|---:|---:|${prevDate ? "---:|" : ""}`,
    ...modelIds.map((m) => { const c = cell(m, HOME); return `| **${mName(m)}** | **${pct(c.score)}** | ${toolRankFor(m).indexOf(HOME) + 1} of ${toolIds.length} | ${s1(c.secs)} s | ${s1(c.cmds)} | ${s1(c.cleanup)} | ${k(c.tokens)} |${prevDate ? ` ${pct(prev(m).score)} |` : ""}` }),
    `| **All models** | **${pct(T[HOME].score)}** | ${toolIds.indexOf(HOME) + 1} of ${toolIds.length} | ${s1(T[HOME].secs)} s | ${s1(T[HOME].cmds)} | ${s1(T[HOME].cleanup)} | ${k(T[HOME].tokens)} |${prevDate ? ` ${pct(prev().score)} |` : ""}`,
    "",
    "Passes per task (out of 2 runs per model):",
    "",
    `| Task | ${modelIds.map(mName).join(" | ")} |`,
    `|---|${modelIds.map(() => "---:").join("|")}|`,
    ...tasks.map((task) => `| ${task} ${TASK_NAMES[task] ?? ""} | ${modelIds.map((m) => { const s = of((r) => r.tool === HOME && r.model === m && r.task === task); return `${s.passed}/${s.runs}` }).join(" | ")} |`),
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
const heat = (x: number) => x >= 98 ? "h5" : x >= 95 ? "h4" : x >= 90 ? "h3" : x >= 85 ? "h2" : "h1"
const num = (v: number, text: string) => `<td class="n" data-v="${Number.isFinite(v) ? v : ""}">${text}</td>`
const modelCell = (m: string) => `<td class="name"><span class="bar" style="background:${MODELS[m].color}"></span><b>${esc(mName(m))}</b><small>${esc(MODELS[m].vendor)} · ${esc(MODELS[m].agent)}</small></td>`
const th = (label: string, sort = true) => `<th${sort ? ' class="s"' : ""}>${label}</th>`
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ACC Benchmark: Agentic Computer Control leaderboard</title>
<meta name="description" content="How well AI models drive browser-control tools: ${rows.length} runs across ${modelIds.length} models and ${toolIds.length} tools.">
<style>
:root{--ink:#16161a;--muted:#6b6b76;--line:#e4e4ea;--band:#f1f1f4;--accent:#5b3df5}
*{box-sizing:border-box}body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;color:var(--ink);background:#fff}
a{color:inherit}header.top{display:flex;justify-content:space-between;align-items:center;padding:18px 32px}
.logo{font:600 17px/1 Georgia,"Iowan Old Style",serif;background:var(--ink);color:#fff;padding:9px 14px;border-radius:999px;text-decoration:none}
nav a{margin-left:20px;color:var(--muted);text-decoration:none}nav a:hover{color:var(--ink)}
.band{background:var(--band);padding:36px 32px 44px}.hero{display:grid;grid-template-columns:1.1fr 1fr;gap:48px;align-items:start}
h1{font:400 40px/1.12 Georgia,"Iowan Old Style",serif;margin:0 0 18px}h2{font:400 28px/1.2 Georgia,"Iowan Old Style",serif;margin:48px 0 6px}
.lede{color:#3a3a44;margin:6px 0 0}.pill{display:inline-block;background:var(--accent);color:#fff;border-radius:6px;padding:6px 12px;text-decoration:none;font-weight:500}
.pill.ghost{background:#fff;color:var(--ink);border:1px solid var(--line);margin-left:8px}
.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin-top:34px}.card{background:#fff;border-radius:10px;padding:16px 18px}
.card h3{display:inline-block;font:500 13px/1 inherit;background:var(--band);padding:7px 11px;border-radius:999px;margin:0 0 12px}.card p{margin:0;color:#3a3a44}
main{padding:8px 32px 64px}.sub{color:var(--muted);margin:0 0 14px}
.wrap{overflow-x:auto;border:1px solid var(--line);border-radius:8px}table{border-collapse:collapse;width:100%;font-size:13px}
th{font-weight:500;color:var(--muted);text-align:right;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap;background:#fafafc}
th:first-child,th.l{text-align:left}th.s{cursor:pointer}th.s:after{content:" ⇅";color:#c4c4cc}tr.grp th{text-align:center;font-size:11px;letter-spacing:.04em;text-transform:uppercase;border-bottom:0;padding-bottom:0}
td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}td.l{text-align:left}tr:last-child td{border-bottom:0}
td.name{text-align:left;position:relative;padding-left:20px}td.name b{display:block;font-weight:600}td.name small{color:var(--muted)}
.bar{position:absolute;left:8px;top:10px;bottom:10px;width:3px;border-radius:2px}.score{font-weight:600}
.h5{background:#d7f2df}.h4{background:#e8f7ec}.h3{background:#f6f8e6}.h2{background:#fdf1dc}.h1{background:#fbe0dc}td.best{font-weight:700;outline:2px solid #1f7a3a;outline-offset:-2px}
tr.total td{background:#fafafc;font-weight:600}tr.home td:not(.score){background:#f3f0ff}.tag{font-size:11px;background:var(--accent);color:#fff;border-radius:4px;padding:1px 6px;margin-left:6px;font-weight:500}
.defs{display:grid;grid-template-columns:1fr 1fr;gap:10px 40px;color:#3a3a44}.defs p{margin:0}.home-band{background:#f6f4ff;border-radius:12px;padding:8px 24px 28px;margin-top:56px}
footer{border-top:1px solid var(--line);padding:22px 32px;color:var(--muted);font-size:13px}
@media(max-width:1100px){.cards{grid-template-columns:repeat(2,1fr)}.hero,.defs{grid-template-columns:1fr}}
</style></head><body>
<header class="top"><a class="logo" href="#">ACC Benchmark</a><nav><a href="#models">Models</a><a href="#matrix">Model × tool</a><a href="#tools">Tools</a><a href="#method">Method</a><a href="#interceptor">Interceptor</a><a href="https://github.com/Hacker-Valley-Media/acc-benchmark">GitHub</a></nav></header>
<section class="band"><div class="hero"><div><h1>Agentic Computer Control leaderboard: how well AI models drive browser tools</h1>
<a class="pill" href="https://github.com/Hacker-Valley-Media/acc-benchmark">Code and raw data ↗</a><a class="pill ghost" href="#method">Methodology</a></div>
<div><p class="lede">The ACC Benchmark measures how well AI agents control a computer through the tools built for them. This first board covers browser control: ${modelIds.length} models each drove ${toolIds.length} browser tools through ${tasks.length} tasks, twice: ${rows.length.toLocaleString("en-US")} runs. Run dates: ${esc(runsWhen)}.</p>
<p class="lede">Score is the share of runs that passed. Time, commands and tokens are per task, counted on runs that followed the rules.</p></div></div>
<div class="cards">${cards.map((c) => `<div class="card"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div>`).join("")}</div></section>
<main>
<h2 id="models">Model leaderboard</h2><p class="sub">Each model's score across all ${toolIds.length} tools (${M[modelIds[0]].runs} runs per model). Click a column to sort.</p>
<div class="wrap"><table class="sortable"><thead><tr class="grp"><th></th><th></th><th>Accuracy</th><th>Speed</th><th colspan="2">Efficiency</th></tr>
<tr>${th("Model", false)}${th("Rank")}${th("ACC Browser score")}${th("Median time per task (s)")}${th("Commands per task")}${th("Input tokens per task")}</tr></thead><tbody>
${modelIds.map((m, i) => `<tr>${modelCell(m)}${num(i + 1, String(i + 1))}<td class="n score ${heat(M[m].score)}" data-v="${M[m].score}">${pct(M[m].score)}</td>${num(M[m].secs, s1(M[m].secs))}${num(M[m].cmds, s1(M[m].cmds))}${num(M[m].tokens, k(M[m].tokens))}</tr>`).join("\n")}
</tbody></table></div>
<h2 id="matrix">Score by model and tool</h2><p class="sub">Each cell is one model driving one tool (38 runs). Outlined cells mark the best model for each tool. Tools are ordered by their score across all models.</p>
<div class="wrap"><table><thead><tr><th class="l">Model</th>${toolIds.map((t) => `<th>${esc(tName(t))}</th>`).join("")}<th>All tools</th></tr></thead><tbody>
${modelIds.map((m) => `<tr>${modelCell(m)}${toolIds.map((t) => { const c = cell(m, t); return `<td class="${heat(c.score)}${bestModelFor(t) === m ? " best" : ""}">${pct(c.score)}</td>` }).join("")}<td class="score ${heat(M[m].score)}">${pct(M[m].score)}</td></tr>`).join("\n")}
<tr class="total"><td class="l">All models</td>${toolIds.map((t) => `<td class="${heat(T[t].score)}">${pct(T[t].score)}</td>`).join("")}<td>${pct(all.score)}</td></tr>
</tbody></table></div>
<h2 id="tools">Tool leaderboard</h2><p class="sub">Each tool's score across all ${modelIds.length} models (${T[toolIds[0]].runs} runs per tool).</p>
<div class="wrap"><table class="sortable"><thead><tr>${th("Tool", false)}${th("Rank")}<th class="l">Version</th><th class="l">Run date</th>${th("Score")}${th("Median time per task (s)")}${th("Commands per task")}${th("Input tokens per task")}<th class="l">Best model with it</th></tr></thead><tbody>
${toolIds.map((t, i) => `<tr${t === HOME ? ' class="home"' : ""}><td class="l"><b>${esc(tName(t))}</b></td>${num(i + 1, String(i + 1))}<td class="l">${version(t)}</td><td class="l">${fmtDate(latest[t])}</td><td class="n score ${heat(T[t].score)}" data-v="${T[t].score}">${pct(T[t].score)}</td>${num(T[t].secs, s1(T[t].secs))}${num(T[t].cmds, s1(T[t].cmds))}${num(T[t].tokens, k(T[t].tokens))}<td class="l">${esc(mName(bestModelFor(t)))} (${pct(cell(bestModelFor(t), t).score)})</td></tr>`).join("\n")}
</tbody></table></div>
<h2 id="method">How it is measured</h2>
<div class="defs">
<p><b>Tasks.</b> ${tasks.length} tasks: 10 on live public sites (Wikipedia, GitHub, example.com, httpbin) and 9 on local lab pages (single-page app panels, nested scrolling, network capture and request override, hidden editor surfaces, scene notes, a trusted-input gate, a multi-step flow).</p>
<p><b>Isolation.</b> Each agent sees only the tool under test and that tool's own skill. Each tool runs in its own fresh browser in a macOS VM, kept in the background with another app in front, as when a person works in another app. Web search, curl, python and other browser tools count as rule breaks.</p>
<p><b>Grading.</b> Deterministic checks on the final answer where possible; an LLM judge for the 2 open-ended tasks. A run that breaks a rule, gives no answer or uses more than 8 tool commands fails.</p>
<p><b>Cleanup is free.</b> Commands that only close the agent's own session, tab or group do not count toward the 8-command cap and are left out of the command counts.</p>
<p><b>Numbers.</b> Score counts every run. Time is the median wall-clock seconds; commands and input tokens are means over runs that followed the rules. Tools run on different days share the same harness, tasks and VMs; scores compare well across days, times less so, since host load changes.</p>
<p><b>Who made this.</b> Hacker Valley Media, which also makes Interceptor. The lab tasks were first written to exercise features Interceptor has. Every tool runs the same tasks under the same rules, and every run's answer, grade and command log is in the repo.</p>
</div>
<section class="home-band" id="interceptor"><h2>Interceptor across all models</h2><p class="sub">Interceptor ${version(HOME)}, run ${fmtDate(latest[HOME])}, with each model. Rank is Interceptor's place among the ${toolIds.length} tools for that model.${prevDate ? ` The last column is Interceptor ${prevVersion}, run ${fmtDate(prevDate)}, for comparison.` : ""}</p>
<div class="wrap"><table><thead><tr><th class="l">Model</th><th>Score with ${version(HOME)}</th><th>Rank among tools</th><th>Median time per task (s)</th><th>Commands per task</th><th>Cleanup commands</th><th>Input tokens per task</th>${prevDate ? `<th>Score with ${prevVersion}</th>` : ""}</tr></thead><tbody>
${modelIds.map((m) => { const c = cell(m, HOME); return `<tr>${modelCell(m)}<td class="score ${heat(c.score)}">${pct(c.score)}</td><td>${toolRankFor(m).indexOf(HOME) + 1} of ${toolIds.length}</td><td>${s1(c.secs)}</td><td>${s1(c.cmds)}</td><td>${s1(c.cleanup)}</td><td>${k(c.tokens)}</td>${prevDate ? `<td class="${heat(prev(m).score)}">${pct(prev(m).score)}</td>` : ""}</tr>` }).join("\n")}
<tr class="total"><td class="l">All models</td><td>${pct(T[HOME].score)}</td><td>${toolIds.indexOf(HOME) + 1} of ${toolIds.length}</td><td>${s1(T[HOME].secs)}</td><td>${s1(T[HOME].cmds)}</td><td>${s1(T[HOME].cleanup)}</td><td>${k(T[HOME].tokens)}</td>${prevDate ? `<td>${pct(prev().score)}</td>` : ""}</tr>
</tbody></table></div>
<p class="sub" style="margin-top:18px">Passes per task, out of 2 runs per model:</p>
<div class="wrap"><table><thead><tr><th class="l">Task</th>${modelIds.map((m) => `<th>${esc(mName(m))}</th>`).join("")}</tr></thead><tbody>
${tasks.map((task) => `<tr><td class="l">${task} <span style="color:var(--muted)">${esc(TASK_NAMES[task] ?? "")}</span></td>${modelIds.map((m) => { const s = of((r) => r.tool === HOME && r.model === m && r.task === task); return `<td class="${heat(s.score)}">${s.passed}/${s.runs}</td>` }).join("")}</tr>`).join("\n")}
</tbody></table></div></section>
</main>
<footer>ACC Benchmark by Hacker Valley Media. Data: ${files.map((f) => `<a href="https://github.com/Hacker-Valley-Media/acc-benchmark/blob/main/data/${f}">data/${f}</a>`).join(", ")}.</footer>
<script>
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
