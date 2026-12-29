// Is a codebase getting cheaper or dearer to change? A month-by-month report from any git history, in Markdown.
//
//   bun technical-debt/report.ts ../my-project                    the last three months
//   bun technical-debt/report.ts ../my-project 6                  the last six
//   bun technical-debt/report.ts ../my-project 6 '^src/.*\.py$'   only the files that match
//
// It only reads: nothing is changed, sent or saved. Compare a month with the ones before it, never with another codebase.

const DAY = 86_400;
const EARLY = 21 * DAY; // replaced sooner than this after it was written: it didn't stay done
const FIX_WINDOW = 30 * DAY;
const SWEEP = 60; // a change this wide is a rename or a reformat, and says little about the design
export const CODE = /^(?!(.*\/)?(node_modules|vendor|dist|build|generated)\/).*\.(ts|tsx|js|jsx|mjs|py|go|rs|java|kt|cs|rb|php|swift|c|h|cc|cpp|scala|sql|cob|cbl)$/i;

export interface Change { sha: string; at: number; month: string; body: string; files: string[] }

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2 : 0;
};
const share = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "–");
const NAMED = /^(?:Fixes:\s*|This reverts commit )([0-9a-f]{7,40})\b/gim;

/** Changes that a later one repairs ("Fixes: <commit>") or takes back (git revert), within 30 days. */
export function repaired(changes: Change[]): Set<string> {
  const out = new Set<string>();
  for (const c of changes) for (const m of c.body.matchAll(NAMED)) {
    const was = changes.find((x) => x.sha.startsWith(m[1]!.toLowerCase()));
    if (was && c.at >= was.at && c.at - was.at <= FIX_WINDOW) out.add(was.sha);
  }
  return out;
}

/** Files that change together: how often, of the times the less busy one changed. */
export function together(changes: Change[], atLeast: number): { a: string; b: string; times: number; of: number }[] {
  const each = new Map<string, number>(), both = new Map<string, number>();
  for (const { files } of changes) {
    if (files.length > SWEEP) continue;
    files.forEach((a, i) => {
      each.set(a, (each.get(a) ?? 0) + 1);
      for (const b of files.slice(i + 1)) both.set(`${a}\n${b}`, (both.get(`${a}\n${b}`) ?? 0) + 1);
    });
  }
  return [...both]
    .map(([k, times]) => { const [a, b] = k.split("\n") as [string, string]; return { a, b, times, of: Math.min(each.get(a)!, each.get(b)!) }; })
    .filter((p) => p.times >= atLeast)
    .sort((p, q) => q.times / q.of - p.times / p.of || q.times - p.times);
}

/** `now` is in seconds. */
export async function report(repo: string, months: number, code = CODE, now = Date.now() / 1000): Promise<string> {
  const git = async (...args: string[]): Promise<string> => {
    // A repository's own settings may name programs for git to run. None of them are used here.
    const p = Bun.spawn(["git", "-C", repo, "-c", "core.quotePath=false", "-c", "core.fsmonitor=false", ...args], { stderr: "pipe" });
    const [out, err, failed] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
    if (failed) throw new Error(`git ${args[0]}: ${err.trim()}`);
    return out;
  };
  const today = new Date(now * 1000);
  const wanted = Array.from({ length: months }, (_, i) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (months - 1 - i), 1)).toISOString().slice(0, 7));
  const log = await git("log", "--no-merges", "--reverse", `--since=${wanted[0]}-01T00:00:00Z`, "--format=%x01%H%x02%ct%x02%B%x02", "--name-only", "HEAD");
  const all: Change[] = log.split("\x01").slice(1).map((entry) => {
    const [sha, at, body, names] = entry.split("\x02") as [string, string, string, string];
    return { sha, at: Number(at), month: new Date(Number(at) * 1000).toISOString().slice(0, 7), body, files: names.split("\n").filter((f) => code.test(f)).sort() };
  });
  const changes = all.filter((c) => c.files.length && wanted.includes(c.month));

  /** Lines a change added, and how many it replaced or removed while they were still new. */
  const rewritten = async (c: Change): Promise<{ added: number; early: number }> => {
    const diff = await git("show", "-U0", "-M", "--no-ext-diff", "--no-textconv", "--no-color", "--src-prefix=a/", "--dst-prefix=b/", "--format=", c.sha);
    const old = new Map<string, string[]>();
    let added = 0, file: string | null = null, counts = false, header = false;
    for (const line of diff.split("\n")) {
      if (line.startsWith("diff --git ")) [file, counts, header] = [null, false, true];
      if (header && /^(---|\+\+\+) [ab]\//.test(line)) {
        const name = line.slice(6).replace(/\t$/, ""); // git puts a tab after a name with a space in it
        if (line.startsWith("---")) file = name;
        counts ||= code.test(name);
      }
      const m = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      if (!m) continue;
      header = false;
      if (!counts) continue;
      added += Number(m[3] ?? 1);
      const n = Number(m[2] ?? 1);
      if (file && n) old.set(file, [...(old.get(file) ?? []), "-L", `${m[1]},+${n}`]);
    }
    let early = 0;
    for (const [f, ranges] of old) {
      const blame = await git("blame", "--no-textconv", "--line-porcelain", ...ranges, `${c.sha}^`, "--", f);
      for (const m of blame.matchAll(/^committer-time (\d+)$/gm)) if (c.at - Number(m[1]) < EARLY) early++;
    }
    return { added, early };
  };

  const roots = (await git("rev-list", "--max-parents=0", "HEAD")).trim().split("\n");
  const lines = new Map<string, { added: number; early: number }>();
  const queue = changes.filter((c) => c.files.length <= SWEEP && !roots.includes(c.sha));
  await Promise.all(Array.from({ length: 6 }, async () => { for (let c = queue.shift(); c; c = queue.shift()) lines.set(c.sha, await rewritten(c)); }));
  const fixed = repaired(all);

  const cols = wanted.map((month) => {
    const mine = changes.filter((c) => c.month === month);
    const sums = mine.map((c) => lines.get(c.sha)).filter((x) => x !== undefined);
    const added = sums.reduce((n, x) => n + x.added, 0);
    const [y, m] = month.split("-").map(Number);
    const mended = mine.filter((c) => fixed.has(c.sha)).length;
    const settled = now > Date.UTC(y!, m!, 1) / 1000 + FIX_WINDOW;
    return {
      "Changes": `${mine.length}${mine.length < 30 ? " (few: a hint only)" : ""}`,
      "Changes mended within 30 days": mended ? `${share(mended, mine.length)}${settled ? "" : " so far"}` : "none named",
      "Lines replaced within 3 weeks, per 100 added": added ? `${Math.round((100 * sums.reduce((n, x) => n + x.early, 0)) / added)}` : "–",
      "Code files per change, median": mine.length ? `${median(mine.map((c) => c.files.length))}` : "–",
      "Changes touching 10 files or more": share(mine.filter((c) => c.files.length >= 10).length, mine.length),
    } as Record<string, string>;
  });

  const here = new Set((await git("ls-tree", "-r", "--name-only", "HEAD")).split("\n"));
  const busy = new Map<string, number>();
  for (const c of changes) if (c.files.length <= SWEEP) for (const f of c.files) if (here.has(f)) busy.set(f, (busy.get(f) ?? 0) + 1);
  const often = [...busy].sort((a, b) => b[1] - a[1]).slice(0, 100); // enough to find the top five without reading everything
  const sized: { f: string; n: number; size: number }[] = [];
  for (const [f, n] of often) sized.push({ f, n, size: (await git("show", "--no-textconv", `HEAD:${f}`)).split("\n").length - 1 });
  const hot = sized.sort((a, b) => b.n * b.size - a.n * a.size).slice(0, 5);
  const pairs = together(changes, 10).filter((p) => here.has(p.a) && here.has(p.b)).slice(0, 5);
  return [
    `# What this code costs to look after, ${wanted[0]} to ${wanted.at(-1)}`, "",
    `| | ${wanted.map((m) => (m === today.toISOString().slice(0, 7) ? `${m} so far` : m)).join(" | ")} |`, `|---|${wanted.map(() => "---").join("|")}|`,
    ...Object.keys(cols[0]!).map((k) => `| ${k} | ${cols.map((c) => c[k]).join(" | ")} |`), "",
    "**Never finished** (large, and always being worked on)", "", ...(hot.length ? hot.map((h) => `- \`${h.f}\`: ${h.n} changes, ${h.size} lines`) : ["- No code changed"]), "",
    "**Always change together** (is the wall in the right place?)", "", ...(pairs.length ? pairs.map((p) => `- \`${p.a}\` and \`${p.b}\`: ${p.times} of ${p.of}`) : ["- Nothing, ten times or more"]), "",
  ].join("\n");
}

if (import.meta.main) {
  const [repo, months = "3", only] = process.argv.slice(2);
  if (!repo || !/^\d+$/.test(months)) { console.error("bun technical-debt/report.ts <repository> [months] [pattern for the files that count]"); process.exit(2); }
  console.log(await report(repo, Math.min(Math.max(Number(months), 1), 24), only ? new RegExp(only) : CODE));
}
