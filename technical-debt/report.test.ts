import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CODE, median, repaired, report, together, type Change } from "./report";

const change = (sha: string, day: number, body = "", files: string[] = []): Change => ({ sha: sha.repeat(40).slice(0, 40), at: day * 86_400, month: "2026-01", body, files });

test("a repair counts when it names the change, within 30 days", () => {
  expect(repaired([change("a", 1), change("b", 5, "Mend it\n\nFixes: aaaaaaa")]).size).toBe(1);
  expect(repaired([change("a", 1), change("b", 5, "This reverts commit aaaaaaaaaaaa.")]).size).toBe(1);
  expect(repaired([change("a", 1), change("b", 40, "Fixes: aaaaaaa")]).size).toBe(0);
  expect(repaired([change("a", 1), change("b", 5, "Fixes a typo")]).size).toBe(0);
});
test("files that change together", () => {
  const cs = [change("a", 1, "", ["x.ts", "y.ts"]), change("b", 2, "", ["x.ts", "y.ts"]), change("c", 3, "", ["x.ts"])];
  expect(together(cs, 2)).toEqual([{ a: "x.ts", b: "y.ts", times: 2, of: 2 }]);
});
test("what counts as code, and the middle one", () => {
  expect(["src/a.py", "a.ts"].every((f) => CODE.test(f))).toBe(true);
  expect(["README.md", "node_modules/a.js", "web/dist/a.js"].some((f) => CODE.test(f))).toBe(false);
  expect([median([3, 1, 2]), median([1, 2]), median([])]).toEqual([2, 1.5, 0]);
});

let dir: string;
const at = (day: string) => Date.parse(`${day}T12:00:00Z`) / 1000;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "debt-"));
  const git = async (day: string, ...args: string[]) => {
    const p = Bun.spawn(["git", "-C", dir, "-c", "user.name=T", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { env: { ...process.env, GIT_COMMITTER_DATE: `${day}T12:00:00Z`, GIT_AUTHOR_DATE: `${day}T12:00:00Z` }, stdout: "ignore", stderr: "pipe" });
    if (await p.exited) throw new Error(await new Response(p.stderr).text());
  };
  const save = async (day: string, file: string, text: string) => { writeFileSync(join(dir, file), text); await git(day, "add", "."); await git(day, "commit", "-q", "-m", "work"); };
  await git("2026-01-01", "init", "-q");
  await save("2026-01-02", "start.md", "hello\n");
  await save("2026-01-05", "a file.py", "one\ntwo\nthree\nfour\n");
  await save("2026-01-10", "a file.py", "one\nTWO\nthree\nfour\n"); // replaced after five days
  await save("2026-02-20", "a file.py", "ONE\nTWO\nthree\nfour\n"); // replaced after six weeks
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("a real history, with a space in a file's name", async () => {
  const out = await report(dir, 2, CODE, at("2026-02-25"));
  expect(out).toContain("| | 2026-01 | 2026-02 so far |");
  expect(out).toContain("| Changes | 2 (few: a hint only) | 1 (few: a hint only) |");
  expect(out).toContain("| Changes mended within 30 days | none named | none named |"); // which isn't the same as none
  expect(out).toContain("| Lines replaced within 3 weeks, per 100 added | 20 | 0 |"); // 1 of 5, then 0 of 1
  expect(out).toContain("- `a file.py`: 3 changes, 4 lines");
});
