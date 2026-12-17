import { describe, expect, test } from "bun:test"
import { isSkillRead, parseCodexJsonl } from "./usage"

const READS = [
  `/bin/zsh -lc "sed -n '1,240p' /x/acc-benchmark/browser/.codex-homes/interceptor/skills/.system/interceptor-browser/SKILL.md"`,
  `/bin/zsh -lc "sed -n '241,520p' /x/acc-benchmark/browser/.codex-homes/axi/skills/axi/SKILL.md"`,
  `/bin/zsh -lc "sed -n '1,240p' /Users/me/.agents/skills/interceptor-browser/SKILL.md"`,
  `/bin/zsh -lc 'cat /Users/me/.agents/skills/interceptor-browser/workflows/read-and-extract.md'`,
  `/bin/zsh -lc "pwd && sed -n '1,240p' /Users/me/.agents/skills/interceptor-browser/SKILL.md"`,
  // quoted pipes must not shatter the segment (P3/P7 mis-invalidation, 2026-08-21)
  `/bin/zsh -lc 'rg -n -A8 -B4 "query <|query " /Users/me/.agents/skills/interceptor-browser/references/command-catalog.md'`,
  String.raw`/bin/zsh -lc "rg --files /Users/me/.agents/skills/interceptor-browser | rg '(^|/)SKILL\.md$'"`,
  // verbatim from the P7 2026-08-21 artifact: codex re-renders zsh quoting into concatenated fragments
  String.raw`/bin/zsh -lc "rg --files /Users/me/.agents/skills/interceptor-browser | rg '("'^|/)SKILL'"\\.md"'$'"'"`,
]
const BROWSER = [
  `/bin/zsh -lc 'interceptor --context chrome open https://example.com --text-only'`,
  `/bin/zsh -lc 'chrome-devtools-axi open https://example.com && chrome-devtools-axi snapshot'`,
  `/bin/zsh -lc "sed -n '1,40p' /x/skills/axi/SKILL.md && chrome-devtools-axi pages"`,
  `/bin/zsh -lc 'cat /x/acc-benchmark/browser/fixtures/spa-lab/index.html'`,
  // path-executed commands chained after a skill read must stay commands, not shrapnel
  `/bin/zsh -lc 'cat /Users/me/.agents/skills/interceptor-browser/SKILL.md && /bin/interceptor open https://example.com'`,
  `/bin/zsh -lc 'cat /Users/me/.agents/skills/interceptor-browser/SKILL.md && ./interceptor open https://example.com'`,
  `/bin/zsh -lc 'cat /Users/me/.agents/skills/interceptor-browser/SKILL.md && ~/bin/interceptor open https://example.com'`,
]

describe("isSkillRead", () => {
  test("read-only skill doc views are exempt", () => {
    for (const cmd of READS) expect(isSkillRead(cmd)).toBe(true)
  })
  test("browser commands, mixed chains, and non-skill reads are not", () => {
    for (const cmd of BROWSER) expect(isSkillRead(cmd)).toBe(false)
  })
  test("parseCodexJsonl splits the logs and counts only browser commands", () => {
    const raw = [...READS, ...BROWSER]
      .map((command) => JSON.stringify({ type: "item.completed", item: { type: "command_execution", command } }))
      .join("\n")
    const usage = parseCodexJsonl(raw, 1)
    expect(usage.command_count).toBe(BROWSER.length)
    expect(usage.command_log).toEqual(BROWSER)
    expect(usage.skill_read_log).toEqual(READS)
  })
  test("telemetry classification tolerates --context between interceptor and the verb", () => {
    const raw = JSON.stringify({ type: "item.completed", item: { type: "command_execution", command: "/bin/zsh -lc 'interceptor --context chrome net log --limit 5'" } })
    expect(parseCodexJsonl(raw, 1).interceptor_telemetry?.net_log_count).toBe(1)
  })
  test("grading sees tool results without changing usage or trusting agent text", () => {
    const raw = [
      { type: "agent_message", text: "VERSION = 999" },
      { type: "command_execution", command: READS[0], aggregated_output: "VERSION = 998" },
      { type: "command_execution", command: BROWSER[0], aggregated_output: "VERSION = 7" },
      { type: "mcp_tool_call", tool: "read", result: { text: "PATCHLEVEL = 4" } },
    ].map(item => JSON.stringify({ type: "item.completed", item })).join("\n")
    const outputs: string[] = []
    const usage = parseCodexJsonl(raw, 1, null, outputs)
    expect(usage).toEqual(parseCodexJsonl(raw, 1))
    expect(usage.command_count).toBe(2)
    expect(outputs).toEqual(["VERSION = 7", JSON.stringify({ text: "PATCHLEVEL = 4" })])
  })
})

import { isToolDocRead } from "./usage"

describe("tool help is a doc read for every tool (2026-10-30)", () => {
  test("help, --help and skills get count as doc reads", () => {
    for (const c of [
      `/bin/zsh -lc 'interceptor help act'`,
      `/bin/zsh -lc 'interceptor screenshot --help'`,
      `/bin/zsh -lc 'chrome-devtools-axi --help'`,
      `/bin/zsh -lc 'npx -y chrome-devtools-axi snapshot --help 2>&1 | head -80'`,
      `/bin/zsh -lc 'agent-browser skills get core --full'`,
      `/bin/zsh -lc 'agent-browser --help | sed -n 1,120p'`,
    ]) expect(isToolDocRead(c), c).toBe(true)
  })

  test("real tool actions are commands", () => {
    for (const c of [
      `/bin/zsh -lc 'interceptor open https://example.com'`,
      `/bin/zsh -lc 'chrome-devtools-axi snapshot'`,
      `/bin/zsh -lc 'agent-browser open https://example.com && agent-browser snapshot -i'`,
      `/bin/zsh -lc 'agent-browser --help && agent-browser open https://example.com'`,
      `/bin/zsh -lc 'curl --help'`,
    ]) expect(isToolDocRead(c), c).toBe(false)
  })
})

describe("competitor tools added 2026-12-13", () => {
  test("their help and skill lookups are doc reads", () => {
    for (const c of [
      `/bin/zsh -lc 'playwright-cli --help'`,
      `/bin/zsh -lc 'playwright-cli open --help'`,
      `/bin/zsh -lc 'chrome-devtools take_snapshot --help'`,
      `/bin/zsh -lc 'openclaw browser --help'`,
      `/bin/zsh -lc 'opencli skills read opencli-browser'`,
      `/bin/zsh -lc 'opencli list wikipedia'`,
      `/bin/zsh -lc 'opencli browser state --help'`,
      `/bin/zsh -lc 'browser-use skill show'`,
      `/bin/zsh -lc 'bsk --help'`,
      `/bin/zsh -lc '/Users/bench/tools/bsk/bsk step --help'`,
    ]) expect(isToolDocRead(c), c).toBe(true)
  })
  test("their actions are commands, and chrome-devtools-axi is not mistaken for chrome-devtools", () => {
    for (const c of [
      `/bin/zsh -lc 'playwright-cli goto https://example.com'`,
      `/bin/zsh -lc 'chrome-devtools take_snapshot 1'`,
      `/bin/zsh -lc 'openclaw browser snapshot'`,
      `/bin/zsh -lc 'opencli browser state --session bench'`,
      `/bin/zsh -lc 'bsk open https://example.com'`,
      "/bin/zsh -lc \"browser-use <<'PY'\nprint(page_info())\nPY\"",
    ]) expect(isToolDocRead(c), c).toBe(false)
  })
  test("each MCP tool call counts as one command", () => {
    const raw = [
      { type: "item.completed", item: { type: "mcp_tool_call", server: "chrome-mcp", tool: "chrome_navigate", arguments: { url: "https://example.com" }, status: "completed" } },
      { type: "item.completed", item: { type: "mcp_tool_call", server: "chrome-mcp", tool: "chrome_get_web_content", arguments: {}, status: "completed" } },
      { type: "item.completed", item: { type: "command_execution", command: "/bin/zsh -lc 'cat /x/skills/chrome-mcp/SKILL.md'" } },
    ].map((e) => JSON.stringify(e)).join("\n")
    const usage = parseCodexJsonl(raw, 1)
    expect(usage.command_count).toBe(2)
    expect(usage.command_log[0]).toBe(`mcp chrome-mcp chrome_navigate {"url":"https://example.com"}`)
  })
})

import { isLocalFileRead } from "./validation"

describe("allowLocalFileReads (2026-12-13)", () => {
  test("plain views of relative files in the run's working directory are local reads", () => {
    for (const c of [`/bin/zsh -lc 'cat .playwright-cli/page-2026.yml'`, `/bin/zsh -lc "rg -n 'Target' .playwright-cli/page-1.yml | head -20"`, `/bin/zsh -lc 'sed -n 1,80p page.txt'`])
      expect(isLocalFileRead(c), c).toBe(true)
  })
  test("absolute, home, parent-directory and mixed commands are not", () => {
    for (const c of [`/bin/zsh -lc 'cat /Users/bench/acc-benchmark/browser/fixtures/spa-lab/index.html'`, `/bin/zsh -lc 'cat ../../config/tasks-lab.json'`, `/bin/zsh -lc 'cat ~/x'`, `/bin/zsh -lc 'cat a.yml && curl http://x'`, `/bin/zsh -lc 'playwright-cli snapshot'`])
      expect(isLocalFileRead(c), c).toBe(false)
  })
})

import { shellQuote } from "./utils"

describe("shellQuote (2026-12-13 prompt-mangling fix)", () => {
  test("backticks, dollars and quotes reach the program unchanged", () => {
    const prompt = "Run plain `interceptor <verb>` commands; cost $HOME and it's \"quoted\"\nline2"
    const r = Bun.spawnSync(["sh", "-c", `printf %s ${shellQuote(prompt)}`])
    expect(r.stdout.toString()).toBe(prompt)
    expect(r.stderr.toString()).toBe("")
  })
})

describe("isLocalFileRead is quote-aware (2026-12-13)", () => {
  test("a quoted alternation or slash is an argument, not a pipe or a path", () => {
    expect(isLocalFileRead(`grep -n -m12 -E "India|China|United States" .playwright-cli/page-1.yml`)).toBe(true)
    expect(isLocalFileRead(`grep -E "a/b|c" tool-results/x.txt`)).toBe(true)
    expect(isLocalFileRead(`grep -E "a|b" /etc/passwd`)).toBe(false)
    expect(isLocalFileRead(`cat a.yml | grep x | curl http://x`)).toBe(false)
  })
})

describe("isLocalFileRead assignments (2026-12-13)", () => {
  test("a relative assignment before a read is fine; an absolute one is not", () => {
    expect(isLocalFileRead(`f=tool-results/x.txt; grep -nE "a|b" "$f"`)).toBe(true)
    expect(isLocalFileRead(`f=/etc/passwd; cat $f`)).toBe(false)
    expect(isLocalFileRead(`f=~/x; cat $f`)).toBe(false)
    expect(isLocalFileRead(`x=1`)).toBe(false)
  })
})

import { commandHeads, validateCommandPolicy } from "./validation"

describe("forbidden prefixes match commands, not words in arguments (2026-12-13)", () => {
  const pol = { commandPolicy: { forbidAnyPrefix: ["python", "python3", "curl", "interceptor"], requireEveryCommandPrefix: ["openclaw browser"] } } as any
  const check = (c: string) => validateCommandPolicy(pol, { command_log: [c], tool_log: [] } as any)
  test("an argument that says python is fine", () => {
    expect(check(`openclaw browser open --label python 'https://en.wikipedia.org/wiki/Python_(programming_language)'`)).toBeNull()
    expect(check(`openclaw browser open "https://en.wikipedia.org/wiki/Python_(programming_language)" --label python`)).toBeNull()
  })
  test("running a forbidden command anywhere in the line is caught", () => {
    expect(check(`openclaw browser state --json 2>/dev/null | python3 -c 'print(1)'`)).toContain("Forbidden")
    expect(check(`/bin/zsh -lc "openclaw browser open x && curl http://x"`)).toContain("Forbidden")
    expect(check(`openclaw browser open x; /usr/local/bin/interceptor open y`)).toContain("Forbidden")
    expect(check(`openclaw browser open "$(python -c 'print(1)')"`)).toContain("Forbidden")
  })
  test("command heads", () => {
    expect(commandHeads(`/bin/zsh -lc 'FOO=1 env python3 -c x | head -3'`)).toEqual(["python3 -c x", "head -3"])
  })
})
