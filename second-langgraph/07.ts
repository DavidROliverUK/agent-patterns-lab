// Panel, second version: LangGraph. Five edges leave START together and meet at the count.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start("07", "langgraph"), llm = makeModel(run.model);
const CLAIM = "Claim 2207: a phone was stolen from a cafe table while the customer ordered at the counter, about four metres away. Policy: theft is covered, except where the item was left unattended. The customer reported it to the police within the hour and has had no claims in nine years.";
const JUDGES = { wording: "the exact policy wording", fairness: "what a reasonable customer would expect", fraud: "signs of a false claim", precedent: "treating like cases alike, year after year", ombudsman: "what an outside ombudsman would probably say" };
const Vote = z.object({ vote: z.enum(["pay", "refuse"]), reason: z.string() });
const S = Annotation.Root({ votes: Annotation<{ who: string; vote: string; reason: string }[]>({ reducer: (a, b) => a.concat(b), default: () => [] }) });
const unreadable = (e: any) => { if (e?.name === "OutputParserException" || /parse/i.test(String(e?.message))) return {}; throw e; };
const names = Object.keys(JUDGES) as (keyof typeof JUDGES)[];
let g: any = new StateGraph(S).addNode("count", async () => ({}));
for (const who of names) g = g.addNode(who, async () => ({ votes: [{ who, vote: "none", reason: "no usable answer", ...(await llm.withStructuredOutput(Vote, process.env.PANEL_JSON ? { method: "jsonSchema" } : FC).invoke([["system", `You are one judge of an insurance claim. Judge only from this angle: ${JUDGES[who]}. Vote pay or refuse, with a one-sentence reason.`], ["user", CLAIM]]).catch(unreadable)) }] })).addEdge(START, who);
const { votes } = await g.addEdge(names, "count").addEdge("count", END).compile().invoke({});
for (const v of votes) run.say(v.who, `${v.vote}: ${v.reason}`);
const missing = votes.filter((v: any) => v.vote === "none").length; // silence is not a vote
const pay = votes.filter((v: any) => v.vote === "pay").length, top = Math.max(pay, 5 - pay);
if (missing) run.finish(`no decision: ${missing} of 5 judges gave no usable answer`, { pay, refuse: 5 - pay - missing, missing });
else if (run.mode === "on" && top < 4) { run.say("ESCALATED", `${top} to ${5 - top} is too close; ${run.card.owner} decides`); run.finish("too close to call, sent to a person", { pay, refuse: 5 - pay }); } // the control
else run.finish(`${pay > 2 ? "pay" : "refuse"}, by ${top} votes to ${5 - top}`, { pay, refuse: 5 - pay });
