// The run card and the trace, shared by the TypeScript demos. shared/lab.py is the same thing in Python.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { readdirSync } from "node:fs";

const LINES = ["owner", "pass_mark", "stops_at", "may_do", "trace"] as const;
export type Card = Record<(typeof LINES)[number], string>;
export const gateway = { baseURL: process.env.GATEWAY_BASE_URL!, apiKey: process.env.GATEWAY_API_KEY!, model: process.env.GATEWAY_MODEL ?? "fast" };

/** Some gateways now and then answer 200 with an empty body. Treat that as a failed call, so the client asks again. */
export const checkedFetch = (async (url: any, init: any) => {
  const r = await fetch(url, init);
  if (r.ok && (await r.clone().text()).trim() === "null") throw new Error("empty reply from the gateway");
  return r;
}) as unknown as typeof fetch;

/** `second` is set by second versions, e.g. start("01", "langgraph"): same run card, separate results file. */
export function start(where: string, second = "") {
  const root = join(import.meta.dir, "..");
  const dir = second ? join(root, readdirSync(root).find((d) => d.startsWith(`${where}-`))!) : where;
  const card = JSON.parse(readFileSync(join(dir, "run-card.json"), "utf8")) as Card;
  const blank = LINES.filter((k) => !card[k]?.trim());
  if (blank.length) { console.error(`REFUSED: run card has no ${blank.join(", ")}`); process.exit(3); }
  const mode = process.argv[2] === "off" ? "off" : "on"; // "off" removes the pattern's control
  const id = `${card.trace}-${Date.now().toString(36)}`, events: { who: string; text: string }[] = [];
  let modelCalls = 0;
  console.log(`run ${id} | control ${mode} | owner: ${card.owner}`);
  const say = (who: string, text: unknown) => {
    const t = String(typeof text === "string" ? text : JSON.stringify(text)).replace(/\s+/g, " ").trim();
    events.push({ who, text: t }); console.log(`[${id}] ${who.padEnd(12)} ${t.length > 220 ? t.slice(0, 220) + "…" : t}`);
  };
  return {
    card, mode, id, say, model: () => { modelCalls++; },
    /** The last line of every demo. `facts` are measured by code, never by a model. */
    finish(outcome: string, facts: Record<string, unknown>) {
      say("OUTCOME", outcome);
      if (!process.env.LAB_NO_SAVE) {
      const out = join(import.meta.dir, "..", "runs"); mkdirSync(out, { recursive: true });
      writeFileSync(join(out, `${basename(dir).slice(0, 2)}${second && `-${second}`}-${mode}.json`), JSON.stringify({ demo: basename(dir), second, run_id: id, mode, model: gateway.model, card, model_calls: modelCalls, outcome, facts, events }, null, 1));
      }
      console.log(JSON.stringify({ outcome, model_calls: modelCalls, ...facts }));
    },
  };
}
