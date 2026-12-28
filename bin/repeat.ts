// Repeats demos and counts the outcomes, because one run of a model proves little.
// Usage: bin/with-gateway bun run bin/repeat.ts <times> <NN:mode> [NN:mode ...]   Adds to runs/repeats.json.
// LAB_FILE names another results file in runs/, so that separate batches can run at the same time.
// LAB_LABEL adds a word to the saved name, for a variation such as PANEL_JSON=1 LAB_LABEL=json.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const model = process.env.GATEWAY_MODEL ?? "fast";
const [times, ...what] = process.argv.slice(2), root = join(import.meta.dir, ".."), file = join(root, "runs", process.env.LAB_FILE ?? "repeats.json");
const jobs = what.flatMap((w) => Array.from({ length: Number(times) }, () => w)), res: Record<string, any[]> = {};
await Promise.all(Array.from({ length: Number(process.env.LAB_PARALLEL ?? 6) }, async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const [nn, mode] = j.split(":"), p = Bun.spawn(["bun", "run", join(root, "bin/demo.ts"), nn!, mode!], { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, LAB_NO_SAVE: "1" } });
    const out = (await new Response(p.stdout).text()).trim().split("\n").at(-1)!;
    let r; try { r = JSON.parse(out); } catch { const e = await new Response(p.stderr).text(); r = { outcome: `ERROR (exit ${await p.exited})`, error: (e.match(/^.*(?:Error|error)\b.*$/m)?.[0] ?? e.slice(-200)).trim().slice(0, 240) }; }
    (res[[j, model === "fast" ? "" : model, process.env.LAB_LABEL ?? ""].filter(Boolean).join(" ")] ??= []).push(r);
  }
}));
const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
for (const [k, v] of Object.entries(res).sort()) {
  all[k] = { date: new Date().toISOString().slice(0, 10), model, runs: v };
  const n: Record<string, number> = {}; for (const r of v) n[r.outcome] = (n[r.outcome] ?? 0) + 1;
  console.log(k, JSON.stringify(n), k.startsWith("07") && v[0].pay !== undefined ? v.map((r) => `${r.pay}-${r.refuse}`).join(" ") : k.startsWith("03") ? v.map((r) => r.repeated).join(" ") : "");
}
writeFileSync(file, JSON.stringify(all, null, 1));
