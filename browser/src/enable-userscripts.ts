// One-time profile setup: turn on "Allow User Scripts" for an extension in a bench
// Chrome for Testing profile, the same switch a person flips on chrome://extensions.
// Chrome resets it when a profile is copied or the machine id changes, so cloned
// profiles and cloned VMs need this once. The debugging port is open only while this
// runs; bench runs start the browser without it.
//
//   bun src/enable-userscripts.ts <profile> <extension dir> [extension id]
const [profile, ext, extId = "gomcpnagjjlhehnkoobkjgnkbleiooed"] = Bun.argv.slice(2)
if (!profile || !ext) { console.error("usage: enable-userscripts.ts <profile> <extension dir> [extension id]"); process.exit(2) }
const port = 9400 + Math.floor(Math.random() * 400)
const cft = new URL("./cft.ts", import.meta.url).pathname
const run = (args: string[]) => { const r = Bun.spawnSync(["bun", cft, ...args]); if (!r.success) throw new Error(r.stderr.toString()) }

run(["start", profile, "--ext", ext, "--port", String(port)])
try {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?chrome://extensions/`, { method: "PUT" })).json() as { webSocketDebuggerUrl: string }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad })
  let id = 0
  const call = (method: string, params: object) => new Promise<any>((ok) => {
    const n = ++id
    const onMsg = (e: MessageEvent) => { const m = JSON.parse(String(e.data)); if (m.id === n) { ws.removeEventListener("message", onMsg); ok(m) } }
    ws.addEventListener("message", onMsg)
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const evaluate = (expression: string) => call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
  for (let i = 0; i < 40; i++) {
    const r = await evaluate("typeof chrome?.developerPrivate?.updateExtensionConfiguration")
    if (r.result?.result?.value === "function") break
    await Bun.sleep(250)
  }
  const set = await evaluate(`chrome.developerPrivate.updateExtensionConfiguration({extensionId: ${JSON.stringify(extId)}, userScriptsAccess: true}).then(() => "ok", (e) => "error: " + e.message)`)
  const info = await evaluate(`chrome.developerPrivate.getExtensionInfo(${JSON.stringify(extId)}).then((x) => JSON.stringify({version: x.version, userScriptsAccess: x.userScriptsAccess}))`)
  console.log(profile, set.result?.result?.value ?? JSON.stringify(set), info.result?.result?.value ?? JSON.stringify(info))
  ws.close()
} finally {
  run(["stop", profile])
}
