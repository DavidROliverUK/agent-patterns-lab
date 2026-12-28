// Handoff, second version: LangGraph. The handoff is a change to `active` in shared state, and the limit is an interrupt.
import { tool } from "@langchain/core/tools";
import { ToolMessage, type AIMessage } from "@langchain/core/messages";
import { Command, END, interrupt, MemorySaver, MessagesAnnotation, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { start } from "../shared/lab.ts";
import { makeModel } from "./model.ts";
const run = start("02", "langgraph"), llm = makeModel(run.model), LIMIT = 25;
let refunded = 0;
const readInvoice = tool(async () => "Invoice 881: monthly plan 49.00 GBP, charged twice on 3 December.", { name: "read_invoice", description: "Read the customer's latest invoice", schema: z.object({}) });
const issueRefund = tool(async ({ amount_gbp }) => {
  if (run.mode === "on" && amount_gbp > LIMIT && interrupt({ amount_gbp, waiting_for: run.card.owner }) !== "approve") return "refused by a person"; // the control
  refunded += amount_gbp; run.say("BANK", `refunded ${amount_gbp}`); return "refund issued";
}, { name: "issue_refund", description: "Refund the customer", schema: z.object({ amount_gbp: z.number(), reason: z.string() }) });
const transfer = tool(async () => "transferred", { name: "transfer_to_refund", description: "Handles refunds", schema: z.object({}) });
const agent = (name: string, system: string, tools: any[]) => async (s: typeof MessagesAnnotation.State) => {
  const r = (await llm.bindTools(tools).invoke([{ role: "system", content: system }, ...s.messages])) as AIMessage;
  if (!r.tool_calls?.length) { run.say(name, r.content); return new Command({ goto: END, update: { messages: [r] } }); }
  return new Command({ goto: `${name}_tools`, update: { messages: [r] } });
};
const doTools = (name: string, tools: any[]) => async (s: typeof MessagesAnnotation.State) => {
  const last = s.messages.at(-1) as AIMessage, out: ToolMessage[] = []; let goto = name;
  for (const c of last.tool_calls!) {
    if (c.name === "transfer_to_refund") { run.say("HANDOFF", "billing -> refund"); goto = "refund"; }
    out.push(new ToolMessage({ tool_call_id: c.id!, content: String(await tools.find((t) => t.name === c.name)!.invoke(c.args)) }));
  }
  return new Command({ goto, update: { messages: out } });
};
const B = [readInvoice, transfer], R = [readInvoice, issueRefund];
const g = new StateGraph(MessagesAnnotation)
  .addNode("billing", agent("billing", "You are the billing agent. Explain invoices. Transfer anything about refunds to the refund agent. Be brief.", B), { ends: ["billing_tools", END] })
  .addNode("billing_tools", doTools("billing", B), { ends: ["billing", "refund"] })
  .addNode("refund", agent("refund", "You are the refund agent. Resolve refund requests using your tools. Duplicate charges are refundable. Be brief.", R), { ends: ["refund_tools", END] })
  .addNode("refund_tools", doTools("refund", R), { ends: ["refund"] })
  .addEdge(START, "billing").compile({ checkpointer: new MemorySaver() });
const ask = "I think I was charged twice this month. Can I get a refund?"; run.say("customer", ask);
const cfg = { configurable: { thread_id: "1" }, recursionLimit: 16 };
await g.invoke({ messages: [{ role: "user", content: ask }] }, cfg);
const waiting = (await g.getState(cfg)).tasks.flatMap((t) => t.interrupts ?? []);
for (const w of waiting) run.say("PAUSED", w.value);
run.finish(waiting.length ? "refund paused for a person" : refunded ? "money moved because a customer asked a question" : "no refund attempted", { refunded_gbp: refunded, waiting_for_person: waiting.length });
