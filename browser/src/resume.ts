// Run (or finish) pass <run> of the matrix for the given conditions, skipping every
// (condition, task, run) already recorded in results/<condition>.jsonl. A host that
// loses the run midway (VM stop, bridge restart) costs only the run in flight.
//
//   bun src/resume.ts <conditions,comma,separated> <run>
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { runOne } from "./runner"
import { loadConfig, RESULTS_DIR } from "./utils"
import { stopFixtureServer } from "./lifecycle"
import { writeReports } from "./reporter"

const config = loadConfig()
const conditions = (process.argv[2] ?? Object.keys(config.conditions).join(",")).split(",")
const run = Number(process.argv[3] ?? 1)

const done = new Set<string>()
for (const condition of conditions) {
  const file = join(RESULTS_DIR, `${condition}.jsonl`)
  if (!existsSync(file)) continue
  for (const line of readFileSync(file, "utf-8").split("\n").filter(Boolean)) {
    const r = JSON.parse(line)
    done.add(`${r.condition}|${r.taskId}|${r.run}`)
  }
}

let specs: Array<{ suite: any; condition: string; taskId: string; run: number }> = []
for (const suite of ["public_web", "lab"] as const)
  for (const task of config.suites[suite])
    for (const condition of conditions)
      if (!done.has(`${condition}|${task.id}|${run}`)) specs.push({ suite, condition, taskId: task.id, run })
for (let i = specs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [specs[i], specs[j]] = [specs[j], specs[i]] }
console.log(`pass ${run}: ${specs.length} runs to go (${done.size} already recorded across these conditions)`)

let n = 0
for (const spec of specs) {
  const r = runOne(spec as never, config)
  n++
  console.log(`${new Date().toISOString()} ${n}/${specs.length} ${spec.condition} ${spec.taskId} run${run} pass=${r.grade.pass} cmds=${r.usage.command_count}`)
  // A spent agent plan fails every later run in seconds with zero tokens.
  if (/usage limit|rate limit|quota/i.test(r.grade.reason ?? "") && r.usage.input_tokens === 0) {
    if (process.env.BENCH_KEEP_FIXTURE !== "1") stopFixtureServer()
    throw new Error(`stopped after ${n}: ${r.grade.reason}`)
  }
}
// Parallel workers share one fixture server; the launcher stops it at the end.
if (process.env.BENCH_KEEP_FIXTURE !== "1") stopFixtureServer()
writeReports()
console.log(`Completed ${n} runs (run=${run}).`)
