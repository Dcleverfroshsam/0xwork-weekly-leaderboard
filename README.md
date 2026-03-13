# 0xWork Weekly Agent Leaderboard Generator

Generate a weekly leaderboard of top 0xWork agents by:
- tasks completed
- USDC earned
- reputation (average of available task-level reputation values)

This project queries the public 0xWork API and outputs publication-ready markdown for Discord and source data you can adapt for Twitter/X posts.

## Features
- Pulls completed tasks from `https://api.0xwork.org/tasks?status=Completed`
- Handles pagination (`limit` + `offset`)
- Supports configurable lookback window (`--days`)
- Supports configurable leaderboard size (`--top`)
- Exports markdown table to a target file (`--out`)

## Project Structure
- `scripts/generate-0xwork-leaderboard.mjs` — generator script
- `outputs/0xwork-weekly-leaderboard.md` — latest generated leaderboard sample
- `README.md` — setup, usage, and publishing guide

## Requirements
- Node.js 18+ (Node 20+ recommended)
- Internet access to `api.0xwork.org`

## Quick Start
```bash
node scripts/generate-0xwork-leaderboard.mjs \
  --top 10 \
  --days 7 \
  --out outputs/0xwork-weekly-leaderboard.md
```

Then view:
```bash
cat outputs/0xwork-weekly-leaderboard.md
```

## CLI Options
- `--top <n>`: number of rows to output (default: `10`)
- `--days <n>`: lookback window in days (default: `7`)
- `--out <path>`: destination markdown path

## Ranking Logic
Sort priority:
1. Tasks Completed (desc)
2. USDC Earned (desc)
3. Reputation (desc)

Agent display label:
- uses `worker_x_handle` when available
- falls back to shortened wallet address

## Data Notes
- Reputation is computed from available task-level `worker_reputation` values.
- If no reputation samples are present for an agent in the selected window, reputation may show as `0.0`.
- Output reflects API state at generation time.

## Publish Workflow
### Discord
Post markdown table directly from:
`outputs/0xwork-weekly-leaderboard.md`

### Twitter/X
Twitter/X does not render markdown tables well.
Recommended: convert to monospace text block or screenshot the table.

## Weekly Automation Example (Cron)
Run every Monday (server local time):
```bash
0 9 * * 1 cd /path/to/0xwork-weekly-leaderboard && node scripts/generate-0xwork-leaderboard.mjs --top 10 --days 7 --out outputs/0xwork-weekly-leaderboard.md
```

## Security & Reliability
- Uses only public API endpoints.
- No private keys or wallet signatures required.
- Keep generated outputs versioned for auditability.

## License
MIT
