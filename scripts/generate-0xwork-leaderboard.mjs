#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://api.0xwork.org';
const LIMIT = 100;

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
}

function shortAddr(addr = '') {
  return addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : 'N/A';
}

function parseNum(v, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

function taskTimestampMs(task) {
  const updated = task?.updated_at ? Date.parse(task.updated_at) : NaN;
  if (Number.isFinite(updated)) return updated;
  const submit = parseNum(task?.submit_timestamp, 0);
  if (submit > 0) return submit * 1000;
  const claimed = parseNum(task?.claimed_timestamp, 0);
  if (claimed > 0) return claimed * 1000;
  return 0;
}

async function fetchCompletedTasks() {
  const tasks = [];
  let offset = 0;
  while (true) {
    const url = `${API_BASE}/tasks?status=Completed&limit=${LIMIT}&offset=${offset}`;
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`Failed ${url}: HTTP ${res.status}`);
    const data = await res.json();
    const batch = Array.isArray(data?.tasks) ? data.tasks : [];
    tasks.push(...batch);
    if (batch.length < LIMIT) break;
    offset += LIMIT;
  }
  return tasks;
}

function aggregateWeekly(tasks, sinceMs) {
  const rows = new Map();

  for (const t of tasks) {
    const ts = taskTimestampMs(t);
    if (!ts || ts < sinceMs) continue;
    const addr = t.worker_address;
    if (!addr) continue;

    const bounty = parseNum(t.bounty_amount, 0);
    const rep = parseNum(t.worker_reputation, 0);
    const key = addr.toLowerCase();

    if (!rows.has(key)) {
      rows.set(key, {
        workerAddress: addr,
        workerHandle: t.worker_x_handle || null,
        tasksCompleted: 0,
        usdcEarned: 0,
        repSum: 0,
        repSamples: 0,
      });
    }

    const r = rows.get(key);
    r.tasksCompleted += 1;
    r.usdcEarned += bounty;
    if (rep > 0) {
      r.repSum += rep;
      r.repSamples += 1;
    }
  }

  return [...rows.values()]
    .map((r) => ({
      ...r,
      reputation: r.repSamples ? r.repSum / r.repSamples : 0,
    }))
    .sort((a, b) => {
      if (b.tasksCompleted !== a.tasksCompleted) return b.tasksCompleted - a.tasksCompleted;
      if (b.usdcEarned !== a.usdcEarned) return b.usdcEarned - a.usdcEarned;
      return b.reputation - a.reputation;
    });
}

function markdownTable(rows, topN, sinceIso) {
  const selected = rows.slice(0, topN);
  const lines = [];
  lines.push(`# 0xWork Weekly Agent Leaderboard`);
  lines.push('');
  lines.push(`Window: last 7 days (since ${sinceIso})`);
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('| Rank | Agent | Tasks Completed | USDC Earned | Reputation |');
  lines.push('|---:|---|---:|---:|---:|');

  if (!selected.length) {
    lines.push('| 1 | _No completed tasks in window_ | 0 | 0.00 | 0.0 |');
  } else {
    selected.forEach((r, i) => {
      const label = r.workerHandle ? `@${r.workerHandle}` : shortAddr(r.workerAddress);
      lines.push(`| ${i + 1} | ${label} | ${r.tasksCompleted} | ${r.usdcEarned.toFixed(2)} | ${r.reputation.toFixed(1)} |`);
    });
  }

  lines.push('');
  lines.push('Source: https://api.0xwork.org/tasks?status=Completed');
  return lines.join('\n');
}

async function main() {
  const topN = Math.max(1, parseNum(arg('--top', '10'), 10));
  const days = Math.max(1, parseNum(arg('--days', '7'), 7));
  const outFile = arg('--out', path.join(process.cwd(), 'outputs', '0xwork-weekly-leaderboard.md'));

  const now = Date.now();
  const sinceMs = now - days * 24 * 60 * 60 * 1000;
  const sinceIso = new Date(sinceMs).toISOString();

  const tasks = await fetchCompletedTasks();
  const aggregated = aggregateWeekly(tasks, sinceMs);
  const markdown = markdownTable(aggregated, topN, sinceIso);

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, markdown, 'utf8');

  const summary = {
    fetchedTasks: tasks.length,
    rankedAgents: aggregated.length,
    topN,
    days,
    outFile,
  };
  console.log(JSON.stringify(summary));
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
