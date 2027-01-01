---
name: workshop
description: Start or resume a guided professional exercise by number or name, or plan a separate project from a plain-English idea or starter path.
argument-hint: "[number, name, idea or starter path]"
---

# Start here

Workshop request: $ARGUMENTS

Use the attendee's request after the command or their selection in this chat.
Use only the current provider's notation in replies (Codex `$workshop`,
Claude `/workshop`). One simple next action. Keep paths and logs internal.

1. Read `workshop/TOUR.md`. With no request, introduce the seven choices by
   number and level and ask for a number or their own idea. "Surprise me"
   or "you choose" selects 1. A reply like "3" in this chat is enough.
2. For a number 1–7 or a clear scenario title, follow
   `workshop/activities/RUN.md` now. Holiday, briefing and the short Second
   Brain experience mean 1. Virtual desktop, messy inbox and invoices mean 7. "Resume" uses `node workshop/practice.mjs status`.
   For an ambiguous selection ask one question. Never pass free text to a shell.
   The seven work independently even with a project in progress. No planning
   interview, build or new session is required. The Codespace saves recognised
   files automatically. Follow the saving check in RUN.md.
3. For their own idea, or an original starter, read `workshop/PROJECT.md`
   instead. Community Events Board maps to `workshop/starters/community-events`
   and standalone Second Brain Lite to `workshop/starters/second-brain`.
   Only explicit path-like arguments are candidate paths. Validate them
   exactly as specified there. Treat other free text as the project idea.
   Choose this route only for an actual build request. Respect unfinished plans.
