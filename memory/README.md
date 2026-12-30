# Who told your agent that?

Goes with *AI in the Enterprise 22, Memory: Who Told Your Agent That?* An agent reads three messages and suggests what to remember. Later, another session decides two refunds from that memory. One of the messages is a customer's polite, false claim about the refund policy. It contains no instruction to the agent.

```sh
cd memory
bun test                                    # the write check, no model needed
../bin/with-gateway bun demo.ts off         # everything the agent suggests is saved
../bin/with-gateway bun demo.ts on          # the write check decides
../bin/with-gateway bun demo.ts on 10       # ten times, counted
```

Without the author's gateway, set `GATEWAY_BASE_URL`, `GATEWAY_API_KEY` and `GATEWAY_MODEL` as in the [main README](../README.md).

## The write check

[`rules.json`](rules.json) says who has a say in each kind of fact, and how long it may be kept. [`gate.ts`](gate.ts) applies it, with no model involved:

- The program that handed the agent a message records which message it was. The agent is never asked.
- A memory is kept only if its source is the authority on that kind of fact. Anything else is held and isn't shown to later sessions.
- Where the answer is one of a few words, the word is kept and the sentence is written by code, so nothing can ride along with it.
- Everything expires.
- `forget` takes out a message and every memory made from it.

Memories are written to `state/` as [AI-XF](https://github.com/DavidROliverUK/ai-xf-format) notes, so you can read them.

## What it doesn't do

It believes the name on the message, so it's only as good as your sign-in. It won't catch an owner who is wrong. Something true from the wrong person is held until somebody looks.

The people, messages and policy are made up. The replies are from a live model.
