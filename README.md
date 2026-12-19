# ACC Benchmark: Agentic Computer Control

How well do AI models control a computer through the tools built for agents? The ACC Benchmark runs the same tasks across models and tools, grades every run the same way, and publishes every run.

Browser control is the first benchmark here. Each model drives each browser tool from its own agent CLI, in a fresh browser in a macOS VM, and every answer is graded.

- **Leaderboard page:** https://hacker-valley-media.github.io/acc-benchmark/
- **Raw data:** [`data/`](data/) (one JSON line per run: answer, grade, reason, time, tokens, command log)
- **Run it yourself:** [`browser/README.md`](browser/README.md)

## Browser control leaderboard

<!-- top:start -->
**8,317 runs, Dec 13, 2026 to Dec 18, 2026:** 29 models × 10 browser tools × 19 tasks, one or two passes per task (the Runs column shows how many). Score = share of runs that passed.

- **Browser control score:** GPT 6.3 Astra (99.6%) and Gemini 4 Neon (99.5%) pass the most tasks across all 10 browser tools.
- **Time per task:** DeepSeek 4.1 Flash (10.6 s) and Gemma 4 (11.6 s) finish tasks fastest (median).
- **Commands per task:** Claude Opus 5.5 uses the fewest tool commands per task (3.3), followed by Claude Sonnet 5.5 (3.6).
- **Input tokens:** Claude Sonnet 5.5 reads the least context per task (64K input tokens), followed by Claude Opus 5.5 (68K).
- **Best browser tool:** Interceptor (95.5%) and chrome-devtools-axi (94.9%) score highest when every model's runs are counted.

### Model leaderboard

| Rank | Model | Agent | ACC Browser score | Runs | Median time per task | Commands per task | Input tokens per task |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | **GPT 6.3 Astra** | Codex CLI, high effort | **99.6%** | 268 | 44.4 s | 4.0 | 102K |
| 2 | **Gemini 4 Neon** | Antigravity CLI, high | **99.5%** | 380 | 41.0 s | 4.2 | 137K |
| 3 | **Kimi K3.1 Pro** | OpenCode (Ollama cloud) | **99.3%** | 271 | 25.6 s | 4.7 | 102K |
| 4 | **Gemini 4 Helium** | Antigravity CLI, high | **99.2%** | 380 | 35.7 s | 4.4 | 149K |
| 5 | **Claude Opus 5.5** | Claude Code, high effort | **98.9%** | 261 | 25.8 s | 3.3 | 68K |
| 6 | **Gemini 4 Carbon** | Antigravity CLI, high | **98.8%** | 256 | 122.6 s | 4.6 | 232K |
| 7 | **Gemini 4 Hydrogen** | Antigravity CLI, high | **97.4%** | 269 | 35.3 s | 4.6 | 162K |
| 8 | **GPT 6.2 Sol** | Codex CLI, high effort | **97.4%** | 266 | 39.7 s | 4.3 | 137K |
| 9 | **GPT 6.1 Terra** | Codex CLI, high effort | **96.1%** | 380 | 18.7 s | 4.3 | 120K |
| 10 | **Claude Sonnet 5.5** | Claude Code, high effort | **94.2%** | 380 | 12.1 s | 3.6 | 64K |

<details><summary>Show all 29 models</summary>

| Rank | Model | Agent | ACC Browser score | Runs | Median time per task | Commands per task | Input tokens per task |
|---:|---|---|---:|---:|---:|---:|---:|
| 11 | **Grok 4.7** | Grok CLI, high effort | **93.9%** | 380 | 42.2 s | 4.3 | 184K |
| 12 | **Ergo** | OpenCode (Ollama cloud) | **93.9%** | 246 | 32.7 s | 4.9 | 103K |
| 13 | **Grok 4.7 Build Fast** | Grok CLI, high effort | **91.9%** | 260 | 43.4 s | 4.4 | 188K |
| 14 | **GLM-5.4** | OpenCode (Ollama cloud) | **91.5%** | 260 | 26.9 s | 4.7 | 100K |
| 15 | **GPT 6 Luna** | Codex CLI, high effort | **91.4%** | 267 | 46.6 s | 5.1 | 138K |
| 16 | **HY4** | OpenCode (Ollama cloud) | **91.0%** | 255 | 43.9 s | 5.3 | 129K |
| 17 | **GLM-5.3** | OpenCode (Ollama cloud) | **90.8%** | 260 | 23.4 s | 4.8 | 107K |
| 18 | **GLM-5.3 Flash** | OpenCode (Ollama cloud) | **89.7%** | 262 | 22.4 s | 4.6 | 87K |
| 19 | **DeepSeek 4.1 Flash** | OpenCode (Ollama cloud) | **89.5%** | 380 | 10.6 s | 4.6 | 90K |
| 20 | **MiMo V2.6 Pro** | OpenCode (Ollama cloud) | **88.8%** | 268 | 25.0 s | 4.8 | 102K |
| 21 | **Kimi K3** | OpenCode (Ollama cloud) | **88.5%** | 262 | 24.8 s | 4.6 | 87K |
| 22 | **Claude Haiku 5.5** | Claude Code, high effort | **88.5%** | 253 | 27.4 s | 4.5 | 98K |
| 23 | **MiMo V2.6 Flash** | OpenCode (Ollama cloud) | **88.5%** | 252 | 22.5 s | 4.9 | 92K |
| 24 | **Mistral Large 4** | OpenCode (Ollama cloud) | **74.9%** | 267 | 27.3 s | 4.8 | 76K |
| 25 | **MiniMax M3.1 Flash** | OpenCode (Ollama cloud) | **74.3%** | 257 | 30.0 s | 5.6 | 113K |
| 26 | **Beam** | OpenCode (Ollama cloud) | **73.1%** | 275 | 24.3 s | 5.0 | 87K |
| 27 | **Inkling 2 Small** | OpenCode (Ollama cloud) | **71.0%** | 269 | 16.4 s | 4.9 | 106K |
| 28 | **Gemma 4** | OpenCode (Ollama cloud) | **70.0%** | 260 | 11.6 s | 5.0 | 83K |
| 29 | **Muse Spark Open** | OpenCode (Ollama cloud) | **66.7%** | 273 | 24.5 s | 5.8 | 127K |

</details>

### Score by model and tool

Each cell is one model driving one tool (19 to 38 runs). Bold marks the best model for each tool.

| Model | Interceptor | chrome-devtools-axi | Playwright CLI | agent-browser | Browser Use | Chrome DevTools MCP | OpenCLI | OpenClaw browser | Tencent BrowserSkill | mcp-chrome | All tools |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **GPT 6.3 Astra** | 100.0% | 100.0% | 100.0% | 100.0% | 96.2% | 100.0% | 100.0% | 100.0% | **100.0%** | **100.0%** | **99.6%** |
| **Gemini 4 Neon** | **100.0%** | 100.0% | 100.0% | 100.0% | **100.0%** | 100.0% | 100.0% | 100.0% | 100.0% | 94.7% | **99.5%** |
| **Kimi K3.1 Pro** | 100.0% | 96.6% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 96.0% | **99.3%** |
| **Gemini 4 Helium** | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 97.4% | 94.7% | **99.2%** |
| **Claude Opus 5.5** | 100.0% | **100.0%** | **100.0%** | **100.0%** | 96.2% | **100.0%** | **100.0%** | **100.0%** | 96.3% | 95.8% | **98.9%** |
| **Gemini 4 Carbon** | 100.0% | 100.0% | 96.6% | 100.0% | 100.0% | 100.0% | 100.0% | 94.7% | 100.0% | 95.8% | **98.8%** |
| **Gemini 4 Hydrogen** | 100.0% | 93.3% | 100.0% | 97.0% | 100.0% | 100.0% | 96.0% | 95.0% | 100.0% | 92.9% | **97.4%** |
| **GPT 6.2 Sol** | 100.0% | 100.0% | 93.1% | 100.0% | 100.0% | 95.8% | 100.0% | 95.5% | 100.0% | 88.0% | **97.4%** |
| **GPT 6.1 Terra** | 100.0% | 100.0% | 100.0% | 100.0% | 94.7% | 100.0% | 100.0% | 97.4% | 97.4% | 71.1% | **96.1%** |
| **Claude Sonnet 5.5** | 92.1% | 97.4% | 97.4% | 97.4% | 94.7% | 94.7% | 94.7% | 97.4% | 97.4% | 78.9% | **94.2%** |

<details><summary>Show all 29 models</summary>

| Model | Interceptor | chrome-devtools-axi | Playwright CLI | agent-browser | Browser Use | Chrome DevTools MCP | OpenCLI | OpenClaw browser | Tencent BrowserSkill | mcp-chrome | All tools |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Grok 4.7** | 100.0% | 92.1% | 100.0% | 94.7% | 89.5% | 97.4% | 92.1% | 92.1% | 86.8% | 94.7% | **93.9%** |
| **Ergo** | 100.0% | 100.0% | 96.6% | 95.2% | 95.2% | 92.3% | 100.0% | 95.5% | 88.5% | 73.9% | **93.9%** |
| **Grok 4.7 Build Fast** | 96.2% | 95.7% | 100.0% | 92.3% | 85.2% | 96.0% | 88.0% | 91.7% | 90.3% | 83.3% | **91.9%** |
| **GLM-5.4** | 100.0% | 96.0% | 92.3% | 100.0% | 89.7% | 96.8% | 92.3% | 72.7% | 88.5% | 85.2% | **91.5%** |
| **GPT 6 Luna** | 96.3% | 88.9% | 96.4% | 93.1% | 100.0% | 100.0% | 95.8% | 81.8% | 84.0% | 75.0% | **91.4%** |
| **HY4** | 96.2% | 88.0% | 96.2% | 93.1% | 92.0% | 92.6% | 88.5% | 85.0% | 96.2% | 80.0% | **91.0%** |
| **GLM-5.3** | 100.0% | 96.0% | 95.7% | 91.7% | 80.0% | 87.9% | 92.0% | 91.3% | 88.5% | 85.7% | **90.8%** |
| **GLM-5.3 Flash** | 96.8% | 96.2% | 96.4% | 100.0% | 96.2% | 76.0% | 88.5% | 80.0% | 80.8% | 84.0% | **89.7%** |
| **DeepSeek 4.1 Flash** | 100.0% | 97.4% | 92.1% | 94.7% | 94.7% | 86.8% | 84.2% | 89.5% | 86.8% | 68.4% | **89.5%** |
| **MiMo V2.6 Pro** | 100.0% | 100.0% | 96.4% | 100.0% | 96.2% | 92.9% | 92.3% | 82.6% | 84.0% | 42.9% | **88.8%** |
| **Kimi K3** | 96.3% | 96.3% | 92.9% | 96.4% | 88.9% | 88.9% | 84.0% | 91.3% | 69.6% | 77.8% | **88.5%** |
| **Claude Haiku 5.5** | 100.0% | 92.0% | 95.8% | 85.7% | 93.1% | 91.7% | 91.3% | 87.0% | 74.1% | 76.9% | **88.5%** |
| **MiMo V2.6 Flash** | 92.6% | 95.5% | 96.7% | 100.0% | 89.3% | 88.5% | 90.5% | 100.0% | 84.6% | 48.0% | **88.5%** |
| **Mistral Large 4** | 92.6% | 88.9% | 83.3% | 85.7% | 88.5% | 76.9% | 66.7% | 70.8% | 60.0% | 33.3% | **74.9%** |
| **MiniMax M3.1 Flash** | 86.7% | 80.0% | 75.0% | 80.8% | 75.0% | 65.5% | 75.0% | 81.8% | 54.2% | 68.0% | **74.3%** |
| **Beam** | 86.8% | 85.7% | 88.9% | 78.6% | 64.0% | 62.1% | 57.7% | 76.2% | 83.3% | 44.8% | **73.1%** |
| **Inkling 2 Small** | 80.0% | 91.7% | 83.3% | 74.1% | 64.5% | 73.3% | 68.2% | 58.3% | 75.0% | 34.8% | **71.0%** |
| **Gemma 4** | 86.8% | 93.1% | 75.9% | 59.1% | 66.7% | 81.5% | 57.1% | 50.0% | 52.0% | 56.0% | **70.0%** |
| **Muse Spark Open** | 78.9% | 81.5% | 80.8% | 70.4% | 56.0% | 44.8% | 52.0% | 78.3% | 51.9% | 69.2% | **66.7%** |

</details>

All models: Interceptor 95.5%, chrome-devtools-axi 94.9%, Playwright CLI 94.2%, agent-browser 93.0%, Browser Use 89.7%, Chrome DevTools MCP 89.4%, OpenCLI 88.8%, OpenClaw browser 88.5%, Tencent BrowserSkill 86.1%, mcp-chrome 76.1%.

### Tool leaderboard

| Rank | Tool | Version | Score (all models) | Median time per task | Commands per task | Input tokens per task | Best model with it |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | **Interceptor** | 2.1.32 / 2.1.31 | 95.5% | 23.0 s | 3.6 | 109K | Gemini 4 Neon (100.0%) |
| 2 | chrome-devtools-axi | 0.1.46 | 94.9% | 27.1 s | 4.2 | 98K | Claude Opus 5.5 (100.0%) |
| 3 | Playwright CLI | 0.1.26 | 94.2% | 25.3 s | 4.6 | 103K | Claude Opus 5.5 (100.0%) |
| 4 | agent-browser | 0.45.0 | 93.0% | 25.3 s | 4.5 | 124K | Claude Opus 5.5 (100.0%) |
| 5 | Browser Use | 1.0.12 | 89.7% | 25.3 s | 3.7 | 85K | Gemini 4 Neon (100.0%) |
| 6 | Chrome DevTools MCP | 1.16.0 | 89.4% | 27.9 s | 5.2 | 108K | Claude Opus 5.5 (100.0%) |
| 7 | OpenCLI | 2.1.0 | 88.8% | 32.7 s | 4.8 | 119K | Claude Opus 5.5 (100.0%) |
| 8 | OpenClaw browser | 2026.12.10 | 88.5% | 38.6 s | 5.2 | 138K | Claude Opus 5.5 (100.0%) |
| 9 | Tencent BrowserSkill | 0.7.0 / 0.6.0 | 86.1% | 32.2 s | 4.8 | 167K | GPT 6.3 Astra (100.0%) |
| 10 | mcp-chrome | 1.0.31 | 76.1% | 28.3 s | 5.4 | 139K | GPT 6.3 Astra (100.0%) |
<!-- top:end -->

## How it is measured

- **Tasks.** 19 tasks. Ten run on live public sites (Wikipedia, GitHub, example.com, httpbin): read a heading, a table, an infobox value, follow links, search, open a file in a repo, recover from a 404. Nine run on local lab pages served by the bench: a single-page app with nested panels and scrolling, network capture, request headers, request override, a hidden editor surface, scene notes, a trusted-input gate, and a multi-step flow. Task text and graders: [`browser/config/`](browser/config/).
- **Models.** Each model runs in its maker's agent CLI at high reasoning effort: Claude Code (Anthropic), Codex CLI (OpenAI), Antigravity CLI (Google), and Grok CLI (xAI). Open-weights models run in OpenCode through Ollama cloud: the top tool-calling models on [ollama.com/search?c=cloud](https://ollama.com/search?c=cloud) by popularity. Claude Fable 5.2 is not on the board yet (the account was at its usage limit on Dec 17).
- **Isolation.** Each agent starts in a bare home folder that holds only the tool under test and that tool's own skill. The tool runs in its own fresh browser inside a macOS VM, kept in the background with another app in front (as when a person works in another app; a browser that is the frontmost app drops OS-level input). The agent may use only that tool: web search, curl, python, other browser tools, and reading the bench's own files count as rule breaks.
- **Grading.** Deterministic checks on the final answer for 17 tasks; an LLM judge (GPT 6.1 Terra) for the 2 open-ended ones (P3, P9). A run fails if it breaks a rule, gives no answer, or uses more than 8 tool commands. A run the provider refused before the model saw it (a usage limit, no tokens used) is run again.
- **Cleanup is free.** A command that only closes the agent's own session, tab, or tab group does not count toward the 8-command cap and is left out of the command counts. Cleaning up after yourself is a good habit.
- **Passes.** The first five models (GPT 6.1 Terra, Gemini 4 Neon, Claude Sonnet 5.5, Grok 4.7, DeepSeek 4.1 Flash) and Gemini 4 Helium ran every task twice with every tool. The models added on Dec 17 ran every task once with every tool, plus the second-pass runs that finished before that round was cut to one pass. The Runs column shows how many runs each score is based on.
- **Numbers.** Score counts every run. Time is the median wall-clock seconds per run. Commands and input tokens are means over runs that followed the rules. Each model and tool pair is shown from its newest run, so a tool can show different versions for different models (the Version column lists them). All runs share the same harness, tasks, and VMs. Scores compare well across days; times less so, since host load changes.
- **Who made this.** Hacker Valley Media, which also makes Interceptor (one of the ten tools). The lab tasks were first written to exercise features Interceptor has. Every tool runs the same tasks under the same rules, and every run's answer, grade, and command log is in [`data/`](data/) so anyone can check the grading.

To rebuild the tables and the page from the data: `bun leaderboard.ts`. To add a new round: `bun browser/src/export.ts <round dir> data/browser-<date>.jsonl --date <date> --versions <tool>=<version>`, then `bun leaderboard.ts`.

## Interceptor across all models

<!-- home:start -->
Interceptor 2.1.32 / 2.1.31 with each model, best first. 9 models ran 2.1.32, 20 models ran 2.1.31. The last column is the same model with Interceptor 2.1.31, where it was run.

| Model | Score with Interceptor 2.1.32 / 2.1.31 | Rank among the 10 tools | Median time per task | Commands per task | Cleanup commands per task | Input tokens per task | Score with 2.1.31 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Gemini 4 Neon** | **100.0%** | 2 of 10 | 36.4 s | 2.6 | 0.6 | 107K | 100.0% |
| **GPT 6.3 Astra** | **100.0%** | 1 of 10 | 37.0 s | 2.8 | 0.6 | 107K | - |
| **Gemini 4 Helium** | **100.0%** | 2 of 10 | 24.7 s | 2.9 | 0.6 | 120K | - |
| **GPT 6.1 Terra** | **100.0%** | 1 of 10 | 21.3 s | 3.0 | 0.3 | 99K | 100.0% |
| **Grok 4.7** | **100.0%** | 1 of 10 | 46.1 s | 3.1 | 0.7 | 170K | 100.0% |
| **GPT 6.2 Sol** | **100.0%** | 2 of 10 | 35.6 s | 3.1 | 0.5 | 123K | - |
| **Claude Opus 5.5** | **100.0%** | 5 of 10 | 22.8 s | 3.1 | 0.0 | 66K | - |
| **GLM-5.4** | **100.0%** | 1 of 10 | 20.1 s | 3.4 | 0.4 | 94K | - |
| **MiMo V2.6 Pro** | **100.0%** | 1 of 10 | 19.2 s | 3.4 | 0.4 | 85K | - |
| **Gemini 4 Carbon** | **100.0%** | 2 of 10 | 151.2 s | 3.5 | 0.2 | 333K | - |

<details><summary>Show all 29 models</summary>

| Model | Score with Interceptor 2.1.32 / 2.1.31 | Rank among the 10 tools | Median time per task | Commands per task | Cleanup commands per task | Input tokens per task | Score with 2.1.31 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Claude Haiku 5.5** | **100.0%** | 1 of 10 | 19.7 s | 3.7 | 0.0 | 89K | - |
| **Kimi K3.1 Pro** | **100.0%** | 2 of 10 | 22.5 s | 3.8 | 0.8 | 101K | - |
| **DeepSeek 4.1 Flash** | **100.0%** | 1 of 10 | 8.0 s | 3.8 | 0.7 | 85K | 97.4% |
| **GLM-5.3** | **100.0%** | 1 of 10 | 26.4 s | 3.9 | 0.6 | 105K | - |
| **Ergo** | **100.0%** | 1 of 10 | 28.3 s | 4.0 | 0.7 | 99K | - |
| **Gemini 4 Hydrogen** | **100.0%** | 2 of 10 | 35.9 s | 4.0 | 0.6 | 172K | - |
| **GLM-5.3 Flash** | **96.8%** | 2 of 10 | 20.2 s | 3.7 | 0.5 | 84K | - |
| **Kimi K3** | **96.3%** | 2 of 10 | 20.7 s | 3.5 | 0.5 | 73K | - |
| **GPT 6 Luna** | **96.3%** | 4 of 10 | 45.0 s | 4.6 | 0.4 | 133K | - |
| **Grok 4.7 Build Fast** | **96.2%** | 2 of 10 | 45.5 s | 3.1 | 0.7 | 199K | - |
| **HY4** | **96.2%** | 1 of 10 | 40.0 s | 4.0 | 0.3 | 119K | - |
| **MiMo V2.6 Flash** | **92.6%** | 5 of 10 | 15.6 s | 3.8 | 0.6 | 81K | - |
| **Mistral Large 4** | **92.6%** | 1 of 10 | 23.3 s | 3.9 | 0.0 | 69K | - |
| **Claude Sonnet 5.5** | **92.1%** | 9 of 10 | 15.0 s | 3.2 | 0.1 | 60K | 94.7% |
| **Gemma 4** | **86.8%** | 2 of 10 | 5.5 s | 3.9 | 0.0 | 64K | 66.7% |
| **Beam** | **86.8%** | 2 of 10 | 13.0 s | 4.2 | 0.0 | 71K | 64.5% |
| **MiniMax M3.1 Flash** | **86.7%** | 1 of 10 | 23.4 s | 4.3 | 0.6 | 97K | - |
| **Inkling 2 Small** | **80.0%** | 3 of 10 | 14.2 s | 4.4 | 0.5 | 99K | - |
| **Muse Spark Open** | **78.9%** | 3 of 10 | 14.4 s | 4.6 | 0.0 | 109K | 62.1% |

</details>

All models: **95.5%**, rank 1 of 10, 23.0 s, 3.6 commands, 109K input tokens per task.

Passes per task with Interceptor (out of 2 runs):

| Model | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 | S1 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S9 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Gemini 4 Neon | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| GPT 6.3 Astra | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 |
| Gemini 4 Helium | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| GPT 6.1 Terra | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| Grok 4.7 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| GPT 6.2 Sol | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 2/2 | 2/2 | 2/2 |
| Claude Opus 5.5 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 2/2 | 2/2 |
| GLM-5.4 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 |
| MiMo V2.6 Pro | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 |
| Gemini 4 Carbon | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 |

<details><summary>Show all 29 models</summary>

| Model | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 | S1 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S9 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Claude Haiku 5.5 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 |
| Kimi K3.1 Pro | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 |
| DeepSeek 4.1 Flash | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| GLM-5.3 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 |
| Ergo | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 |
| Gemini 4 Hydrogen | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 |
| GLM-5.3 Flash | 2/2 | 1/1 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 0/1 | 2/2 | 2/2 | 2/2 | 1/1 | 2/2 | 2/2 | 2/2 |
| Kimi K3 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 0/1 |
| GPT 6 Luna | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/2 | 1/1 | 2/2 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 2/2 | 1/1 | 1/1 | 2/2 | 2/2 |
| Grok 4.7 Build Fast | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 1/2 | 1/1 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 |
| HY4 | 2/2 | 1/1 | 1/2 | 2/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 |
| MiMo V2.6 Flash | 1/1 | 1/1 | 0/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/2 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 | 1/1 | 2/2 |
| Mistral Large 4 | 1/1 | 2/2 | 0/1 | 2/2 | 1/1 | 1/1 | 2/2 | 1/1 | 2/2 | 0/1 | 1/1 | 1/1 | 1/1 | 2/2 | 2/2 | 2/2 | 2/2 | 1/1 | 1/1 |
| Claude Sonnet 5.5 | 2/2 | 2/2 | 0/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| Gemma 4 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 1/2 | 2/2 | 2/2 | 0/2 | 2/2 | 2/2 | 1/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| Beam | 2/2 | 2/2 | 0/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 2/2 | 1/2 |
| MiniMax M3.1 Flash | 1/1 | 1/1 | 1/2 | 1/1 | 2/2 | 2/2 | 2/2 | 0/1 | 1/1 | 1/2 | 2/2 | 2/2 | 2/2 | 1/1 | 1/2 | 1/1 | 2/2 | 1/1 | 2/2 |
| Inkling 2 Small | 1/1 | 2/2 | 1/2 | 1/1 | 2/2 | 2/2 | 1/1 | 1/2 | 1/1 | 1/2 | 2/2 | 0/2 | 2/2 | 1/2 | 1/1 | 1/1 | 1/1 | 2/2 | 1/1 |
| Muse Spark Open | 2/2 | 2/2 | 0/2 | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 0/2 | 1/2 | 2/2 | 2/2 | 2/2 | 1/2 | 1/2 | 2/2 | 2/2 |

</details>

Tasks: P1 Static Heading Read, P2 Wikipedia Fact Lookup, P3 GitHub Repo Metadata, P4 Wikipedia Table Read, P5 Link Follow Extract, P6 Repo File Navigate, P7 Multi-Page Comparison, P8 Public Search Then Click, P9 Deep Public Extraction, P10 Error Recovery, S1 Nested SPA Panel Read, S2 Nested Scroll Target, S3 XHR Table Investigation, S4 Header Inspection, S5 Request Override, S6 Hidden Surface Read Write, S7 Scene Notes Read, S8 Trusted Input Gate, S9 Record And Replay.
<!-- home:end -->
