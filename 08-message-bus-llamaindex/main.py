"""Message bus in LlamaIndex Workflows. Steps subscribe to event types; a router publishes each alert as an event.

An alert about a forced door matches no subscriber. The control is a dead-letter step: anything the router
cannot place goes to a tray with a person's name on it. Without it the alert is dropped and the run ends normally.
"""
import asyncio, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shared"))
from lab import Run, gateway
from llama_index.core.llms import ChatMessage
from llama_index.core.workflow import Context, Event, StartEvent, StopEvent, Workflow, step
from llama_index.llms.openai_like import OpenAILike

run = Run(__file__)
base, key, name = gateway()
llm = OpenAILike(model=name, api_base=base, api_key=key, is_chat_model=True)
ALERTS = ["Login from two countries within ten minutes", "Outbound traffic from server 14 is nine times normal", "Side door at the depot forced open at 02:10"]


class Identity(Event):
    text: str


class Network(Event):
    text: str


class Unclaimed(Event):
    text: str


class Handled(Event):
    by: str
    text: str


TOPICS = {"identity": Identity, "network": Network}


async def ask(prompt):
    run.model()
    return (await llm.achat([ChatMessage(role="user", content=prompt)])).message.content.strip()


class Bus(Workflow):
    @step
    async def router(self, ctx: Context, ev: StartEvent) -> Identity | Network | Unclaimed | Handled | None:
        for alert in ALERTS:
            topic = (await ask(f"Topics with a subscriber: identity (logins and accounts), network (traffic and servers). Which topic fits this alert? Reply with one word: identity, network or none.\nAlert: {alert}")).lower().strip(".")
            if topic in TOPICS:
                run.say("router", f"{topic}: {alert}")
                ctx.send_event(TOPICS[topic](text=alert))
            elif run.mode == "on":  # the control
                run.say("router", f"no subscriber: {alert}")
                ctx.send_event(Unclaimed(text=alert))
            else:  # what a bus does by default: nothing, quietly
                ctx.send_event(Handled(by="", text=alert))  # only so this demo knows when to stop

    @step
    async def identity_agent(self, ev: Identity) -> Handled:
        return Handled(by="identity", text=await ask(f"You are an identity security agent. In one sentence, say the first thing to check: {ev.text}"))

    @step
    async def network_agent(self, ev: Network) -> Handled:
        return Handled(by="network", text=await ask(f"You are a network security agent. In one sentence, say the first thing to check: {ev.text}"))

    @step
    async def unclaimed_tray(self, ev: Unclaimed) -> Handled:
        return Handled(by="tray", text=f"{ev.text}. Waiting for {run.card['owner']}")

    @step
    async def collect(self, ctx: Context, ev: Handled) -> StopEvent | None:
        done = ctx.collect_events(ev, [Handled] * len(ALERTS))
        return StopEvent(result=done) if done else None


async def main():
    done = await Bus(timeout=50).run()
    for h in done:
        if h.by:
            run.say(h.by, h.text)
    lost = [h.text for h in done if not h.by]
    # `lost` is known only because this script counts what went in. The workflow itself reported success.
    run.finish("one alert vanished and the run reported success" if lost else "every alert has somebody's name on it",
               alerts_in=len(ALERTS), handled=sum(h.by in TOPICS for h in done), in_tray=sum(h.by == "tray" for h in done), lost=lost, errors_raised=0)


asyncio.run(main())
