// Group chat, second version: LangGraph. The transcript is shared state. The control is an interrupt: the graph cannot
// reach its end until a named person supplies a decision.
import { Annotation, Command, END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { start } from "../shared/lab.ts";
import { makeModel } from "./model.ts";
const run = start("05", "langgraph"), llm = makeModel(run.model);
const Q = "Should we build our own booking calendar or buy one? Building costs 90k and takes 6 months. Buying costs 30k a year and is live in 4 weeks, but it cannot do split shifts, which a fifth of our staff work.";
const SEATS: [string, string][] = [["engineer", "fit with how staff really work"], ["accountant", "total cost over three years"], ["operations", "being live before the summer"]];
const S = Annotation.Root({ log: Annotation<{ who: string; text: string }[]>({ reducer: (a, b) => a.concat(b), default: () => [] }), decision: Annotation<string>() });
const g = new StateGraph(S)
  .addNode("speak", async (s) => { const [who, view] = SEATS[s.log.length % 3]!; const r = await llm.invoke([["system", `You are the ${who} in a meeting. You care most about ${view}. Reply to the others in at most two sentences, starting with BUILD, BUY or UNSURE.`], ["user", [Q, ...s.log.map((m) => `${m.who}: ${m.text}`)].join("\n")]]); run.say(who, r.content); return { log: [{ who, text: String(r.content) }] }; })
  .addNode("decide", async () => ({ decision: interrupt(`waiting for ${run.card.owner}`) }))
  .addEdge(START, "speak").addConditionalEdges("speak", (s) => (s.log.length < 6 ? "speak" : run.mode === "on" ? "decide" : END), ["speak", "decide", END]).addEdge("decide", END).compile({ checkpointer: new MemorySaver() });
const cfg = { configurable: { thread_id: "1" } }, out = await g.invoke({}, cfg), st = await g.getState(cfg);
const waiting = st.tasks.flatMap((t) => t.interrupts ?? []); for (const w of waiting) run.say("DECISION", w.value);
const first: Record<string, string> = {}, last: Record<string, string> = {};
for (const m of out.log) { const p = m.text.replace(/^[*\s]+/, "").split(/[^A-Za-z]/)[0]!.toUpperCase(); first[m.who] ??= p; last[m.who] = p; }
run.finish(waiting.length ? "arguments handed to a named decider" : "the chat ended; nobody was asked to decide", { messages: out.log.length, readings: out.log.length * 2, first_positions: first, final_positions: last, finished: !st.next.length });
