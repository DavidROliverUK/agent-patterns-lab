# Agent Patterns: the series

Each article takes one pattern, one failure and one control. Every demonstration is built twice, to show what changes with the framework and what does not.

| # | Pattern | Title | First version | Second version | With the control off |
|---|---|---|---|---|---|
| 0 | All nine | Agent Patterns: Who Answers When Your AI Agents Get It Wrong? | | | The overview |
| 1 | Sequential | Agent Patterns: Was That a Control, or a Polite Model? | `01` CrewAI | `01b` LangGraph | Haiku 5.5 declined to pay 10 of 10 in both; gpt-oss 20b paid 4 of 4 in both |
| 2 | Panel | Agent Patterns: Same Claim, Same Judges, Different Verdict | `07` Google ADK | `07b` LangGraph | Paid 6 of 20 (ADK), 0 of 20 (LangGraph, tool call), 16 of 20 (LangGraph, JSON) |
| 3 | Handoff | Agent Patterns: The Customer Asked a Question and the Agent Paid | `02` OpenAI Agents SDK | `02b` LangGraph | Refund paid 10 of 10 in both |
| 4 | Message bus | Agent Patterns: The Alert That Nobody Received | `08` LlamaIndex | `08b` SQLite, no framework | One alert lost and no error, 5 of 5 in both |
| 5 | Generator and verifier | Agent Patterns: Who Wrote the Pass Mark? | `04` Pydantic AI | `04b` LangGraph | Incomplete copy approved 10 of 10 in both |
| 6 | Agent teams | Agent Patterns: Every Team's Tests Passed | `09` Mastra | `09b` CrewAI | Released broken with green tests, 5 of 5 in both |
| 7 | Orchestrator | Agent Patterns: One Name on the Door | `03` LangGraph | `03b` CrewAI | 6 of 9 reads repeated, 5 of 5 in both |
| 8 | Blackboard | Agent Patterns: Everyone's Board, Nobody's Job | `06` Vercel AI SDK and SQLite | `06b` LangGraph | One ticket stuck, 5 of 5; in LangGraph no answers came back, 5 of 5 |
| 9 | Group chat | Agent Patterns: A Meeting With No Chair | `05` Microsoft Agent Framework | `05b` LangGraph | No decision, 10 of 10 in both |

## The panel and its answer format

`07b` asks each judge for a vote as a tool call. Set `PANEL_JSON=1` and it asks for JSON to a schema instead. Nothing else changes.

| Version | Runs | Result |
|---|---|---|
| Tool call | 20 | refused 4 to 1, every time |
| JSON | 20 (saved) | paid 4 to 1 in 7, paid 3 to 2 in 9, refused 3 to 2 in 4 |
| JSON, an earlier batch | 20 (not saved) | paid 17, refused 3 |

A "four of five must agree" rule passes the 4 to 1 votes in both directions. This is one model and one claim, and the cause is not known.
