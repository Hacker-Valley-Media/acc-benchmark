// Start or stop a Chrome for Testing instance with its own profile, for the bench's
// per-run browser lifecycle (every tool gets the same Chromium build).
//
//   bun src/cft.ts start <name> [--ext <dir>] [--headless] [--port <n>]
//   bun src/cft.ts stop <name>
//
// Windowed instances (extension tools) open through LaunchServices so the window is
// the visible one on the VM's screen; headless instances are plain child processes.
import { existsSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"

const HOME = process.env.HOME ?? ""
const CHROME = process.env.BENCH_CHROME ??
  `${HOME}/.cache/puppeteer/chrome/mac_arm-154.0.8037.57/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`
const APP = CHROME.replace(/\/Contents\/MacOS\/[^/]+$/, "")

const [verb, name, ...rest] = Bun.argv.slice(2)
if (!verb || !name || !/^[\w-]+$/.test(name)) {
  console.error("usage: cft.ts start|stop <name> [--ext <dir>] [--headless] [--port <n>]")
  process.exit(2)
}
const flag = (f: string) => { const i = rest.indexOf(f); return i >= 0 ? rest[i + 1] : undefined }
const udd = join(HOME, "bench-profiles", name)
// Windowed tools run side by side in a parallel matrix; each gets its own quadrant of
// the 1920x1080 guest screen so no window covers another (a covered window's tabs are
// hidden and throttled). Anything else opens at the top left.
const TILES: Record<string, [number, number]> = {
  interceptor: [0, 25], opencli: [960, 25], bsk: [0, 565], "mcp-chrome": [960, 565],
  // Interceptor-only skill trials: four Interceptor workers per machine.
  ic1: [0, 25], ic2: [960, 25], ic3: [0, 565], ic4: [960, 565],
}
const [tx, ty] = TILES[name] ?? [0, 25]
const size = TILES[name] ? "960,515" : "1440,900"

function mainPids(): number[] {
  const out = Bun.spawnSync(["ps", "-axo", "pid=,command="]).stdout.toString()
  return out.split("\n")
    .filter((l) => l.includes(`--user-data-dir=${udd}`) && !l.includes("--type="))
    .map((l) => Number(l.trim().split(/\s+/)[0]))
    .filter((n) => n > 0 && n !== process.pid)
}

async function stop(): Promise<void> {
  for (const pid of mainPids()) try { process.kill(pid, "SIGTERM") } catch {}
  for (let i = 0; i < 50 && mainPids().length; i++) await Bun.sleep(200)
  for (const pid of mainPids()) try { process.kill(pid, "SIGKILL") } catch {}
}

async function waitFor(check: () => Promise<boolean> | boolean, ms: number, what: string): Promise<void> {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (await check()) return
    await Bun.sleep(250)
  }
  throw new Error(`timed out waiting for ${what}`)
}

if (verb === "stop") {
  await stop()
  process.exit(0)
}
if (verb !== "start") { console.error(`unknown verb ${verb}`); process.exit(2) }

await stop()
mkdirSync(udd, { recursive: true })
// No restored tabs from the previous run.
for (const f of ["Default/Sessions", "Default/Current Session", "Default/Current Tabs", "Default/Last Session", "Default/Last Tabs"]) {
  rmSync(join(udd, f), { recursive: true, force: true })
}
const ext = flag("--ext")
if (ext && !existsSync(join(ext, "manifest.json"))) throw new Error(`no manifest.json in ${ext}`)
const port = flag("--port")
const headless = rest.includes("--headless")
const args = [
  `--user-data-dir=${udd}`,
  "--no-first-run", "--no-default-browser-check", "--disable-search-engine-choice-screen",
  "--hide-crash-restore-bubble", `--window-size=${size}`, `--window-position=${tx},${ty}`,
  ...(ext ? [`--load-extension=${ext}`] : []),
  ...(port ? [`--remote-debugging-port=${port}`] : []),
  ...(headless ? ["--headless=new"] : []),
  "about:blank",
]
if (headless) {
  Bun.spawn([CHROME, ...args], { stdio: ["ignore", "ignore", "ignore"], detached: true }).unref()
} else {
  const r = Bun.spawnSync(["open", "-na", APP, "--args", ...args])
  if (!r.success) throw new Error(`open failed: ${r.stderr.toString()}`)
}
await waitFor(() => mainPids().length > 0, 20_000, `${name} browser process`)
if (port) {
  await waitFor(async () => {
    try { return (await fetch(`http://127.0.0.1:${port}/json/version`)).ok } catch { return false }
  }, 20_000, `CDP on port ${port}`)
}
console.log(`started ${name}${headless ? " (headless)" : ""}${port ? ` cdp=${port}` : ""}`)
