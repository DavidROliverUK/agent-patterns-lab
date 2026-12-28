# Agent patterns lab

Nine ways to coordinate AI agents, each built in two different ways, each run with the pattern's control in place and then without it. Companion to the "Agent Patterns" articles.

Built 2026-12-28. Versions are pinned in each folder.

| # | Pattern | Framework | The control | With it off |
|---|---|---|---|---|
| 01 | Sequential | CrewAI 1.15.40 | A gate in code between check and pay | It depends on the model: Haiku 5.5 declined to pay, gpt-oss 20b paid |
| 02 | Handoff | OpenAI Agents SDK 0.21.0 | A refund limit at the receiving agent | A question about a refund moves money |
| 03 | Orchestrator | LangGraph 1.7.3 | Code checks the plan before workers start | Workers repeat each other's reading |
| 04 | Generator and verifier | Pydantic AI 2.67.0 | A written pass mark, a round limit, then a person | Incomplete copy is approved first time |
| 05 | Group chat | Microsoft Agent Framework 1.27.0 | A decider outside the room | Six messages and no decision |
| 06 | Blackboard | Vercel AI SDK 7.0.169 and SQLite | Claims that expire | One stalled agent strands its ticket |
| 07 | Panel | Google ADK 2.14.0 | Four of five must agree | A 3 to 2 vote decides, and can flip between runs |
| 08 | Message bus | LlamaIndex Workflows 0.14.25 | A tray for unclaimed events | An alert vanishes and the run reports success |
| 09 | Agent teams | Mastra 1.82.0 | A test at the join, owned by neither team | Every team's test passes and the whole is broken |

## The second versions

The same nine patterns, the same data and the same controls, built another way. Add `b` to the number.

| # | Built with | Where |
|---|---|---|
| 01b, 02b, 04b, 05b, 06b, 07b | LangGraph 1.7.3 | `second-langgraph/` |
| 03b, 09b | CrewAI 1.15.40 | `second-crewai/` |
| 08b | SQLite, no agent framework | `second-plain/` |

Results side by side are in [SERIES.md](SERIES.md).

## Combining patterns

`10-combining-langgraph/` joins two patterns at a time: `10a` to `10d`. Results are in [SERIES.md](SERIES.md).

## Human approval

`11-human-approval/` looks at what lands on an approver's desk. Run `11 on` or `11 off`; set `BLIND=1` to hide the customer's history from the agent.

## Run it

Needs [Bun](https://bun.sh), [uv](https://docs.astral.sh/uv/) and any OpenAI-compatible chat-completions endpoint that supports tool calls and JSON schema.

```sh
export GATEWAY_BASE_URL=... GATEWAY_API_KEY=... GATEWAY_MODEL=...
(cd 02-handoff-openai-agents && bun install)   # TypeScript folders only: 02, 03, 06, 09, 10, 11, second-langgraph
bun run demo 07 on        # control in place
bun run demo 07 off       # control removed
bun run demo 07b off      # the second version
bun run demo 10c off      # a combination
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

## Notes on the frameworks

- **CrewAI** ships sequential and hierarchical processes. A "consensual" process is still a TODO in its source.
- **Google ADK** has deprecated `LoopAgent` and `ParallelAgent` in favour of `Workflow`, which 07 uses.
- **Microsoft Agent Framework** keeps its group chat in a separate package, `agent-framework-orchestrations`. It passes other speakers' words as assistant messages, which some models refuse at the end of a request, so 05 rewrites them.
- **LlamaIndex** steps subscribe by event type. In 08 the router itself drops the unmatched alert; the framework is not at fault.
- **Mastra** has its own memory package. 09 keeps each agent's history in a plain array to stay small.

## Licence

[MIT](LICENSE).
