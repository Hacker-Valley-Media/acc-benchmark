// Run the matrix with one worker per tool, all tools at once. Each worker runs its
// tool's tasks one at a time (pass 1, then pass 2) through src/resume.ts, so a
// tool never overlaps itself and every tool sees the same parallel load.
//
//   bun src/parallel.ts [conditions,comma,separated] [logDir]
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { loadConfig } from "./utils"
import { startFixtureServer, stopFixtureServer } from "./lifecycle"
import { writeReports } from "./reporter"

const config = loadConfig()
const conditions = (process.argv[2] ?? Object.keys(config.conditions).join(",")).split(",")
const logDir = process.argv[3] ?? join(process.env.HOME ?? "/tmp", "bench-logs")
mkdirSync(logDir, { recursive: true })

startFixtureServer()
const started = Date.now()
const workers = conditions.map((condition) => {
  const log = Bun.file(join(logDir, `w-${condition}.log`))
  const proc = Bun.spawn(["zsh", "-c", `bun src/resume.ts ${condition} 1 && bun src/resume.ts ${condition} 2`], {
    cwd: join(import.meta.dir, ".."),
    env: { ...process.env, BENCH_KEEP_FIXTURE: "1" },
    stdout: log, stderr: log,
  })
  return proc.exited.then((code) => {
    console.log(`${new Date().toISOString()} ${condition} finished, exit ${code}, ${((Date.now() - started) / 60000).toFixed(1)} min`)
    return code
  })
})
const codes = await Promise.all(workers)
stopFixtureServer()
writeReports()
console.log(`All workers done in ${((Date.now() - started) / 60000).toFixed(1)} min; nonzero exits: ${codes.filter((c) => c !== 0).length}`)
