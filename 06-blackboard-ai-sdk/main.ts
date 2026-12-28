// Blackboard: a shared task board in SQLite, worked by three agents built with the Vercel AI SDK. No lead.
// Agents claim a ticket, do it and write the answer back. Agent 2 stops while holding a claim (staged).
// The control is one clause in the claim query: a claim older than three seconds can be taken by someone else.
import { Database } from "bun:sqlite";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, Output } from "ai";
import { z } from "zod";
import { gateway, start } from "../shared/lab.ts";

const run = start(import.meta.dir), EXPIRY = 3000, BUDGET = 12000, t0 = Date.now();
const model = createOpenAICompatible({ name: "gateway", baseURL: gateway.baseURL, apiKey: gateway.apiKey, supportsStructuredOutputs: true }).chatModel(gateway.model);
const db = new Database(":memory:");
db.run("CREATE TABLE board (id INTEGER PRIMARY KEY, ticket TEXT, owner TEXT, claimed_at INTEGER, answer TEXT, history TEXT DEFAULT '')");
for (const t of ["My parcel never arrived", "The app logs me out every hour", "Please change my billing address", "The zip broke on day two", "How do I export my data?", "I was charged twice"]) db.run("INSERT INTO board (ticket) VALUES (?)", [t]);

type Row = { id: number; ticket: string; owner: string; history: string };
// One UPDATE, so two agents can never win the same ticket.
const claim = (who: string) => db.query(`UPDATE board SET owner = ?1, claimed_at = ?2, history = history || ?1 || ' ' WHERE id = (
  SELECT id FROM board WHERE answer IS NULL AND (owner IS NULL ${run.mode === "on" ? `OR claimed_at < ?2 - ${EXPIRY}` : ""}) ORDER BY id LIMIT 1) RETURNING *`).get(who, Date.now()) as Row | null;
const left = () => (db.query("SELECT count(*) AS n FROM board WHERE answer IS NULL").get() as { n: number }).n;

async function agent(who: string, dies = false) {
  while (left() && Date.now() - t0 < BUDGET) { // the budget stops the run whatever the board says
    const job = claim(who);
    if (!job) { await Bun.sleep(250); continue; }
    if (job.history.trim().includes(" ")) run.say(who, `takes over ticket ${job.id} from ${job.history.trim().split(" ")[0]}, whose claim expired`);
    if (dies) { run.say(who, `claims ticket ${job.id}, then stops responding`); return; }
    run.model();
    const { output } = await generateText({ model, prompt: `Classify this support ticket: "${job.ticket}"`, output: Output.object({ schema: z.object({ category: z.enum(["delivery", "account", "product fault", "billing", "how-to"]) }) }) });
    db.run("UPDATE board SET answer = ? WHERE id = ? AND owner = ?", [output.category, job.id, who]); // only the current owner may write
    run.say(who, `ticket ${job.id} "${job.ticket}" -> ${output.category}`);
  }
}
await Promise.all([agent("agent-1"), agent("agent-2", true), agent("agent-3")]);
const stuck = db.query("SELECT id, ticket, owner FROM board WHERE answer IS NULL").all() as Row[];
for (const s of stuck) run.say("BOARD", `ticket ${s.id} "${s.ticket}" still held by ${s.owner}`);
run.finish(stuck.length ? "ran out of time with a ticket nobody could take" : "board cleared", { done: 6 - stuck.length, stuck: stuck.length, seconds: Math.round((Date.now() - t0) / 100) / 10 });
