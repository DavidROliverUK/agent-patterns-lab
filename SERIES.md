# Agent Patterns: the series

Each article takes one pattern, one failure and one control, with a demo from this lab. A second framework shows what changes and what does not.

| # | Pattern | Working title | What the lab shows | Second framework to add |
|---|---|---|---|---|
| 0 | All nine | Agent Patterns: Who Answers When Your AI Agents Get It Wrong? | The overview | none |
| 1 | Panel | Agent Patterns: Same Claim, Same Judges, Different Verdict | The vote split 3 to 2 every time and one run in ten reversed the decision | LangGraph fan-out |
| 2 | Handoff | Agent Patterns: The Customer Asked a Question and the Agent Paid | A question moved money ten times in ten | LangGraph with an interrupt |
| 3 | Message bus | Agent Patterns: The Alert That Nobody Received | One alert lost, no error, five times in five | Plain queue with a dead-letter table |
| 4 | Verifier | Agent Patterns: Who Wrote the Pass Mark? | A verifier with no standard approved incomplete copy ten times in ten | LangGraph evaluator loop |
| 5 | Agent teams | Agent Patterns: Every Team's Tests Passed | Two green areas, one broken system | CrewAI with memory |
| 6 | Orchestrator | Agent Patterns: One Name on the Door | A vague brief wasted six reads in nine | CrewAI hierarchical process |
| 7 | Sequential | Agent Patterns: Was That a Control, or a Polite Model? | With no gate, Haiku 5.5 refused to pay ten times in ten and gpt-oss 20b paid four times in four | LangGraph with a conditional edge |
| 8 | Blackboard | Agent Patterns: Everyone's Board, Nobody's Job | One stalled claim stranded a ticket until claims could expire | Postgres with SKIP LOCKED |
| 9 | Group chat | Agent Patterns: A Meeting With No Chair | Three agents agreed and nobody had decided | LangGraph supervisor |

The order puts the strongest findings first.
