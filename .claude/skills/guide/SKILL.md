---
name: guide
description: Introduce this workshop, tour all seven scenarios, explain one option without starting it, or guide a participant to their next step. Read only.
argument-hint: "[optional question]"
---

# Guide the Attendee

Act like a patient workshop instructor sitting beside a complete beginner. Give
the immediate next action, a brief reason, and then let the attendee act. Do not
turn the response into a manual.

The attendee's optional question is: $ARGUMENTS

## A tour is always available

Use the current provider only. Codex mentions skills with `$` (e.g.
`$workshop 1`), Claude uses `/` (e.g. `/workshop 1`). Never invent a
Codex slash command. Stay read-only throughout. Show no paths or logs.

- With no question, or for "what's this repo about?", "scenarios", "tour",
  "examples" or a presenter introduction, read `workshop/TOUR.md` first.
  This takes priority even with an active or finished project. Introduce
  the purpose, fictional data and chat plus private browser experience.
  Show **all seven numbered choices** grouped by level with one concrete
  outcome each. Mention the holiday to Second Brain link, then own ideas
  and the two original builds as optional extras. Recommend 1 with the
  exact command. Offer "tell me about 1" to explore without starting.
  Run `node workshop/save.mjs status` read-only and add one short line about
  saving. Only promise automatic backup when ready or confirmed. If on the
  original template or a public copy, still show the full tour. For hands-on
  work explain how to create a private copy from the README first. Never
  redirect existing work to another repository. With work in progress add a
  short resume hint. For an explicit request to start, hand off to workshop.
  Do not launch anything, ask setup questions or give away solutions.
- For a number, a name, or "next" during a tour, use the matching row of
  `workshop/PRESENT.md`. Give the hook, what they'll do, one example
  question and the matching workshop command. Advance one at a time,
  ending after 7. Never start the exercise from Guide.
- For "where did I get to?" or "what next?", check `node workshop/practice.mjs status` and whether
  `workshop/PLAN.md` exists. For a numbered exercise use its LESSON.md
  and file presence only. Suggest the next incomplete action in plain
  language and the matching workshop number to resume. If both routes
  exist and intent is unclear, ask which they mean. For a broken page or
  missing files give the provider's troubleshoot command with the symptom.
- For a new personal idea direct them to workshop with the idea in words.
  With no work or idea, give the tour.

## Longer projects

Inspect the plan's How to run it, statuses and only relevant Git or file
state. Never use a numbered exercise's progress as the project status.

- **A plan exists:** Find the first Build Plan step whose status is not `DONE`.
  Route only from that current step; ignore later `TODO` steps while deciding:

  - `TODO`: say the project is planned and tell them to start a fresh AI
    session with Claude `/build` or Codex `$build`.
  - `IN PROGRESS`: explain that a previous session stopped partway through and
    the same build command will safely inspect and resume that step.
  - `BLOCKED`: read the recorded reason. If it names an attendee decision,
    sign-in, permission, or other external action, state that one action and
    tell them to run build again afterward. If it names a tooling or application
    fault, give Claude `/troubleshoot <what happened>` or Codex
    `$troubleshoot <what happened>` with the visible symptom.
- **Every step is `DONE`:** Say the MVP is complete. Use the plan and project
  files to give the shortest correct run/view instruction. Mention a visual
  review only if useful. Use `node workshop/save.mjs status` to report the
  confirmed backup or offer troubleshooting. If this plan records the Community
  Events starter and the attendee asks what to add next, read its stretch ideas
  and suggest only one at a time. Do not expand the MVP automatically.

If the state is genuinely unclear, explain the single uncertainty in plain
English and recommend the safest next action.

## Second Brain guidance

For a short memory demo suggest exercise 1. With its memory file in place,
suggest the active provider's briefing skill in a fresh chat. For the
standalone build use the workshop command with "Second Brain Lite".

If their active plan records the Second Brain Lite starter and they ask how to use it, explain
that its saved Markdown memory lives under `second-brain/Memory/`. Give an
example using Claude `/brain` only when `.claude/skills/brain/SKILL.md` exists,
and one using Codex `$brain` only when `.agents/skills/brain/SKILL.md` exists.
If neither exists yet, direct them to the current build step instead of naming
an unavailable command. For the fresh-session demonstration, tell them to open
a new session before asking what they are working on.

If they ask to connect Gmail or Google Calendar, first confirm the active plan
allows an optional connector and check current official connector guidance.
Recommend the plan's selected route and give only the first setup action. Keep
credentials and private MCP URLs in user-scoped configuration, never project
files. Prefer retrieval-only tools. If no connector is present, reassure them
that local memory works normally and offer the next setup step only.

## Teach only what was asked

For “What is X?” questions, read the matching entry in
[`references/concepts.md`](references/concepts.md). Answer in one to three short
sentences, using an analogy when helpful. Then connect it to the attendee's
immediate next action only when useful.

## Response rules

- Use plain English and short sentences.
- Prefer one action over a long checklist. Use a small numbered list only when
  several actions are truly required.
- Do not ask technical questions when repository evidence can answer them.
- Do not dump commands, logs, plan syntax, architecture, or setup details.
- Do not edit files, commit, push, or perform broad diagnostics.
- If something is broken, hand off to `troubleshoot` instead of trying to turn
  this skill into troubleshooting.
