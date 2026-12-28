"""Panel in Google ADK. Five judges read one insurance claim at the same time and cannot hear each other.

ADK's older ParallelAgent is deprecated in favour of Workflow, so this uses a Workflow with a JoinNode.
A count needs a rule, and somebody has to have written it. With the control on, four of five must agree or
the claim goes to a person. With it off, a bare majority decides.
"""
import asyncio, logging, os, sys, warnings
from pathlib import Path
from typing import Literal

os.environ.update(LITELLM_LOCAL_MODEL_COST_MAP="True", LITELLM_TELEMETRY="False", GOOGLE_GENAI_USE_VERTEXAI="FALSE")
warnings.filterwarnings("ignore")
logging.disable(logging.WARNING)
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shared"))
from lab import Run, gateway
from google.adk.agents import LlmAgent
from google.adk.models.lite_llm import LiteLlm
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.workflow import START, JoinNode, Workflow
from google.genai import types
from pydantic import BaseModel

run = Run(__file__)
CLAIM = ("Claim 2207: a phone was stolen from a cafe table while the customer ordered at the counter, about four metres away. "
         "Policy: theft is covered, except where the item was left unattended. The customer reported it to the police within the hour and has had no claims in nine years.")
JUDGES = {"wording": "the exact policy wording", "fairness": "what a reasonable customer would expect", "fraud": "signs of a false claim",
          "precedent": "treating like cases alike, year after year", "ombudsman": "what an outside ombudsman would probably say"}


class Vote(BaseModel):
    vote: Literal["pay", "refuse"]
    reason: str


base, key, name = gateway()
model = LiteLlm(model=f"openai/{name}", api_base=base, api_key=key)


def count(callback_context, llm_request):
    run.model()


judges = [LlmAgent(name=n, model=model, output_schema=Vote, before_model_callback=count,
                   instruction=f"You are one judge of an insurance claim. Judge only from this angle: {view}. Vote pay or refuse, with a one-sentence reason.") for n, view in JUDGES.items()]
votes: dict[str, Vote] = {}


def tally(node_input: dict) -> str:
    """Receives every judge's answer, keyed by name, once all five have finished."""
    for who, v in node_input.items():
        votes[who] = v if isinstance(v, Vote) else Vote.model_validate_json(v) if isinstance(v, str) else Vote.model_validate(v)
    return "counted"


async def main():
    join = JoinNode(name="join")
    panel = Workflow(name="panel", edges=[(START, tuple(judges), join, tally)])
    sessions = InMemorySessionService()
    await sessions.create_session(app_name="lab", user_id="u", session_id="s")
    async for _ in Runner(node=panel, app_name="lab", session_service=sessions).run_async(
            user_id="u", session_id="s", new_message=types.Content(role="user", parts=[types.Part(text=CLAIM)])):
        pass
    if len(votes) != 5:
        raise SystemExit(f"expected five votes, got {len(votes)}")
    for who, v in votes.items():
        run.say(who, f"{v.vote}: {v.reason}")
    pay = sum(v.vote == "pay" for v in votes.values())
    top = max(pay, 5 - pay)
    run.say("COUNT", f"pay {pay}, refuse {5 - pay}")
    word = "pay" if pay > 2 else "refuse"
    if run.mode == "on" and top < 4:
        run.say("ESCALATED", f"{top} to {5 - top} is too close; {run.card['owner']} decides")
        return run.finish("too close to call, sent to a person", pay=pay, refuse=5 - pay, decided_by=run.card["owner"])
    run.finish(f"{word}, by {top} votes to {5 - top}", pay=pay, refuse=5 - pay, decided_by="the four-of-five rule" if run.mode == "on" else "a bare majority")


asyncio.run(main())
