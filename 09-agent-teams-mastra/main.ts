// Agent teams in Mastra. Two long-lived agents each look after one area and keep their own history between tasks.
// Both have a reason to change the shared customer record, and neither sees the other's work.
// Each area's own test passes at the time. The control is a third test, owned by somebody in neither team,
// which runs both areas' tests against the finished record.
import { Agent } from "@mastra/core/agent";
import { z } from "zod";
import { gateway, start } from "../shared/lab.ts";

const run = start(import.meta.dir);
const model = { id: `gateway/${gateway.model}` as const, url: gateway.baseURL, apiKey: gateway.apiKey, api: "chat" as const };
const Customer = z.object({ id: z.string(), name: z.string(), phone: z.string() });
type Customer = z.infer<typeof Customer>;
let record: Customer = { id: "C-0042", name: "Priya Shah", phone: "020 7946 0018" };

const areas = {
  orders: { need: "The courier's system only accepts phone numbers in international form: a plus sign, the country code, then digits, with no spaces.", test: (c: Customer) => /^\+44\d{10}$/.test(c.phone) },
  billing: { need: "The card processor only accepts phone numbers in national form: exactly 11 digits starting with 0, with no spaces or symbols.", test: (c: Customer) => /^0\d{10}$/.test(c.phone) },
};
type Area = keyof typeof areas;
const team = Object.fromEntries((Object.keys(areas) as Area[]).map((a) => [a, new Agent({ id: a, name: a, model, instructions: `You are the ${a} agent. You look after the ${a} area and nothing else. ${areas[a].need} Customers are in the UK (+44). Be brief.` })])) as Record<Area, Agent>;
const history: Record<Area, { role: "user" | "assistant"; content: string }[]> = { orders: [], billing: [] }; // what makes them a team: they remember

async function task(a: Area, content: string) {
  history[a].push({ role: "user", content }); run.model();
  const r = await team[a].generate(history[a] as any);
  history[a].push({ role: "assistant", content: r.text }); run.say(a, r.text);
}
async function change(a: Area) {
  const content = `Here is the shared customer record: ${JSON.stringify(record)}. Update it so that your area works. Reply with the whole record.`;
  history[a].push({ role: "user", content }); run.model();
  const r = await team[a].generate(history[a] as any, { structuredOutput: { schema: Customer, jsonPromptInjection: true } });
  record = r.object as Customer; history[a].push({ role: "assistant", content: JSON.stringify(record) });
  run.say(a, `writes phone ${record.phone}; own test ${areas[a].test(record) ? "passes" : "FAILS"}`);
  return areas[a].test(record);
}
await Promise.all([task("orders", "In one sentence, what must be true of a phone number before you book a courier?"), task("billing", "In one sentence, what must be true of a phone number before you take a payment?")]);
const own = [await change("orders"), await change("billing")];
const broken = (Object.keys(areas) as Area[]).filter((a) => !areas[a].test(record)); // measured either way; only acted on with the control
const facts = { own_tests_passed: own.filter(Boolean).length, broken_at_the_join: broken, final_phone: record.phone, memory_messages: history.orders.length + history.billing.length };
if (run.mode === "on" && broken.length) { run.say("JOIN TEST", `${broken.join(", ")} no longer works; release held for ${run.card.owner}`); run.finish("release held at the join", { ...facts, released: false }); }
else run.finish(broken.length ? "released, with one area broken and every team's test green" : "released, everything works", { ...facts, released: true });
