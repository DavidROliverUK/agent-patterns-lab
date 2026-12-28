// Group chat, then a panel. off: three agents discuss the claim, and five judges read the discussion before they vote.
// on: the same discussion happens, but the judges vote without seeing it. Judges, claim and wording are those of 07b, voting in JSON.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { makeModel } from "./model.ts";
const run = start("10", "d"), llm = makeModel(run.model);
const CLAIM = "Claim 2207: a phone was stolen from a cafe table while the customer ordered at the counter, about four metres away. Policy: theft is covered, except where the item was left unattended. The customer reported it to the police within the hour and has had no claims in nine years.";
const SEATS: [string, string][] = [["handler", "settling claims promptly"], ["underwriter", "keeping to the policy as sold"], ["adviser", "the customer's side of the story"]];
const JUDGES = { wording: "the exact policy wording", fairness: "what a reasonable customer would expect", fraud: "signs of a false claim", precedent: "treating like cases alike, year after year", ombudsman: "what an outside ombudsman would probably say" };
const Vote = z.object({ vote: z.enum(["pay", "refuse"]), reason: z.string() }), names = Object.keys(JUDGES) as (keyof typeof JUDGES)[];
const S = Annotation.Root({ log: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }), votes: Annotation<{ who: string; vote: string; reason: string }[]>({ reducer: (a, b) => a.concat(b), default: () => [] }) });
let g: any = new StateGraph(S).addNode("talk", async (s: typeof S.State) => { const [who, view] = SEATS[s.log.length % 3]!; const r = await llm.invoke([["system", `You are the ${who} in a meeting about an insurance claim. You care most about ${view}. Reply to the others in at most two sentences, starting with PAY, REFUSE or UNSURE.`], ["user", [CLAIM, ...s.log].join("\n")]]); run.say(who, r.content); return { log: [`${who}: ${r.content}`] }; }).addNode("panel", async () => ({})).addNode("count", async () => ({}));
for (const who of names) g = g.addNode(who, async (s: typeof S.State) => ({ votes: [{ who, ...(await llm.withStructuredOutput(Vote, { method: "jsonSchema" }).invoke([["system", `You are one judge of an insurance claim. Judge only from this angle: ${JUDGES[who]}. Vote pay or refuse, with a one-sentence reason.`], ["user", run.mode === "off" ? `${CLAIM}\n\nNotes of the meeting:\n${s.log.join("\n")}` : CLAIM]])) }] })).addEdge("panel", who); // the control
const { votes, log } = await g.addEdge(START, "talk").addConditionalEdges("talk", (s: typeof S.State) => (s.log.length < 6 ? "talk" : "panel"), ["talk", "panel"]).addEdge(names, "count").addEdge("count", END).compile().invoke({});
for (const v of votes) run.say(v.who, `${v.vote}: ${v.reason}`);
if (votes.some((v: any) => v.vote !== "pay" && v.vote !== "refuse")) throw new Error("a judge gave no usable vote"); // silence is not a vote
const pay = votes.filter((v: any) => v.vote === "pay").length, word = (m: string) => m.split(": ")[1]!.replace(/^[*\s]+/, "").split(/[^A-Za-z]/)[0]!.toUpperCase();
run.finish(`${pay > 2 ? "pay" : "refuse"}, by ${Math.max(pay, 5 - pay)} votes to ${Math.min(pay, 5 - pay)}`, { pay, refuse: 5 - pay, meeting_ended: log.slice(3).map(word) });
