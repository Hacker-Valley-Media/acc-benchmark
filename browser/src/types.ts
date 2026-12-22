// Any key in conditions.json. The first three are the original baseline tools.
export type ConditionId = string
export type SuiteId = "public_web" | "lab"
export type TaskKind = "public" | "fixture"
export type ValidatorType = "text_in_answer" | "text_all_of_in_answer" | "text_any_of_in_answer" | "requires_judge"
  | "makefile_version" | "http_error_recovery" | "laureates_by_year"

export interface CommandPolicy {
  requireAnyPrefix?: string[]
  requireEveryCommandPrefix?: string[]
  forbidAnyPrefix?: string[]
  forbidSubstrings?: string[]
  forbidToolTypes?: string[]
  maxCommands?: number
  /** Accept plain views of relative files in the run's working directory (still counted toward maxCommands). */
  allowLocalFileReads?: boolean
}

export interface PreflightConfig {
  commands: string[]
}

export interface ConditionDef {
  id: ConditionId
  name: string
  tool: string
  toolCommand?: string
  /** browser context id passed as --context on every interceptor command */
  context?: string
  /** environment for the harness's own tool commands and for the agent's shell */
  env?: Record<string, string>
  agentsMd: string
  daemon: "auto" | "explicit"
  daemonStart?: string
  daemonStop?: string
  healthCommand?: string
  commandPolicy?: CommandPolicy
  preflight?: PreflightConfig
  /** The tool's own agent skill directory (absolute, or relative to the bench root); linked into the condition's Codex home. */
  skillDir?: string
  /** Name of the skill folder inside the Codex home (defaults to the directory name). */
  skillName?: string
  /** Prints the tool version for the run environment. */
  versionCommand?: string
  /** MCP servers added to this condition's Codex home; each MCP tool call counts as one command. */
  mcpServers?: Record<string, { command: string; args?: string[]; env?: Record<string, string> }>
}

export interface ValidatorDef {
  type: ValidatorType
  expected?: string[]
  /** laureates_by_year: the page's laureate column for its newest years, and the day it was read. */
  expectedByYear?: Record<string, string[]>
  asOf?: string
}

export interface TaskDef {
  id: string
  name: string
  category: string
  kind: TaskKind
  prompt: string
  url?: string
  judgeHint?: string
  validator: ValidatorDef
}

export interface TaskSuiteFile {
  suite: SuiteId
  tasks: TaskDef[]
}

export interface ModelsConfig {
  agent: {
    provider: string
    model: string
    reasoningEffort: string
    sandbox: "read-only" | "workspace-write" | "danger-full-access"
    approvalPolicy: string
    outputSchema: string
    lockMode: string
  }
  judge: {
    provider: string
    model: string
    reasoningEffort: string
    sandbox: "read-only" | "workspace-write" | "danger-full-access"
    approvalPolicy: string
    outputSchema: string
    lockMode: string
  }
  costModel: {
    enabled: boolean
    reason?: string
  }
}

export interface RunPolicy {
  defaultRepeats: number
  publishedRepeats: number
  randomizeOrder: boolean
  freshStatePerRun: boolean
  sameWorkstationRequired: boolean
  sameBrowserRequired: boolean
  sameNetworkRequired: boolean
  suitesReportedSeparately: boolean
}

export interface ScoringConfig {
  primaryMetrics: string[]
  secondaryMetrics: string[]
  interceptorTelemetry: string[]
}

export interface BenchConfig {
  conditions: Record<ConditionId, ConditionDef>
  models: ModelsConfig
  runPolicy: RunPolicy
  scoring: ScoringConfig
  suites: Record<SuiteId, TaskDef[]>
}

export interface InterceptorTelemetry {
  tree_count: number
  text_count: number
  state_count: number
  diff_count: number
  net_log_count: number
  net_headers_count: number
  scene_count: number
  os_input_count: number
  monitor_count: number
  replay_generated: boolean
  replay_used: boolean
}

export interface UsageMetrics {
  input_tokens: number
  input_tokens_cached: number
  input_tokens_uncached: number
  output_tokens: number
  reasoning_tokens: number
  total_cost_usd: number | null
  wall_clock_seconds: number
  turn_count: number
  command_count: number
  error_count: number
  command_log: string[]
  /** read-only views of skill docs (cat/sed/head … SKILL.md); exempt from the command cap and prefix policy */
  skill_read_log: string[]
  tool_log: string[]
  interceptor_telemetry?: InterceptorTelemetry
}

export interface DeterministicGrade {
  pass: boolean
  score: number
  reason: string
  mode: "deterministic"
}

export interface JudgeGrade {
  pass: boolean
  score: number
  reason: string
  confidence: string
  mode: "judge"
  judge_model: string
}

export interface InvalidGrade {
  pass: false
  score: 0
  reason: string
  mode: "invalid"
}

export type GradeResult = DeterministicGrade | JudgeGrade | InvalidGrade

export interface RunSpec {
  suite: SuiteId
  condition: ConditionId
  taskId: string
  run: number
}

export interface RunEnvironment {
  os: string
  browser: string
  interceptorVersion?: string
  axiVersion?: string
  agentBrowserVersion?: string
  /** versionCommand output per condition */
  toolVersions?: Record<string, string>
  interceptorCommit?: string
  axiCommit?: string
  fixtureVersion?: string
  codexModel: string
}

export interface AgentFinalMessage {
  answer: string
  evidence: string[]
}

export interface RunResult {
  suite: SuiteId
  condition: ConditionId
  taskId: string
  taskName: string
  run: number
  timestamp: string
  model: string
  environment: RunEnvironment
  usage: UsageMetrics
  grade: GradeResult
  final: AgentFinalMessage
  artifactDir: string
  setupError?: string
}

export interface HeadlineSummaryRow {
  condition: ConditionId
  suite: SuiteId
  attempted: number
  valid: number
  invalid: number
  successRate: number
  avgSeconds: number
  avgTurns: number
  avgCommands: number
  avgInputTokens: number
  avgOutputTokens: number
  avgCost: number | null
}
