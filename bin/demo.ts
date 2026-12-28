// Usage: bin/with-gateway bun run demo <01..09> [on|off]
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const [nn, mode = "on"] = process.argv.slice(2), root = join(import.meta.dir, "..");
const d = readdirSync(root).find((x) => nn && x.startsWith(`${nn}-`));
if (!d) { console.error("usage: bun run demo <01..09> [on|off]"); process.exit(2); }
const dir = join(root, d);
const cmd = existsSync(join(dir, "main.ts")) ? ["bun", "run", join(dir, "main.ts"), mode] : ["uv", "run", "--frozen", "--project", dir, "python", join(dir, "main.py"), mode];
process.exit(await Bun.spawn(cmd, { cwd: dir, stdio: ["inherit", "inherit", "inherit"] }).exited);
