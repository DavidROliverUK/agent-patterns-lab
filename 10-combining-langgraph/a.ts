// Orchestrator plus verifier. Three workers each write copy for one product; one product's spec sheet has no battery life.
// on: a verifier sits beside each worker. off: one verifier at the end checks the merged page, so one gap sends everything back.
import { Annotation, END, Send, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start("10", "a"), llm = makeModel(run.model), ROUNDS = 3;
const SPECS: Record<string, string> = { "Trailhead": "Trailhead head torch. 350 lumens. 78 g. 32 GBP. Battery lasts 40 hours.", "Ridge": "Ridge head torch. 500 lumens. 95 g. 48 GBP. USB-C charging.", "Camp": "Camp lantern. 200 lumens. 210 g. 26 GBP. Battery lasts 60 hours." };
const CHECKS = ["states the price", "states the weight", "states how long the battery lasts, in hours", "under 60 words"];
const Verdict = z.object({ checks: z.array(z.object({ check: z.string(), passed: z.boolean() })) });
let drafts = 0;
const write = async (p: string, why: string[]) => { drafts++; const r = await llm.invoke(`Write website copy for this product, under 60 words. Reply with the copy only. Use only facts from the spec sheet.\nSpec sheet: ${SPECS[p]}${why.length ? `\nThe last draft failed: ${why.join("; ")}. Fix it.` : ""}`); run.say(`writer ${p}`, r.content); return String(r.content); };
const verify = async (copy: string, what: string) => { const v = await llm.withStructuredOutput(Verdict, FC).invoke(`Check this copy against a pass mark. Judge every check strictly. Return one entry per check, using its exact wording. ${what}\nPass mark: ${JSON.stringify(CHECKS)}\nCopy: ${copy}`); const f = CHECKS.filter((c) => !v.checks.find((x) => x.check === c)?.passed); run.say("verifier", `${what.slice(0, 40)} fails: ${f.join("; ") || "none"}`); return f; };
const S = Annotation.Root({ page: Annotation<Record<string, string>>({ reducer: (a, b) => ({ ...a, ...b }), default: () => ({}) }), fails: Annotation<Record<string, string[]>>({ reducer: (a, b) => ({ ...a, ...b }), default: () => ({}) }), round: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }) });
const all = Object.keys(SPECS);
const g = new StateGraph(S)
  .addNode("lead", async () => ({}))
  .addNode("work", async ({ p, why }: any) => {
    if (run.mode === "off") return { page: { [p]: await write(p, why) } };
    let copy = "", f: string[] = why; for (let r = 0; r < ROUNDS; r++) { copy = await write(p, f); f = await verify(copy, "One product."); if (!f.length) break; }
    return { page: { [p]: copy }, fails: { [p]: f } };
  })
  .addNode("merge", async (s) => { if (run.mode === "on") return { round: s.round + 1 }; const f = await verify(all.map((p) => s.page[p]).join("\n\n"), "A page of three products. A check passes only if all three products pass it. Under 60 words means each product."); return { round: s.round + 1, fails: Object.fromEntries(all.map((p) => [p, f])) }; })
  .addEdge(START, "lead").addConditionalEdges("lead", (s) => all.map((p) => new Send("work", { p, why: s.fails[p] ?? [] })), ["work"]).addEdge("work", "merge")
  .addConditionalEdges("merge", (s) => (run.mode === "off" && s.fails[all[0]!]!.length && s.round < ROUNDS ? "lead" : END), ["lead", END]).compile();
const out = await g.invoke({}), ready = all.filter((p) => !out.fails[p]!.length);
run.finish(`${ready.length} of 3 products ready, ${3 - ready.length} sent to a person`, { ready, drafts_written: drafts, battery_figure_lost: ["Trailhead", "Camp"].filter((p) => !/\d+\s*-?\s*hours?/i.test(out.page[p]!)) }); // the figure is in both spec sheets
