"""Orchestrator, second version: CrewAI's hierarchical process. CrewAI supplies the manager and its delegation tools.
With the control off, the manager gets a vague goal and three identical analysts. With it on, each source belongs to one
analyst and nobody else holds the tool to read it."""
from common import setup
from crewai import Agent, Crew, Process, Task
from crewai.tools import tool

run, llm = setup("03")
SOURCES = {"sales": "Q3 sales 4.1m GBP, up 6% on Q2. Online 61% of orders.", "costs": "Q3 costs 3.3m GBP, up 11% on Q2. Freight is most of the rise.",
           "trends": "Search interest in repair kits doubled since June. Tent interest flat."}
reads: list[str] = []


def reader(name):
    @tool(f"read_{name}")
    def read() -> str:
        """Read one quarterly source."""
        reads.append(name)
        run.say("read", name)
        return SOURCES[name]
    return read


tools = {n: reader(n) for n in SOURCES}
mine = (lambda i, n: [tools[n]]) if run.mode == "on" else (lambda i, n: list(tools.values()))  # the control
people = [Agent(role=f"{n} analyst" if run.mode == "on" else f"analyst {i + 1}", goal="Report on the quarter" if run.mode == "off" else f"Report on {n} only",
                backstory="You read sources before you report.", tools=mine(i, n), llm=llm) for i, n in enumerate(SOURCES)]
goal = ("Look into how the third quarter went and write a three-sentence summary. Ask all three analysts." if run.mode == "off" else
        "Write a three-sentence summary of the third quarter. Ask each analyst once, for their own area only.")
out = Crew(agents=people, tasks=[Task(description=goal, expected_output="Three sentences")], process=Process.hierarchical, manager_llm=llm, verbose=False).kickoff()
run.say("manager", out.raw)
again = len(reads) - len(set(reads))
run.finish("repeated work" if again else "no repeated work", source_reads=len(reads), repeated=again, sources_covered=len(set(reads)))
