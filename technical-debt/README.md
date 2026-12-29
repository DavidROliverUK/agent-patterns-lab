# Is the house getting dearer to run?

Goes with *AI in the Enterprise 19, Technical Debt: Decide What Deserves to Last*. A small report for any git repository, in any language. It needs [Bun](https://bun.sh) and git, calls no model, and only reads.

```sh
bun technical-debt/report.ts ../my-project                    # the last three months
bun technical-debt/report.ts ../my-project 6 '^src/.*\.py$'   # six months, and only these files
bun test technical-debt
```

| Line | What it's for |
|---|---|
| Changes mended within 30 days | Judge by this. It needs a line `Fixes: <commit>` in the message that mends something. Reverts count by themselves. "None named" may only mean that nobody writes the line |
| Lines replaced within 3 weeks, per 100 added | Judge by this. It's work that didn't stay done |
| Files per change, and changes touching ten or more | Look here for why |
| Never finished, and always change together | Look here for where |

The article also asks what a typical change costs in an agent's time. That lives in your coding tool's own logs, so this report leaves it out. Find out how long your tool keeps them.

- Compare a month with the ones before it, and never with another codebase. No pass mark for any of these is proven.
- Don't make them targets. A number that's a goal gets met without the code getting any better.
- Size isn't here on purpose. Small isn't the aim. Cheap to look after is.

## Rules that have been written out twice

Copy finders miss a one-line rule that's been written seven times. Ask an agent to look for it. Swap in your own rules:

> List the business rules this code depends on: how a date is worked out, how money is rounded, who may see what, how a name is matched. For each one, find every place that works it out for itself, even in one line, and even if the wording is different. Give me the file and line of each, and say where two of them would give a different answer, with an example. Change nothing.
