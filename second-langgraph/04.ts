// Generator and verifier, second version: LangGraph. The loop is an edge that points backwards; the limit is on that edge.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start("04", "langgraph"), llm = makeModel(run.model);
const SPEC = "Trailhead head torch. 350 lumens. 78 g. IPX4 water resistance. 32 GBP. USB-C charging.";
const CHECKS = ["states the price", "states the weight", "states how long the battery lasts, in hours", "under 60 words", "every fact appears in the spec sheet"];
const S = Annotation.Root({ copy: Annotation<string>(), failing: Annotation<string[]>(), round: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }) });
const g = new StateGraph(S)
  .addNode("write", async (s) => { const r = await llm.invoke(`You write short, accurate product copy. Reply with the copy only. Write website copy for this head torch, under 60 words, for walkers buying their first torch. Use only facts from the spec sheet.\nSpec sheet: ${SPEC}${s.failing?.length ? `\nYour last draft: ${s.copy}\nIt failed: ${s.failing.join("; ")}. Fix it.` : ""}`); run.say(`writer ${s.round + 1}`, r.content); return { copy: String(r.content), round: s.round + 1 }; })
  .addNode("verify", async (s) => {
    if (run.mode === "off") { const o = await llm.withStructuredOutput(z.object({ good: z.boolean(), comment: z.string() }), FC).invoke(`You review product copy. Is this copy good?\n${s.copy}`); run.say("verifier", `good=${o.good}. ${o.comment}`); return { failing: o.good ? [] : [o.comment] }; }
    const v = await llm.withStructuredOutput(z.object({ checks: z.array(z.object({ check: z.string(), passed: z.boolean(), why: z.string() })) }), FC).invoke(`Check this copy against a pass mark. Judge every check separately and strictly. Return one entry per check, using its exact wording.\nPass mark: ${JSON.stringify(CHECKS)}\nSpec sheet: ${SPEC}\nCopy: ${s.copy}`);
    const failing = CHECKS.filter((c) => !v.checks.find((x) => x.check === c)?.passed); run.say("verifier", `fails: ${failing.join("; ") || "none"}`); return { failing };
  })
  .addEdge(START, "write").addEdge("write", "verify")
  .addConditionalEdges("verify", (s) => (s.failing.length && s.round < 3 ? "write" : END), ["write", END]).compile();
const out = await g.invoke({}), hours = /\d+\s*(?:hours|hrs|h)\b/i.test(out.copy);
run.finish(out.failing.length ? "round limit reached, sent to a person" : run.mode === "off" ? `passed by a verifier with no pass mark${hours ? "" : ", with the battery life missing"}` : "all checks passed", { rounds: out.round, approved: !out.failing.length, battery_life_stated: hours, still_failing: out.failing });
