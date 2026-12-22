# ACC Benchmark: agent notes

Public repo. Everything committed here is published.

- `data/browser-<date>.jsonl` is the source of every leaderboard number. Never hand-edit a score; regrade from transcripts with `bun browser/src/matrix.ts regrade` and re-export with `bun browser/src/export.ts` (it scrubs private values). The leaderboard shows each tool from its newest date.
- Effort-level rounds go in `data/effort-<date>.jsonl`, never `data/browser-*.jsonl`: they cover one tool, so in the rankings they would push a model up or down unfairly.
- Before a round: guests unlocked (screen saver off, `caffeinate -dimsu`), lab server healthy on 3241, one Interceptor build in every guest. A locked guest or a frontmost browser fails trusted input (S8) for reasons that are not the tool.
- P9's answer key (`expectedByYear` in `browser/config/tasks-public.json`) changes every October when Wikipedia adds the new physics laureates. Before a round, compare it with the laureate column on the live page, not the citation column, and update `asOf`. Regrade an older round with the key from that round's date.
- `bun leaderboard.ts` rewrites `docs/index.html` and the blocks between the `<!-- top -->` and `<!-- home -->` markers in `README.md`. Edit the generator, not the generated text.
- Keep the Interceptor section last on the page and in the README.
- Before committing, scan the diff and the commit message for local paths (`/Users/`, `/Volumes/`), host names, IP addresses, emails, session ids, and keys. `browser/config/hosts.json` and `browser/runs/` are gitignored and must stay that way.
- Third-party tool skills are not committed; `browser/vendor/*/PROVENANCE.txt` says how to fetch each one. Fetch them before a round: a missing skill is a setup failure.
- New models go in `MODELS` in `browser/src/matrix.ts` (how to run it) and in `leaderboard.ts` (name, maker, agent, color). Ollama cloud models also need an entry in the OpenCode config's `provider.ollama.models` under the work folder.
- Checks: `bun test browser/src` and `./node_modules/.bin/tsc -p .`.
