import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"
import type { BenchConfig, ConditionDef, ModelsConfig, RunPolicy, ScoringConfig, TaskDef, TaskSuiteFile } from "./types"

export const BENCH_ROOT = resolve(import.meta.dirname, "..")
export const CONFIG_DIR = join(BENCH_ROOT, "config")
export const FIXTURES_DIR = join(BENCH_ROOT, "fixtures")
export const RESULTS_DIR = join(BENCH_ROOT, "results")

export function ensureDir(path: string): void {
  mkdirSync(path, { recursive: true })
}

export function writeText(path: string, content: string): void {
  ensureDir(dirname(path))
  writeFileSync(path, content)
}

export function writeJson(path: string, value: unknown): void {
  writeText(path, JSON.stringify(value, null, 2) + "\n")
}

export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T
}

export function loadConfig(): BenchConfig {
  const conditions = readJson<{ conditions: Record<string, ConditionDef> }>(join(CONFIG_DIR, "conditions.json")).conditions as BenchConfig["conditions"]
  // BENCH_CONDITIONS_OVERLAY names a file whose conditions replace fields of the
  // same-named base condition (null deletes a field). The VM run uses it to put
  // Interceptor on the same browser build as every other tool.
  const overlayPath = process.env.BENCH_CONDITIONS_OVERLAY
  if (overlayPath) {
    const overlay = readJson<{ conditions: Record<string, Partial<ConditionDef>> }>(isAbsolute(overlayPath) ? overlayPath : join(CONFIG_DIR, overlayPath)).conditions
    for (const [id, fields] of Object.entries(overlay)) {
      const merged = { ...(conditions[id] ?? {}), ...fields } as Record<string, unknown>
      for (const [key, value] of Object.entries(merged)) if (value === null) delete merged[key]
      conditions[id] = merged as unknown as ConditionDef
    }
  }
  // Strings may say ${HOME} or ${BENCH_ROOT}, so the config is not tied to one machine.
  const expand = (value: unknown): unknown =>
    typeof value === "string" ? value.replaceAll("${HOME}", process.env.HOME ?? "").replaceAll("${BENCH_ROOT}", BENCH_ROOT)
      : Array.isArray(value) ? value.map(expand)
      : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, expand(v)]))
      : value
  for (const id of Object.keys(conditions)) conditions[id] = expand(conditions[id]) as ConditionDef
  const models = readJson<ModelsConfig>(join(CONFIG_DIR, "models.json"))
  const runPolicy = readJson<RunPolicy>(join(CONFIG_DIR, "run-policy.json"))
  const scoring = readJson<ScoringConfig>(join(CONFIG_DIR, "scoring.json"))
  const pub = readJson<TaskSuiteFile>(join(CONFIG_DIR, "tasks-public.json"))
  const lab = readJson<TaskSuiteFile>(join(CONFIG_DIR, "tasks-lab.json"))
  return {
    conditions,
    models,
    runPolicy,
    scoring,
    suites: {
      public_web: pub.tasks,
      lab: lab.tasks,
    },
  }
}

export function getTask(config: BenchConfig, suite: keyof BenchConfig["suites"], taskId: string): TaskDef {
  const task = config.suites[suite].find((entry) => entry.id === taskId)
  if (!task) throw new Error(`Unknown task ${taskId} in suite ${suite}`)
  return task
}

// Bun.spawnSync over Node's execSync: native timeout + killSignal, faster
// spawn, argv as a real array (no multi-MB inline argv in `ps` for child
// processes carrying long prompts), and no event-loop blocking on the syscall.
// Sync signature is retained to avoid an async ripple through every caller;
// AbortSignal support (Bun.spawn-only) can be a follow-up when cooperative
// cancellation is needed beyond the timeout-driven SIGTERM.
export function shellResult(
  command: string,
  opts: { cwd?: string; timeoutMs?: number; env?: Record<string, string> } = {},
): { ok: boolean; stdout: string; stderr: string } {
  const proc = Bun.spawnSync({
    cmd: ["sh", "-c", command],
    cwd: opts.cwd,
    env: { ...process.env, ...(opts.env ?? {}) },
    timeout: opts.timeoutMs,
    killSignal: "SIGTERM",
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    ok: proc.success,
    stdout: proc.stdout?.toString("utf-8") ?? "",
    stderr: proc.stderr?.toString("utf-8") ?? "",
  }
}

// Kept for backward compat with any caller that needed the throwing variant.
// Returns stdout on success; throws { stdout, stderr, exitCode } on failure.
export function shell(command: string, opts: { cwd?: string; timeoutMs?: number; env?: Record<string, string> } = {}): string {
  const r = shellResult(command, opts)
  if (!r.ok) {
    const err = new Error(`shell failed: ${command}`) as Error & { stdout: string; stderr: string }
    err.stdout = r.stdout
    err.stderr = r.stderr
    throw err
  }
  return r.stdout
}

/**
 * Quote a string as one sh word. Prompts used to be passed as JSON.stringify(...)
 * inside sh -c, i.e. in double quotes, so every backtick span in an instruction
 * (and in a judged answer) ran as a command and vanished from the prompt.
 */
export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

export function nowStamp(): string {
  return new Date().toISOString().replace(/[.:]/g, "-")
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0)
}

export function artifactDirFor(condition: string, suite: string, taskId: string, run: number): string {
  const dir = join(RESULTS_DIR, condition, suite, taskId, `run${run}`)
  ensureDir(dir)
  return dir
}

export function schemaPath(relPath: string): string {
  return join(CONFIG_DIR, relPath)
}

export function fileExists(path: string): boolean {
  return existsSync(path)
}
