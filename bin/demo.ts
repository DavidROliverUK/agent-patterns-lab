// Usage: bin/with-gateway bun run demo <01..09>[b] | <10a..10d> [on|off]     "b" is the second version, e.g. 01b; 10a to 10d are the combinations; 11 is human approval; 12 is a change of model
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const [which = "", mode = "on"] = process.argv.slice(2), root = join(import.meta.dir, ".."), nn = which.slice(0, 2);
const dirs = readdirSync(root), files = nn === "10"
  ? [join(root, "10-combining-langgraph", `${which.slice(2)}.ts`)]
  : which.endsWith("b")
  ? dirs.filter((d) => d.startsWith("second-")).flatMap((d) => [join(root, d, `${nn}.ts`), join(root, d, `s${nn}.py`)])
  : dirs.filter((d) => nn && d.startsWith(`${nn}-`)).flatMap((d) => [join(root, d, "main.ts"), join(root, d, "main.py")]);
const file = files.find(existsSync);
if (!file) { console.error("usage: bun run demo <01..09>[b] [on|off]"); process.exit(2); }
const dir = join(file, "..");
const cmd = file.endsWith(".ts") ? ["bun", "run", file, mode] : ["uv", "run", "--frozen", "--project", dir, "python", file, mode];
process.exit(await Bun.spawn(cmd, { cwd: dir, stdio: ["inherit", "inherit", "inherit"] }).exited);
