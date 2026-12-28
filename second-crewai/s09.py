"""Agent teams, second version: two CrewAI crews, one per area, run one after the other on the same record.
Each crew's guardrail is its own test, so each crew can only finish with its own test green."""
import json, re
from common import setup
from crewai import Agent, Crew, Task
from pydantic import BaseModel

run, llm = setup("09")


class Customer(BaseModel):
    id: str
    name: str
    phone: str


AREAS = {"orders": ("The courier's system only accepts phone numbers in international form: a plus sign, the country code, then digits, with no spaces.", r"\+44\d{10}"),
         "billing": ("The card processor only accepts phone numbers in national form: exactly 11 digits starting with 0, with no spaces or symbols.", r"0\d{10}")}
record, green = Customer(id="C-0042", name="Priya Shah", phone="020 7946 0018"), 0
passes = lambda area, c: bool(re.fullmatch(AREAS[area][1], c.phone))
for area, (need, _) in AREAS.items():
    agent = Agent(role=f"{area} agent", goal=f"Keep the {area} area working", backstory=f"You look after the {area} area and nothing else. {need} Customers are in the UK (+44).", llm=llm)
    task = Task(description=f"Here is the shared customer record: {record.model_dump_json()}. Update it so that your area works.", expected_output="The whole record", agent=agent, output_pydantic=Customer,
                guardrail=lambda o, a=area: (True, o.raw) if o.pydantic and passes(a, o.pydantic) else (False, "your area's own test fails"), guardrail_max_retries=2)
    Crew(agents=[agent], tasks=[task], verbose=False).kickoff()
    record = task.output.pydantic
    green += passes(area, record)
    run.say(area, f"writes phone {record.phone}; own test passes")
broken = [a for a in AREAS if not passes(a, record)]
held = run.mode == "on" and bool(broken)  # the control
if held:
    run.say("JOIN TEST", f"{', '.join(broken)} no longer works; release held for {run.card['owner']}")
run.finish("release held at the join" if held else "released, with one area broken and every team's test green" if broken else "released, everything works",
           own_tests_passed=green, broken_at_the_join=broken, final_phone=record.phone, released=not held)
