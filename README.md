# ACC Benchmark: Agentic Computer Control

How well do AI models control a computer through the tools built for agents? The ACC Benchmark runs the same tasks across models and tools, grades every run the same way, and publishes every run.

Browser control is the first benchmark here. Each model drives each browser tool from its own agent CLI, in a fresh browser in a macOS VM, and every answer is graded.

- **Leaderboard page:** https://hacker-valley-media.github.io/acc-benchmark/
- **Raw data:** [`data/`](data/) (one JSON line per run: answer, grade, reason, time, tokens, command log)
- **Run it yourself:** [`browser/README.md`](browser/README.md)

## Browser control leaderboard

<!-- top:start -->
**1,900 runs:** 5 models × 10 browser tools × 19 tasks × 2 passes. Run dates: Interceptor on Dec 17, 2026; the other 9 tools on Dec 13, 2026. Score = share of runs that passed.

- **Browser control score:** Gemini 4 Neon (99.5%) and GPT 6.1 Terra (96.1%) pass the most tasks across all ten browser tools.
- **Time per task:** DeepSeek 4.1 Flash (10.7 s) and Claude Sonnet 5.5 (11.8 s) finish tasks fastest (median).
- **Commands per task:** Claude Sonnet 5.5 uses the fewest tool commands per task (3.6), followed by Gemini 4 Neon (4.2).
- **Input tokens:** Claude Sonnet 5.5 reads the least context per task (63K input tokens), followed by DeepSeek 4.1 Flash (90K).
- **Best browser tool:** Interceptor (98.4%) and Playwright CLI (97.9%) score highest when every model's runs are counted.

### Model leaderboard

| Rank | Model | Agent | ACC Browser score | Median time per task | Commands per task | Input tokens per task |
|---:|---|---|---:|---:|---:|---:|
| 1 | **Gemini 4 Neon** | Antigravity CLI, high | **99.5%** | 41.6 s | 4.2 | 137K |
| 2 | **GPT 6.1 Terra** | Codex CLI, high effort | **96.1%** | 18.5 s | 4.3 | 119K |
| 3 | **Claude Sonnet 5.5** | Claude Code, high effort | **94.5%** | 11.8 s | 3.6 | 63K |
| 4 | **Grok 4.7** | Grok CLI, high effort | **93.9%** | 42.6 s | 4.3 | 185K |
| 5 | **DeepSeek 4.1 Flash** | OpenCode (Ollama cloud) | **89.2%** | 10.7 s | 4.7 | 90K |

### Score by model and tool

Each cell is one model driving one tool (38 runs). Bold marks the best model for each tool.

| Model | Interceptor | Playwright CLI | agent-browser | chrome-devtools-axi | Chrome DevTools MCP | OpenClaw browser | Browser Use | OpenCLI | Tencent BrowserSkill | mcp-chrome | All tools |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Gemini 4 Neon** | **100.0%** | 100.0% | 100.0% | 100.0% | **100.0%** | **100.0%** | **100.0%** | 100.0% | **100.0%** | **94.7%** | **99.5%** |
| **GPT 6.1 Terra** | 100.0% | **100.0%** | **100.0%** | **100.0%** | 100.0% | 97.4% | 94.7% | **100.0%** | 97.4% | 71.1% | **96.1%** |
| **Claude Sonnet 5.5** | 94.7% | 97.4% | 97.4% | 97.4% | 94.7% | 97.4% | 94.7% | 94.7% | 97.4% | 78.9% | **94.5%** |
| **Grok 4.7** | 100.0% | 100.0% | 94.7% | 92.1% | 97.4% | 92.1% | 89.5% | 92.1% | 86.8% | 94.7% | **93.9%** |
| **DeepSeek 4.1 Flash** | 97.4% | 92.1% | 94.7% | 97.4% | 86.8% | 89.5% | 94.7% | 84.2% | 86.8% | 68.4% | **89.2%** |
| **All models** | **98.4%** | **97.9%** | **97.4%** | **97.4%** | **95.8%** | **95.3%** | **94.7%** | **94.2%** | **93.7%** | **81.6%** | **94.6%** |

### Tool leaderboard

| Rank | Tool | Version | Run date | Score (all models) | Median time per task | Commands per task | Input tokens per task | Best model with it |
|---:|---|---|---|---:|---:|---:|---:|---|
| 1 | **Interceptor** | 2.1.31 | Dec 17, 2026 | 98.4% | 18.8 s | 3.1 | 104K | Gemini 4 Neon (100.0%) |
| 2 | Playwright CLI | 0.1.26 | Dec 13, 2026 | 97.9% | 17.2 s | 4.1 | 104K | GPT 6.1 Terra (100.0%) |
| 3 | agent-browser | 0.45.0 | Dec 13, 2026 | 97.4% | 15.8 s | 3.8 | 116K | GPT 6.1 Terra (100.0%) |
| 4 | chrome-devtools-axi | 0.1.46 | Dec 13, 2026 | 97.4% | 17.7 s | 4.0 | 105K | GPT 6.1 Terra (100.0%) |
| 5 | Chrome DevTools MCP | 1.16.0 | Dec 13, 2026 | 95.8% | 17.3 s | 4.8 | 105K | Gemini 4 Neon (100.0%) |
| 6 | OpenClaw browser | 2026.12.10 | Dec 13, 2026 | 95.3% | 34.0 s | 5.0 | 141K | Gemini 4 Neon (100.0%) |
| 7 | Browser Use | 1.0.12 | Dec 13, 2026 | 94.7% | 18.0 s | 3.2 | 82K | Gemini 4 Neon (100.0%) |
| 8 | OpenCLI | 2.1.0 | Dec 13, 2026 | 94.2% | 21.9 s | 4.5 | 121K | GPT 6.1 Terra (100.0%) |
| 9 | Tencent BrowserSkill | 0.6.0 | Dec 13, 2026 | 93.7% | 21.4 s | 4.5 | 169K | Gemini 4 Neon (100.0%) |
| 10 | mcp-chrome | 1.0.31 | Dec 13, 2026 | 81.6% | 22.5 s | 5.1 | 149K | Gemini 4 Neon (94.7%) |
<!-- top:end -->

## How it is measured

- **Tasks.** 19 tasks. Ten run on live public sites (Wikipedia, GitHub, example.com, httpbin): read a heading, a table, an infobox value, follow links, search, open a file in a repo, recover from a 404. Nine run on local lab pages served by the bench: a single-page app with nested panels and scrolling, network capture, request headers, request override, a hidden editor surface, scene notes, a trusted-input gate, and a multi-step flow. Task text and graders: [`browser/config/`](browser/config/).
- **Isolation.** Each agent starts in a bare home folder that holds only the tool under test and that tool's own skill. The tool runs in its own fresh browser inside a macOS VM, kept in the background with another app in front (as when a person works in another app; a browser that is the frontmost app drops OS-level input). The agent may use only that tool: web search, curl, python, other browser tools, and reading the bench's own files count as rule breaks.
- **Grading.** Deterministic checks on the final answer for 17 tasks; an LLM judge (GPT 6.1 Terra) for the 2 open-ended ones (P3, P9). A run fails if it breaks a rule, gives no answer, or uses more than 8 tool commands.
- **Cleanup is free.** A command that only closes the agent's own session, tab, or tab group does not count toward the 8-command cap and is left out of the command counts. Cleaning up after yourself is a good habit.
- **Numbers.** Score counts every run. Time is the median wall-clock seconds per run. Commands and input tokens are means over runs that followed the rules. Each tool is shown from its most recent run; tools run on different days share the same harness, tasks, and VMs. Scores compare well across days; times less so, since host load changes.
- **Who made this.** Hacker Valley Media, which also makes Interceptor (one of the ten tools). The lab tasks were first written to exercise features Interceptor has. Every tool runs the same tasks under the same rules, and every run's answer, grade, and command log is in [`data/`](data/) so anyone can check the grading.

To rebuild the tables and the page from the data: `bun leaderboard.ts`. To add a new round: `bun browser/src/export.ts <round dir> data/browser-<date>.jsonl --date <date> --versions <tool>=<version>`, then `bun leaderboard.ts`.

## Interceptor across all models

<!-- home:start -->
Interceptor 2.1.31, run Dec 17, 2026. The last column is Interceptor 2.1.22, run Dec 13, 2026.

| Model | Score with Interceptor 2.1.31 | Rank among the 10 tools | Median time per task | Commands per task | Cleanup commands per task | Input tokens per task | Score with 2.1.22 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Gemini 4 Neon** | **100.0%** | 2 of 10 | 37.8 s | 2.6 | 0.7 | 107K | 100.0% |
| **GPT 6.1 Terra** | **100.0%** | 1 of 10 | 18.8 s | 2.9 | 0.3 | 94K | 100.0% |
| **Claude Sonnet 5.5** | **94.7%** | 7 of 10 | 12.8 s | 3.1 | 0.0 | 55K | 92.1% |
| **Grok 4.7** | **100.0%** | 1 of 10 | 45.1 s | 3.0 | 0.6 | 180K | 94.7% |
| **DeepSeek 4.1 Flash** | **97.4%** | 1 of 10 | 8.5 s | 3.9 | 0.5 | 84K | 89.5% |
| **All models** | **98.4%** | 1 of 10 | 18.8 s | 3.1 | 0.4 | 104K | 95.3% |

Passes per task (out of 2 runs per model):

| Task | Gemini 4 Neon | GPT 6.1 Terra | Claude Sonnet 5.5 | Grok 4.7 | DeepSeek 4.1 Flash |
|---|---:|---:|---:|---:|---:|
| P1 Static Heading Read | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P2 Wikipedia Fact Lookup | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P3 GitHub Repo Metadata | 2/2 | 2/2 | 0/2 | 2/2 | 2/2 |
| P4 Wikipedia Table Read | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P5 Link Follow Extract | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P6 Repo File Navigate | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P7 Multi-Page Comparison | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P8 Public Search Then Click | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| P9 Deep Public Extraction | 2/2 | 2/2 | 2/2 | 2/2 | 1/2 |
| P10 Error Recovery | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S1 Nested SPA Panel Read | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S2 Nested Scroll Target | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S3 XHR Table Investigation | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S4 Header Inspection | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S5 Request Override | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S6 Hidden Surface Read Write | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S7 Scene Notes Read | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S8 Trusted Input Gate | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| S9 Record And Replay | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
<!-- home:end -->
