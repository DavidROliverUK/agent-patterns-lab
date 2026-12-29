# A fire drill for one agent

Goes with *AI in the Enterprise 20, Under Attack: The Alarm Rang and Work Went On*. Pick one agent that's in use, fill in the sheet, then hold the drill on a quiet day.

## The sheet

| Question | Your answer |
|---|---|
| Which decision does it touch, and who owns that? | |
| Who can write something that it will read? | |
| What can it see that a stranger shouldn't? | |
| How can it send or change something? | |
| Who may stop it without asking anybody? | |
| How do they cut its network, its model and its keys? | |
| Where are its records, and can it edit them? | |
| Who does the work while it's off? | |
| Who tells the regulator, and the people affected? | |

If the second, third and fourth all have answers, a person or a rule in code should stand between the agent and the outside world.

## The drill

1. At ten o'clock, somebody says: "It's been got at." Start a clock.
2. **Stop it.** Can anybody prove within 30 minutes that it's safe? If they can't, it stays off. Cut the network, the model and the keys. Keep its memory and its records.
3. Write down how long that took.
4. **List what it touched** since Monday: read, changed, sent. Write down how long that took, and which part nobody could answer.
5. List every key that it could have reached, whether or not it used them.
6. Draft the letter that you'd send, with gaps for the details.
7. Start it again with a clean memory and a smaller job. The owner signs.

Practise on a copy if stopping the real one would hurt a customer.

## Where the rules come from

- The 30 minutes: [OpenAI, after the July 2026 incident](https://openai.com/index/hugging-face-incident-and-the-road-ahead/), for its most severe alerts.
- Being able to pull the plug: [National Cyber Security Centre](https://www.ncsc.gov.uk/blogs/managing-the-cyber-risk-of-agentic-ai).
- No write access to logs: [six national cyber agencies](https://cyber.gc.ca/en/guidance/careful-adoption-agentic-ai).
- Never all three of strangers' text, secrets and a way out: [Simon Willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) and [Meta's Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/).

This isn't legal advice. Reporting deadlines depend on where you are and what you do.
