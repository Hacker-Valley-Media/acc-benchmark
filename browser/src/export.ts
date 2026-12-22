// Turns a round's rows into a publishable data file: keeps the fields the leaderboard
// and readers need, records the tool version, and replaces local paths, host names,
// addresses and session ids (from config/hosts.json and common patterns) with placeholders.
//
//   bun browser/src/export.ts <round dir> <out.jsonl> --date 2026-12-17 --versions interceptor=2.1.31[,tool=ver]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir, userInfo } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { parseArgs } from "node:util"

const BENCH = resolve(import.meta.dir, "..")
const { values, positionals } = parseArgs({ allowPositionals: true, options: { date: { type: "string" }, versions: { type: "string" } } })
const [src, out] = positionals
if (!src || !out || !values.date || !values.versions) throw new Error("usage: export.ts <round dir> <out.jsonl> --date YYYY-MM-DD --versions tool=ver,...")
const versions = Object.fromEntries(values.versions.split(",").map((p) => p.split("=")))
const hostsFile = join(BENCH, "config", "hosts.json")
const hosts = existsSync(hostsFile) ? JSON.parse(readFileSync(hostsFile, "utf8")) : { vms: {} }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const literal: [string, string][] = [
  ...(hosts.work ? [[hosts.work, "<work>"] as [string, string]] : []),
  ...(hosts.guestHome ? [[hosts.guestHome, "~"] as [string, string]] : []),
  [homedir(), "~"],
  ...Object.values<string[]>(hosts.vms).flatMap((argv) => argv.flatMap((a, i) => {
    if (argv[i - 1] === "-J") return [[a, "jump-host"] as [string, string]]
    const m = a.match(/^([^@]+)@(.+)$/)
    return m ? [[m[2], "<vm-ip>"] as [string, string], [m[1], "user"] as [string, string]] : []
  })),
  [userInfo().username, "user"],
]
export function scrub(s: string): string {
  let t = s
  for (const work of works) t = t.replace(new RegExp(`${esc(work)}/runs/[^/\\s"']+/[^/\\s"']+`, "g"), "<run>").replaceAll(work, "<work>")
  t = t
    .replace(/\/(?:private\/)?tmp\/abx\/[A-Za-z0-9-]+/g, "<cwd>")
  for (const [a, b] of literal) if (a) t = t.replace(new RegExp(/^\w+$/.test(a) ? `\\b${esc(a)}\\b` : esc(a), "g"), b)
  return t
    .replace(/%2F(?:Volumes|Users|private|var)%2F[^\s"']*/gi, "<path>")
    .replace(/\/Volumes\/[^\s"']*/g, "<path>")
    .replace(/\/Users\/[A-Za-z0-9._-]+/g, "~")
    .replace(/\/var\/folders[^\s"']*/g, "<tmp>")
    .replace(/\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){1,3}\b/g, "<vm-ip>")
    .replace(/\bses_[A-Za-z0-9]+\b/g, "ses_<id>")
}

const SUITE: Record<string, string> = { public_parity: "public_web", interceptor_differentiation: "lab" }
// One row per run: a requeued run has an earlier attempt that never reached the model (no tokens).
// Keep the last attempt that used tokens, else the last attempt.
const byRun = new Map<string, any>()
for (const r of readdirSync(src).filter((f) => f.endsWith(".jsonl")).flatMap((f) => readFileSync(join(src, f), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)))) {
  const key = `${r.tool}:${r.model}:${r.rep}:${r.task}`, prev = byRun.get(key)
  if (!prev || r.input > 0 || !(prev.input > 0)) byRun.set(key, r)
}
const rows = [...byRun.values()]
// A round can use more than one work folder (<work>/runs/<round>/<run>), so take them from its rows too.
const works = new Set<string>([hosts.work, ...rows.map((r) => r.runDir && dirname(dirname(dirname(r.runDir))))].filter(Boolean))
const keep = rows.map((r) => {
  if (!versions[r.tool]) throw new Error(`no --versions entry for ${r.tool}`)
  return {
    date: values.date, model: r.model, modelId: r.modelId, provider: r.provider, tool: r.tool, toolVersion: versions[r.tool], rep: r.rep, suite: SUITE[r.suite] ?? r.suite, task: r.task,
    pass: r.pass, gradeMode: r.gradeMode, gradePolicy: "cleanup-exempt", reason: scrub(r.reason ?? ""), answer: scrub(r.answer ?? ""),
    secs: Math.round(r.secs * 1000) / 1000, timedOut: !!r.timedOut, input: r.input, cached: r.cached, output: r.output,
    commands: r.commands, cleanupCommands: r.cleanupCommands ?? 0, skillReads: r.skillReads, commandLog: (r.commandLog ?? []).map(scrub),
  }
}).sort((a, b) => a.model.localeCompare(b.model) || a.tool.localeCompare(b.tool) || a.task.localeCompare(b.task, undefined, { numeric: true }) || a.rep - b.rep)
writeFileSync(out, keep.map((r) => JSON.stringify(r)).join("\n") + "\n")
console.log(`${keep.length} rows from ${basename(src)} -> ${out}`)
