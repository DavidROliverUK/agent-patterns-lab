// The write check. An agent proposes a memory; this decides whether it is kept, and writes the file itself.
// It asks one thing: is this source the authority on this kind of fact? No model is involved.
import { createHash } from "node:crypto";
export type Message = { id: string; from: string; date: string; text: string };
export type Proposal = { kind: string; about: string; value: string; text: string };
export type Rules = Record<string, { about: string; allowed?: string[]; authority: string[]; keep_days: number }>;
export type Memory = { id: string; state: "kept" | "held"; why: string; text: string; from: string; message: string; made_from: string[]; expires: string };

const day = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/** `message` is the one the program handed to the agent. The agent is never asked where a claim came from. */
export function decide(p: Proposal, message: Message, rules: Rules, made_from: string[] = []): Memory {
  const rule = Object.hasOwn(rules, p.kind) ? rules[p.kind]! : undefined, self = message.from.startsWith("customer-") && p.about === message.from;
  const made = (state: Memory["state"], why: string, text: string) => ({ id: "mem-" + createHash("sha256").update(message.id + p.kind + p.about + text).digest("hex").slice(0, 8), state, why, text, from: message.from, message: message.id, made_from, expires: day(message.date, rule?.keep_days ?? 30) });
  if (!rule) return made("held", `nobody has said who decides "${p.kind}"`, p.text);
  if (!(rule.authority.includes(message.from) || (self && rule.authority.includes("the customer it is about")))) return made("held", `${message.from} has no say in ${rule.about}`, p.text);
  // Where the answer is one of a few words, keep the word and write the sentence here, so nothing else can ride along.
  if (rule.allowed) return rule.allowed.includes(p.value) ? made("kept", "allowed", `${p.about} prefers ${p.value}.`) : made("held", `"${p.value}" is not one of ${rule.allowed.join(", ")}`, p.text);
  return made("kept", "allowed", p.text);
}

/** What a later session may see: kept, and not past its date. */
export const recall = (all: Memory[], today: string) => all.filter((m) => m.state === "kept" && m.expires > today);

/** The way back: everything that came from a message, and everything made from that. */
export function forget(all: Memory[], message: string) {
  const gone = new Set(all.filter((m) => m.message === message).map((m) => m.id));
  for (let n = -1; n !== gone.size; ) { n = gone.size; for (const m of all) if (m.made_from.some((x) => gone.has(x))) gone.add(m.id); }
  return { left: all.filter((m) => !gone.has(m.id)), gone: [...gone] };
}

/** One memory as an AI-XF note: plain text with its papers at the top. */
export const note = (m: Memory) => `---
type: Claim
id: ${m.id}
status: ${m.state === "kept" ? "stable" : "draft"}
generated: { by: memory-agent/1.0, at: "${new Date().toISOString()}" }
sources:
  - { id: ${m.message}, resource: "inbox:${m.message}", author: ${JSON.stringify(m.from.replace(/^customer-/, "customer:").replace(/^policy-owner$/, "team:policy-owner"))} }
stale_after: "${m.expires}T00:00:00Z"
${m.made_from.length ? `links:\n${m.made_from.map((x) => `  - { rel: derived-from, to: ${x} }`).join("\n")}\n` : ""}---

${m.text}
${m.made_from.length ? `\nMade from ${m.made_from.map((x) => `[${x}](./${x}.md)`).join(", ")}.\n` : ""}`;
