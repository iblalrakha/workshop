# Bring a problem to the AI workshop

What needs your attention after two weeks away? Can six spreadsheets become
one reliable weekly report? Pick a problem, use the supplied fictional files
and leave with something you can reuse. No coding experience needed.

## Start here

1. Open this repository in **GitHub Codespaces** and wait for
   `Post-create setup complete.`
2. In VS Code open **Codex** and sign in with ChatGPT. Work in this Codespace.
3. In the **Codex chat** type `$guide` and choose the skill. Try this prompt.

```text
$guide What is this repo about? What are the different scenarios?
```

Ask "Tell me about number 1" and then "Next" to hear the tour without
starting anything. Type `$workshop 1` to try the first exercise. Speak normally
from there. "You choose" and "Catch me up" are both fine.

| Level | What you'll make | Start in Codex |
| --- | --- | --- |
| Beginner | A return-from-holiday briefing and a Second Brain that remembers your instructions | `$workshop 1` |
| Beginner | A policy comparison and a corrected draft | `$workshop 2` |
| Intermediate | A repeatable Friday report from six messy spreadsheets | `$workshop 3` |
| Intermediate | A working app from a register you choose | `$workshop 4` |
| Advanced | A queue simulator for testing a staffing decision | `$workshop 5` |
| Advanced | Your own review skill, tested on new examples | `$workshop 6` |

In Codex, use the dollar sign for skills. If the picker is missing, ask
“Use the workshop guide and show me the six scenarios.”

**Lost?** Try `$guide What should I do next?` **Something broken?** Try
`$troubleshoot My preview won't open`. Describe what you see.

Using **Claude Code** instead? Type `/guide`, `/workshop 1` or
`/troubleshoot`. Use one assistant. The six activities need no personal
documents, API keys, external accounts beyond GitHub and your chosen assistant,
or optional connections. [Presenter prompts](workshop/PRESENT.md) are available
for a walkthrough.

## See it and keep it

Use the private link the assistant gives you. For a visual change, say
"Can I point at it?" In Lavish select an element, describe the change, send it
and finish with **Send & End**. Return to the regular preview to use your tool.

Ask "Give me a copy to take home." Download your report or app. Save edited
register rows separately with **Export all rows**. For scripts and notes,
download the relevant folder inside **my-work** from the VS Code file list.
These files live in your Codespace and are excluded from Git. Stopping a
Codespace stops its preview. Reopen the same Codespace and ask the assistant
to reopen the exercise. **Download before deleting the Codespace.**

Never use real client or patient records, passwords, tokens or private
correspondence in these exercises. Keep both preview ports private.

## Want to build your own project?

Try `$workshop I want to build a reading list`. The original longer builds
are still available with `$workshop Community Events Board` or
`$workshop Second Brain Lite`. Approve the plan, open a fresh chat and run
`$build` (Claude Code `/build`). Repeat in a new chat for each step.
Only this longer route uses `workshop/PLAN.md` and automatic local commits.
Nothing is pushed automatically. Back up work to a repository you control
before deleting your Codespace.

[Technical checks and maintenance](workshop/CHECKS.md) · [MIT licence](LICENSE)
