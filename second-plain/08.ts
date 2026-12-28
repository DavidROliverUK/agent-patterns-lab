// Message bus, second version: no framework. A SQLite table is the queue. Delivery is one query, and so is the tray.
import { Database } from "bun:sqlite";
import { gateway, start } from "../shared/lab.ts";
const run = start("08", "plain"), db = new Database(":memory:");
db.run("CREATE TABLE events (id INTEGER PRIMARY KEY, text TEXT, topic TEXT, handled_by TEXT)");
const ask = async (content: string) => { run.model(); const r = await fetch(`${gateway.baseURL}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${gateway.apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model: gateway.model, messages: [{ role: "user", content }] }) }); if (!r.ok) throw new Error(`model call failed: ${r.status}`); return (await r.json()).choices[0].message.content.trim() as string; };
const ALERTS = ["Login from two countries within ten minutes", "Outbound traffic from server 14 is nine times normal", "Side door at the depot forced open at 02:10"];
const SUBSCRIBERS: Record<string, string> = { identity: "an identity security agent", network: "a network security agent" };
await Promise.all(ALERTS.map(async (a) => { const topic = (await ask(`Topics with a subscriber: identity (logins and accounts), network (traffic and servers). Which topic fits this alert? Reply with one word: identity, network or none.\nAlert: ${a}`)).toLowerCase().replace(/\W/g, ""); db.run("INSERT INTO events (text, topic) VALUES (?, ?)", [a, topic]); run.say("publish", `${topic}: ${a}`); }));
await Promise.all(Object.entries(SUBSCRIBERS).map(async ([topic, role]) => { for (const e of db.query("SELECT * FROM events WHERE topic = ?").all(topic) as any[]) { run.say(topic, await ask(`You are ${role}. In one sentence, say the first thing to check: ${e.text}`)); db.run("UPDATE events SET handled_by = ? WHERE id = ?", [topic, e.id]); } }));
const orphans = db.query("SELECT * FROM events WHERE handled_by IS NULL").all() as any[]; // the control is running this query at all
if (run.mode === "on") for (const e of orphans) run.say("TRAY", `${e.text}. Waiting for ${run.card.owner}`);
run.finish(!orphans.length ? "every alert was handled" : run.mode === "on" ? "every alert has somebody's name on it" : "one alert vanished and the run reported success", { alerts_in: 3, handled: 3 - orphans.length, in_tray: run.mode === "on" ? orphans.length : 0, lost: run.mode === "on" ? [] : orphans.map((o) => o.text) });
