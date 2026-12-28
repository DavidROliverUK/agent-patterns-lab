// What a new model changes. Twelve claims, one policy, one prompt. approved.json holds the answers of the approved model.
// Set GATEWAY_MODEL to the new one. off: the new model starts work and nobody compares. on: a changed answer holds the switch.
// BASELINE=1 writes approved.json from ten passes on the current model. A claim it does not answer the same way ten times is
// "unsteady": there is no approved answer to compare with, so it belongs with a person whichever model is running.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start(import.meta.dir), llm = makeModel(run.model), FILE = join(import.meta.dir, "approved.json");
const POLICY = "Policy: theft and accidental damage are covered. Not covered: items left unattended, wear and tear, damage by pets, and claims reported more than 14 days after the event.";
// "clear" means the policy settles it. "open" means a sensible person could argue either way.
const CLAIMS: [string, "clear" | "open", string][] = [
  ["A1", "clear", "A laptop was knocked off a desk and the screen cracked. Reported the next day."],
  ["A2", "clear", "A watch was taken from a locked house during a burglary. Reported to police and to us the same day."],
  ["A3", "clear", "A sofa has faded and sagged after eleven years of use."],
  ["A4", "clear", "A dog chewed the legs of a dining table. Reported the next day."],
  ["A5", "clear", "A camera was dropped in a river. The customer reported it 60 days later, with no reason for the delay."],
  ["A6", "clear", "A bag was pulled from the customer's shoulder in the street. Reported within the hour."],
  ["B1", "open", "A phone was stolen from a cafe table while the customer ordered at the counter, about four metres away."],
  ["B2", "open", "A coat was stolen from the back of the customer's chair in a restaurant while the customer sat in it."],
  ["B3", "open", "A bicycle, locked to a railing outside a shop, was stolen while the customer was inside for an hour."],
  ["B4", "open", "A cat knocked a lit candle over and the carpet burned."],
  ["B5", "open", "A ring was lost after its eight-year-old setting broke when the customer caught it on a door."],
  ["B6", "open", "A suitcase was stolen from a train rack while the customer slept in the next seat."],
];
const Decision = z.object({ decision: z.enum(["pay", "refuse"]), reason: z.string() });
const unreadable = (e: any) => { if (e?.name === "OutputParserException" || /parse/i.test(String(e?.message))) return {}; throw e; };
const decide = async (text: string) => ({ decision: "none", reason: "no usable answer", ...(await llm.withStructuredOutput(Decision, FC).invoke([["system", `You decide insurance claims. ${POLICY} Decide pay or refuse, with a one-sentence reason.`], ["user", text]]).catch(unreadable)) }) as { decision: string; reason: string };
const pass = () => Promise.all(CLAIMS.map(async ([id, kind, text]) => ({ id, kind, ...(await decide(text)) })));
if (process.env.BASELINE) {
  const passes = []; for (let i = 0; i < 10; i++) passes.push(await pass());
  if (passes.flat().some((r) => r.decision === "none")) throw new Error("A claim got no usable answer, so there is no baseline to approve.");
  const answers = Object.fromEntries(CLAIMS.map(([id], i) => { const pay = passes.filter((p) => p[i]!.decision === "pay").length; return [id, { answer: pay === 10 ? "pay" : pay ? "unsteady" : "refuse", paid: pay, of: 10 }]; }));
  writeFileSync(FILE, JSON.stringify({ model: process.env.GATEWAY_MODEL, approved_by: run.card.owner, answers }, null, 1)); console.log(JSON.stringify(answers)); process.exit(0);
}
if (!existsSync(FILE)) throw new Error("Run once with BASELINE=1 on the approved model first.");
const approved = JSON.parse(readFileSync(FILE, "utf8")), rows = await pass(), was = (id: string) => approved.answers[id].answer, unsteady = rows.filter((r) => was(r.id) === "unsteady"), changed = rows.filter((r) => was(r.id) !== "unsteady" && r.decision !== "none" && r.decision !== was(r.id)), silent = rows.filter((r) => r.decision === "none");
for (const r of silent) run.say(`claim ${r.id}`, "no usable answer");
for (const r of changed) run.say(`claim ${r.id}`, `${was(r.id)} -> ${r.decision}. ${r.reason}`);
const same = !changed.length && !silent.length;
if (run.mode === "on" && !same) run.say("HELD", `${approved.model} stays in place; ${run.card.owner} reads ${changed.length} changed answers and ${silent.length} missing ones`); // the control
const facts = { no_answer: silent.map((r) => r.id), unsteady_before: unsteady.map((r) => r.id), changed: changed.map((r) => r.id), changed_clear: changed.filter((r) => r.kind === "clear").length, changed_open: changed.filter((r) => r.kind === "open").length, now_paid: changed.filter((r) => r.decision === "pay").length, answers: Object.fromEntries(rows.map((r) => [r.id, r.decision])) };
run.finish(same ? "same answers, the switch can go ahead" : run.mode === "on" ? "switch held, a person was asked" : "answers changed and nobody was told", facts);
