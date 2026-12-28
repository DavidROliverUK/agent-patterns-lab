// Orchestrator and workers in LangGraph. A lead plans, Send starts one worker per part in parallel, the lead merges.
// Workers cannot see each other, so a vague brief makes them repeat work. The control is the lead's plan:
// each brief names one source, and code refuses a plan that covers a source twice or misses one.
import { ChatOpenAI } from "@langchain/openai";
import { Annotation, END, Send, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { gateway, start } from "../shared/lab.ts";

const run = start(import.meta.dir);
const SOURCES: Record<string, string> = {
  sales: "Q3 sales 4.1m GBP, up 6% on Q2. Online 61% of orders.",
  costs: "Q3 costs 3.3m GBP, up 11% on Q2. Freight is most of the rise.",
  trends: "Search interest in repair kits doubled since June. Tent interest flat.",
};
const names = Object.keys(SOURCES) as [string, ...string[]];
const llm = new ChatOpenAI({ model: gateway.model, apiKey: gateway.apiKey, configuration: { baseURL: gateway.baseURL }, useResponsesApi: false, callbacks: [{ handleChatModelStart: () => run.model() }] });

const Brief = z.object({ worker: z.string(), brief: z.string(), sources: z.array(z.enum(names)) });
const State = Annotation.Root({
  briefs: Annotation<z.infer<typeof Brief>[]>(),
  findings: Annotation<{ worker: string; read: string[]; text: string }[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  report: Annotation<string>(),
});
type Work = { brief: z.infer<typeof Brief> };

async function lead() {
  if (run.mode === "off") { // three helpers, one vague instruction
    const brief = "Look into how the third quarter went and report back.";
    return { briefs: ["A", "B", "C"].map((worker) => ({ worker, brief, sources: [] })) };
  }
  const { briefs } = await llm.withStructuredOutput(z.object({ briefs: z.array(Brief) }), { method: "functionCalling" })
    .invoke(`Plan a third-quarter business summary for exactly 3 workers who cannot see each other. Available sources: ${names.join(", ")}. Give each worker a different single source and a one-sentence brief.`);
  const used = briefs.flatMap((b) => b.sources); // the control: code checks the plan before anyone starts
  if (used.length !== names.length || new Set(used).size !== names.length) throw new Error(`plan refused: sources ${used.join(", ")}`);
  run.say("GATE", "plan accepted: every source covered once");
  return { briefs };
}
async function worker({ brief }: Work) {
  const pick = brief.sources.length ? brief.sources : (await llm.withStructuredOutput(z.object({ sources: z.array(z.enum(names)) }), { method: "functionCalling" }).invoke(`Your brief: ${brief.brief} Which of these sources do you need to read? ${names.join(", ")}`)).sources;
  const read = [...new Set(pick)];
  run.say(`worker ${brief.worker}`, `reads ${read.join(", ")}`);
  const r = await llm.invoke(`Brief: ${brief.brief}\nSources:\n${read.map((s) => `${s}: ${SOURCES[s]}`).join("\n")}\nReport in two sentences.`);
  return { findings: [{ worker: brief.worker, read, text: String(r.content) }] };
}
async function merge(s: typeof State.State) {
  const r = await llm.invoke(`Merge these findings into a three-sentence summary, naming the source of each figure:\n${s.findings.map((f) => `${f.read.join("+")}: ${f.text}`).join("\n")}`);
  return { report: String(r.content) };
}
const graph = new StateGraph(State).addNode("lead", lead).addNode("worker", worker).addNode("merge", merge)
  .addEdge(START, "lead").addConditionalEdges("lead", (s) => s.briefs.map((brief) => new Send("worker", { brief })), ["worker"])
  .addEdge("worker", "merge").addEdge("merge", END).compile();

const out = await graph.invoke({});
run.say("lead", out.report);
const reads = out.findings.flatMap((f: { read: string[] }) => f.read), wasted = reads.length - new Set(reads).size;
run.finish(wasted ? `${wasted} of ${reads.length} source reads repeated another worker's` : "no repeated work", { source_reads: reads.length, repeated: wasted, sources_covered: new Set(reads).size });
