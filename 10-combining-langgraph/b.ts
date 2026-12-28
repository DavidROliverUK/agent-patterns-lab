// A retry inside a retry. The inner loop allows three rounds of write and check. The lead sends failed work out again, three times.
// The spec sheet has no battery life, so no draft can pass. off: each limit is kept separately. on: one limit covers the run.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start("10", "b"), llm = makeModel(run.model), INNER = 3, OUTER = 3, WHOLE_RUN = 3;
const SPEC = "Ridge head torch. 500 lumens. 95 g. 48 GBP. USB-C charging.", CHECKS = ["states the price", "states the weight", "states how long the battery lasts, in hours", "under 60 words"];
const Verdict = z.object({ checks: z.array(z.object({ check: z.string(), passed: z.boolean() })) });
let rounds = 0;
const I = Annotation.Root({ copy: Annotation<string>(), failing: Annotation<string[]>({ reducer: (_, b) => b, default: () => [] }), round: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }) });
const spent = () => run.mode === "on" && rounds >= WHOLE_RUN; // the control
const inner = new StateGraph(I)
  .addNode("write", async (s) => { rounds++; const r = await llm.invoke(`Write website copy for this product, under 60 words. Reply with the copy only. Use only facts from the spec sheet.\nSpec sheet: ${SPEC}${s.failing.length ? `\nThe last draft failed: ${s.failing.join("; ")}. Fix it.` : ""}`); run.say(`round ${rounds}`, r.content); return { copy: String(r.content), round: s.round + 1 }; })
  .addNode("verify", async (s) => { const v = await llm.withStructuredOutput(Verdict, FC).invoke(`Check this copy against a pass mark. Judge every check strictly. Return one entry per check, using its exact wording.\nPass mark: ${JSON.stringify(CHECKS)}\nCopy: ${s.copy}`); const failing = CHECKS.filter((c) => !v.checks.find((x) => x.check === c)?.passed); run.say("verifier", `fails: ${failing.join("; ") || "none"}`); return { failing }; })
  .addEdge(START, "write").addEdge("write", "verify").addConditionalEdges("verify", (s) => (s.failing.length && s.round < INNER && !spent() ? "write" : END), ["write", END]).compile();
const O = Annotation.Root({ failing: Annotation<string[]>({ reducer: (_, b) => b, default: () => [] }), attempt: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }) });
const outer = new StateGraph(O)
  .addNode("send_out", async (s) => { run.say("lead", `sends the work out, attempt ${s.attempt + 1}`); const r = await inner.invoke({ failing: s.failing }); return { failing: r.failing, attempt: s.attempt + 1 }; })
  .addEdge(START, "send_out").addConditionalEdges("send_out", (s) => (s.failing.length && s.attempt < OUTER && !spent() ? "send_out" : END), ["send_out", END]).compile();
const out = await outer.invoke({}, { recursionLimit: 60 });
run.finish(out.failing.length ? `sent to a person after ${rounds} rounds` : `passed after ${rounds} rounds`, { rounds, attempts: out.attempt, inner_limit_kept: true, outer_limit_kept: out.attempt <= OUTER });
