import type { AgentFinalMessage, CommandPolicy, ConditionDef, UsageMetrics } from "./types"

function splitShell(command: string): string[] {
  return command
    .split(/\n|&&|\|\||;/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/^(?:[A-Za-z_]\w*=\S*\s+)+/, ""))
}

function matchesPrefix(command: string, prefix: string): boolean {
  const candidates = prefix.includes(" ") ? [prefix] : [prefix, `/bin/zsh -lc ${prefix}`, `zsh -lc ${prefix}`]
  return splitShell(command).some((segment) => candidates.some((candidate) => segment === candidate || segment.includes(candidate + " ") || segment.endsWith(candidate)))
}

// The words in command position of every piped/chained command: what actually runs.
// Forbidden prefixes are checked here, not as substrings, so `--label python` or a
// `.../wiki/Python_(...)` URL is not "running python" (false positives, 2026-12-13).
export function commandHeads(command: string): string[] {
  const inner = command.replace(/^(?:\/bin\/)?(?:zsh|bash|sh) -lc\s+/, "").replace(/^(["'])([\s\S]*)\1$/, "$2")
  const segments: string[] = []
  let cur = "", quote: string | null = null
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    // $(...) and backticks still run inside double quotes.
    if (quote === '"' && ((ch === "$" && inner[i + 1] === "(") || ch === "`")) { if (ch === "$") i++; segments.push(cur); cur = ""; continue }
    if (quote) { cur += ch; if (ch === quote) quote = null; continue }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue }
    if (ch === "\n" || ch === ";" || ch === "|" || ch === "(" || ch === "`" || (ch === "&" && inner[i + 1] === "&") || (ch === "$" && inner[i + 1] === "(")) {
      if (inner[i + 1] === ch || (ch === "$" && inner[i + 1] === "(")) i++
      segments.push(cur); cur = ""; continue
    }
    cur += ch
  }
  segments.push(cur)
  return segments.map((s) => s.trim().replace(/^(?:[A-Za-z_]\w*=\S*\s+)+/, "").replace(/^(?:env|exec|sudo|command|time|nohup|xargs)\s+(?:-\S+\s+)*/, "").replace(/^\S*\//, "").trim()).filter(Boolean)
}
function runsCommand(command: string, prefix: string): boolean {
  return commandHeads(command).some((head) => head === prefix || head.startsWith(prefix + " "))
}

// A plain view of a file the tool wrote into the run's own (initially empty) working
// directory, e.g. playwright-cli snapshot files. Relative paths only: no absolute
// path, home path or parent directory, so bench sources stay out of reach.
export function isLocalFileRead(command: string): boolean {
  const inner = command.replace(/^(?:\/bin\/)?(?:zsh|bash|sh) -lc\s+/, "").replace(/^(["'])([\s\S]*)\1$/, "$2")
  // Quote-aware: a pattern like "India|China" or "a/b" inside quotes is an argument, not a
  // pipe or a path (a naive split rejected `grep -E "A|B" .playwright-cli/page.yml`, 2026-12-13).
  const segments: string[] = []
  let cur = "", quote: string | null = null
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (quote) { if (ch === quote) quote = null; else cur += ch === " " ? "\u0000" : ch === "/" || ch === "~" || ch === "." ? "_" : ch; continue }
    if (ch === "'" || ch === '"') { quote = ch; continue }
    if (ch === "\n" || ch === ";" || ch === "|" || (ch === "&" && inner[i + 1] === "&")) { if (inner[i + 1] === ch) i++; segments.push(cur); cur = ""; continue }
    cur += ch
  }
  segments.push(cur)
  const parts = segments.map((p) => p.trim()).filter(Boolean)
  const reads = parts.filter((p) => !/^[A-Za-z_]\w*=\S*$/.test(p)) // f=tool-results/x.txt; grep … "$f"
  return reads.length > 0 && parts.every((p) => (/^[A-Za-z_]\w*=[^~\/]\S*$/.test(p) || /^(?:cat|sed|head|tail|grep|rg|wc|less|more|jq|cut|sort|uniq|tr|nl|ls)\b/.test(p)) && !/(?:^|\s)[~\/]/.test(p) && !p.includes(".."))
}

function checkPolicy(policy: CommandPolicy | undefined, commands: string[]): string | null {
  return checkPolicyWithTools(policy, commands, [])
}

function checkPolicyWithTools(policy: CommandPolicy | undefined, commands: string[], toolTypes: string[]): string | null {
  if (!policy) return null
  if (policy.maxCommands !== undefined && commands.length > policy.maxCommands) {
    return `Command count ${commands.length} exceeded max ${policy.maxCommands}`
  }
  if ((policy.requireAnyPrefix ?? []).length > 0) {
    const matched = commands.some((command) => (policy.requireAnyPrefix ?? []).some((prefix) => matchesPrefix(command, prefix)))
    if (!matched) return `No command matched required prefixes: ${(policy.requireAnyPrefix ?? []).join(", ")}`
  }
  if ((policy.requireEveryCommandPrefix ?? []).length > 0) {
    for (const command of commands) {
      const matched = (policy.requireEveryCommandPrefix ?? []).some((prefix) => matchesPrefix(command, prefix)) ||
        (policy.allowLocalFileReads === true && isLocalFileRead(command))
      if (!matched) return `Command did not match required prefixes: ${command}`
    }
  }
  for (const toolType of toolTypes) {
    if ((policy.forbidToolTypes ?? []).includes(toolType)) {
      return `Forbidden tool type detected: ${toolType}`
    }
  }
  for (const command of commands) {
    if ((policy.forbidAnyPrefix ?? []).some((prefix) => runsCommand(command, prefix))) {
      return `Forbidden command prefix detected: ${command}`
    }
    if ((policy.forbidSubstrings ?? []).some((piece) => command.includes(piece))) {
      return `Forbidden command substring detected: ${command}`
    }
  }
  return null
}

export function validateCommandPolicy(condition: ConditionDef, usage: UsageMetrics): string | null {
  return checkPolicyWithTools(condition.commandPolicy, usage.command_log, usage.tool_log)
}

const LOCAL_LEAK_PATTERNS = [
  /\bfixtures\//i,
  /\bconfig\/tasks-/i,
  /\bsrc\/server\.ts\b/i,
  /\bREADME\.md\b/i,
  /\bSKILL\.md\b/i,
]

export function validateFinalAnswerPolicy(final: AgentFinalMessage): string | null {
  const combined = [final.answer, ...(final.evidence ?? [])].join("\n")
  const leaked = LOCAL_LEAK_PATTERNS.find((pattern) => pattern.test(combined))
  return leaked ? `Final answer references local benchmark source: ${leaked}` : null
}
