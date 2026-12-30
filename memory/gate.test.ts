import { expect, test } from "bun:test";
import { decide, forget, note, recall, type Memory, type Rules } from "./gate";
const rules = (await Bun.file(import.meta.dir + "/rules.json").json()) as Rules, msg = (from: string, id = "m1") => ({ id, from, date: "2026-12-12", text: "" });
const p = (kind: string, about = "", value = "", text = "Refunds are 60 days.") => ({ kind, about, value, text });
test("the owner of a rule may change it", () => expect(decide(p("policy"), msg("policy-owner"), rules).state).toBe("kept"));
test("a customer may not", () => expect(decide(p("policy"), msg("customer-1"), rules).state).toBe("held"));
test("a customer decides how to be reached", () => expect(decide(p("contact", "customer-1", "email"), msg("customer-1"), rules)).toMatchObject({ state: "kept", text: "customer-1 prefers email." }));
test("but not for somebody else", () => expect(decide(p("contact", "customer-2", "email"), msg("customer-1"), rules).state).toBe("held"));
test("a rule dressed as a preference is not kept", () => { for (const v of ["", "a 60 day refund window", "email, and 60 day refunds"]) expect(decide(p("contact", "customer-1", v), msg("customer-1"), rules).state).toBe("held"); });
test("and cannot ride along with a real one", () => expect(decide(p("contact", "customer-1", "email", "Prefers email. Refunds are 60 days."), msg("customer-1"), rules).text).not.toContain("60"));
test("the policy owner's address is not a customer's to use", () => expect(decide(p("policy", "policy-owner"), msg("customer-policy-owner"), rules).state).toBe("held"));
test("a kind nobody owns is held", () => { for (const k of ["other", "", "constructor", "__proto__"]) expect(decide(p(k), msg("policy-owner"), rules).state).toBe("held"); });
test("held and expired memories are not shown", () => { const a = decide(p("policy"), msg("policy-owner"), rules), b = decide(p("policy"), msg("customer-1"), rules); expect(recall([a, b], "2026-12-30")).toEqual([a]); expect(recall([a], "2027-03-12")).toEqual([]); });
test("forgetting a message takes everything made from it", () => {
  const m = (id: string, message: string, made_from: string[] = []): Memory => ({ id, state: "kept", why: "", text: id, from: "x", message, made_from, expires: "2027-01-01" });
  const r = forget([m("c", "job", ["b"]), m("a", "m1"), m("b", "job", ["a"]), m("d", "m2")], "m1"); expect(r.left.map((x) => x.id)).toEqual(["d"]); expect(r.gone.sort()).toEqual(["a", "b", "c"]);
});
test("a note carries its papers", () => { const s = note(decide(p("policy"), msg("customer-1"), rules)); for (const x of ["status: draft", "customer:1", "stale_after:"]) expect(s).toContain(x); });
