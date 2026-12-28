// Shared work, second version: LangGraph. There is no claim to get stuck: the graph hands out tickets and waits for all of them.
// So a stalled agent holds up the whole run instead of one ticket. The control is a time limit on each worker.
import { Annotation, END, Send, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { FC, makeModel } from "./model.ts";
const run = start("06", "langgraph"), llm = makeModel(run.model), EXPIRY = 3000, BUDGET = 12000, t0 = Date.now();
const TICKETS = ["My parcel never arrived", "The app logs me out every hour", "Please change my billing address", "The zip broke on day two", "How do I export my data?", "I was charged twice"];
const Category = z.object({ category: z.enum(["delivery", "account", "product fault", "billing", "how-to"]) });
const S = Annotation.Root({ board: Annotation<Record<number, string>>({ reducer: (a, b) => ({ ...a, ...b }), default: () => ({}) }), tries: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }) });
const finished: number[] = [];
const todo = (s: { board: Record<number, string> }) => TICKETS.map((_, i) => i).filter((i) => !s.board[i]);
const g = new StateGraph(S)
  .addNode("hand_out", async (s) => ({ tries: s.tries + 1 }))
  .addNode("work", async ({ i, tries }: any) => {
    const job = async () => {
      if (i === 1 && tries === 1) { run.say("worker", `takes ticket ${i + 1}, then stops responding`); await new Promise(() => setTimeout(() => {}, BUDGET * 2)); }
      const { category } = await llm.withStructuredOutput(Category, FC).invoke(`Classify this support ticket: "${TICKETS[i]}"`);
      finished.push(i); run.say("worker", `ticket ${i + 1} -> ${category}`); return { board: { [i]: category } };
    };
    if (run.mode === "off") return job();
    return Promise.race([job(), Bun.sleep(EXPIRY).then(() => { if (!finished.includes(i)) run.say("LIMIT", `ticket ${i + 1} took too long and goes back on the board`); return { board: {} }; })]); // the control
  })
  .addEdge(START, "hand_out").addConditionalEdges("hand_out", (s) => todo(s).map((i) => new Send("work", { i, tries: s.tries })), ["work"])
  .addConditionalEdges("work", (s) => (todo(s).length && s.tries < 3 ? "hand_out" : END), ["hand_out", END]).compile();
const out: any = await Promise.race([g.invoke({}), Bun.sleep(BUDGET).then(() => null)]);
const recorded = out ? 6 - todo(out).length : 0;
run.finish(out ? "board cleared" : "the whole run waited on one agent", { work_finished: finished.length, answers_returned: recorded, seconds: Math.round((Date.now() - t0) / 100) / 10 });
process.exit(0);
