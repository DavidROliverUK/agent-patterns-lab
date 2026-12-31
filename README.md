# Agent patterns lab

Nine ways to coordinate AI agents, each built in two different ways, then what happens when you combine them, ask a person to approve them, or change the model underneath. Every demo runs with its control in place and then without it. Companion to the "Agent Patterns" articles.

**Read it as a website:** [Agent Patterns](https://agent-patterns.davidroliver.here.now/) has a page for each pattern, with a working model, the code from this lab side by side, how it fails, and the control that prevents it. [AI in the Enterprise](https://ai-in-the-enterprise.davidroliver.here.now/) covers where agents belong in an organisation.

Built 2026-12-28. Versions are pinned in each folder.

| Run | Pattern | First version | Second version (`01b` and so on) | The control | With the control off |
|---|---|---|---|---|---|
| `01` | Sequential | CrewAI 1.15.40 | LangGraph 1.7.3 | A gate in code between check and pay | Depends on the model: Haiku 5.5 declined to pay, gpt-oss 20b usually paid |
| `02` | Handoff | OpenAI Agents SDK 0.21.0 | LangGraph 1.7.3 | A refund limit at the receiving agent | A question about a refund moves money |
| `03` | Orchestrator | LangGraph 1.7.3 | CrewAI 1.15.40 | Code checks the plan before workers start | Workers repeat each other's reading |
| `04` | Generator and verifier | Pydantic AI 2.67.0 | LangGraph 1.7.3 | A written pass mark, a round limit, then a person | Incomplete copy is approved first time |
| `05` | Group chat | Microsoft Agent Framework 1.27.0 | LangGraph 1.7.3 | A decider outside the room | Six messages and no decision |
| `06` | Blackboard | Vercel AI SDK 7.0.169 and SQLite | LangGraph 1.7.3 | Claims that expire | One stalled agent strands its ticket |
| `07` | Panel | Google ADK 2.14.0 | LangGraph 1.7.3 | Four of five must agree | A 3 to 2 vote decides, and can flip between runs |
| `08` | Message bus | LlamaIndex Workflows 0.14.25 | SQLite, no agent framework | A tray for unclaimed events | An alert vanishes and the run reports success |
| `09` | Agent teams | Mastra 1.82.0 | CrewAI 1.15.40 | A test at the join, owned by neither team | Every team's test passes and the whole is broken |
| `10a` | Orchestrator with a verifier | LangGraph 1.7.3 | | A check beside each worker | One check at the end spoils good copy along with bad |
| `10b` | A verifier loop inside a retry | LangGraph 1.7.3 | | One count of rounds for the whole run | Two limits of three allow nine rounds |
| `10c` | Orchestrator with a spending limit | LangGraph 1.7.3 | | A limit on the run's total | 60 GBP leaves under a 25 GBP limit |
| `10d` | Group chat, then a panel | LangGraph 1.7.3 | | Judges vote without reading the meeting | Judges agree with each other more often |
| `11` | Human approval | LangChain, no graph | | Code checks the record before a person is asked | Forty requests to read and nothing to tell the bad ones apart |
| `12` | Model change | LangChain, no graph | | A changed answer holds the switch | A new model decides differently and nobody is told |

First and second versions share the same data and the same controls. Counts of what happened, run by run, are in [SERIES.md](SERIES.md), with the article that goes with each pattern.

## Two tools for the next series

These go with "AI in the Enterprise", which follows the pattern articles.

| Folder | What it is | Article |
|---|---|---|
| [`technical-debt`](technical-debt) | A monthly report on whether a codebase is getting dearer to change, for any git repository | 19, Technical Debt |
| [`fire-drill`](fire-drill) | A sheet and a drill for the day an agent is attacked | 20, Under Attack |

## Run it

Needs [Bun](https://bun.sh), [uv](https://docs.astral.sh/uv/) and any OpenAI-compatible chat-completions endpoint that supports tool calls and JSON schema.

```sh
export GATEWAY_BASE_URL=... GATEWAY_API_KEY=... GATEWAY_MODEL=...
(cd 02-handoff-openai-agents && bun install)   # TypeScript folders only: 02, 03, 06, 09, 10, 11, 12, second-langgraph
bun run demo 07 on        # control in place
bun run demo 07 off       # control removed
bun run demo 07b off      # the second version
bun run demo 10c off      # a combination
BLIND=1 bun run demo 11 off                             # the agent cannot see the customer's history
GATEWAY_MODEL=another-model bun run demo 12 on          # compare a new model with the approved answers
bun run repeat 10 07:off  # ten times, counting the outcomes
PANEL_JSON=1 LAB_LABEL=json bun run repeat 20 07b:off   # the same panel, answering in JSON
```

On the author's Mac, put `bin/with-gateway` in front: it reads the key from the Keychain for that one process.

## The run card

Every folder has a `run-card.json` with five lines: owner, pass mark, stops at, may do, trace. If one is blank the demo refuses to start (exit code 3). The trace line prefixes the run id printed on every event.

## What is staged and what is real

- **Real:** every agent reply, vote, plan, tool call and handoff comes from a live model.
- **Staged:** the data is made up. The situations are chosen to provoke the failure: a mismatched invoice, a spec sheet with no battery life, an alert nobody subscribes to, two areas with incompatible phone formats. In 06, agent 2 is told by code to stop.
- **Measured by code:** the outcome line and its figures. No model grades another.
- **Not claimed:** that one framework is better than another. Most of these controls are ordinary code and would work in any of the nine.

`runs/` holds one saved run of each, plus `repeats.json` with the repeat counts.

## Why so much LangGraph?

The nine first versions use nine different frameworks. Six of the second versions, and all four combinations, use LangGraph, so that patterns can be compared without the framework changing each time.

LangGraph was chosen for that job because it has matured well. It has been [on PyPI since January 2024](https://pypi.org/project/langgraph/#history), longer than most of the frameworks here, has an [active contributor base](https://github.com/langchain-ai/langgraph/graphs/contributors) and [reached 1.0](https://pypi.org/project/langgraph/1.0.0/) in October 2025. It also keeps routing, stopping and pausing for a person visible in the code. It should always be evaluated. That is a place on the shortlist, not a verdict: CrewAI and LlamaIndex are older, and `08b` needs no agent framework at all.

LangChain supplies the model connection, tools and messages underneath. `11` and `12` use it without a graph because neither needs one.

## Notes on the frameworks

- **CrewAI** ships sequential and hierarchical processes. A "consensual" process is still a TODO in its source.
- **Google ADK** has deprecated `LoopAgent` and `ParallelAgent` in favour of `Workflow`, which 07 uses.
- **Microsoft Agent Framework** keeps its group chat in a separate package, `agent-framework-orchestrations`. It passes other speakers' words as assistant messages, which some models refuse at the end of a request, so 05 rewrites them.
- **LlamaIndex** steps subscribe by event type. In 08 the router itself drops the unmatched alert; the framework is not at fault.
- **Mastra** has its own memory package. 09 keeps each agent's history in a plain array to stay small.

## Licence

[MIT](LICENSE).
