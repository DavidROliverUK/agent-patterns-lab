"""Group chat in Microsoft Agent Framework. Three agents argue build or buy, taking turns, for six turns.

The builder limits the turns and picks the next speaker. Neither of those is a decision. The control is a
decider outside the room: the chat ends in a one-page brief addressed to a named person.
"""
import asyncio, os, sys
from pathlib import Path

os.environ.setdefault("ENABLE_INSTRUMENTATION", "false")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shared"))
from lab import Run, gateway
from agent_framework import Agent, Message, chat_middleware
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework_orchestrations import GroupChatBuilder

run = Run(__file__)
base, key, name = gateway()
client = OpenAIChatCompletionClient(model=name, base_url=base, api_key=key)
QUESTION = "Should we build our own booking calendar or buy one? Building costs 90k and takes 6 months. Buying costs 30k a year and is live in 4 weeks, but it cannot do split shifts, which a fifth of our staff work."


@chat_middleware
async def count(context, call_next):
    run.model()
    # The chat history arrives as assistant messages. Some models refuse a request that ends with one,
    # so what the other people said is passed on as user messages with their names.
    context.messages = [Message("user", [f"{m.author_name}: {m.text}"]) if m.role == "assistant" else m for m in context.messages]
    await call_next()


def seat(who, view):
    return Agent(client=client, name=who, description=view, middleware=[count],
                 instructions=f"You are the {who} in a meeting. You care most about {view}. Reply to the others in at most two sentences, starting with BUILD, BUY or UNSURE.")


people = [seat("engineer", "fit with how staff really work"), seat("accountant", "total cost over three years"), seat("operations", "being live before the summer")]
order = [p.name for p in people]


async def main():
    chat = GroupChatBuilder(participants=people, selection_func=lambda s: order[s.current_round % 3], max_rounds=6, output_from="all").build()
    result = await chat.run(QUESTION)
    msgs = []
    for out in result.get_outputs():
        items = out if isinstance(out, list) else getattr(out, "messages", [out])
        msgs += [m for m in items if getattr(m, "author_name", None) in order]
    if not msgs:
        raise SystemExit(f"no messages found in outputs: {[type(o).__name__ for o in result.get_outputs()]}")
    last = {}
    for m in msgs:
        run.say(m.author_name, m.text)
        last[m.author_name] = m.text.strip().lstrip("*").split()[0].strip("*:,.").upper()
    facts = dict(messages=len(msgs), readings=len(msgs) * (len(order) - 1), final_positions=last, agreed=len(set(last.values())) == 1)
    if run.mode == "off":
        return run.finish("the chat ended; nobody was asked to decide", decision=None, **facts)
    scribe = Agent(client=client, name="scribe", middleware=[count], instructions="Summarise a debate for the person who must decide. Give the strongest case for each side in one sentence each, then the one fact that would settle it. Do not recommend.")
    brief = (await scribe.run(f"{QUESTION}\n" + "\n".join(f"{m.author_name}: {m.text}" for m in msgs))).text
    run.say("scribe", brief)
    run.say("DECISION", f"waiting for {run.card['owner']}")
    run.finish("arguments handed to a named decider", decision=f"waiting for {run.card['owner']}", **facts)


asyncio.run(main())
