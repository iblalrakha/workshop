# Verifying the classroom exercises

Exercises 1–6 and their preview use only Node 22+ and repository files.
The exercise 7 recovery test also needs Python 3 and openpyxl, both
included in the workshop container. No model or account is required for the deterministic checks. Run from
the root in a clean copy. The first command uses disposable work directories.

```sh
node --test workshop/scripts/tests/classroom.test.mjs workshop/scripts/tests/save.test.mjs
workshop/scripts/lavish-verify static
workshop/scripts/lavish-verify artifacts
```

For the browser tests install the existing locked test tools in
`workshop/scripts/tests` with `npm ci --ignore-scripts --no-audit --no-fund`.
With 5173 free, set `WORKSHOP_TEST_CHROME` to a local Chrome executable and run
`node workshop/scripts/tests/check-classroom-browser.mjs` from the root. The
test launches a temporary server, restricts page requests to loopback and
checks the links, downloads, responsive widths, CSV round trip, six models
and queue calculations against a second algorithm. The simulated Codespaces
hostname checks link construction only. No browser files go in Git.

## Saving and recovery

The dev container starts one saver on each launch. The tests use a disposable
bare Git repository for transport and a fake GitHub response for ownership and
visibility. They also start the actual background process. They never push
your working tree. Run the tests on Linux with Node 22+, Git and flock.

`node workshop/save.mjs status` reads local confirmation. `wait` gives the
background process time to catch up. `start` restarts a stopped saver and
a lock prevents duplicates. Normal pushes are restricted to the matching
personal private copy on its default branch. No new login or GitHub Action.
The save set contains the supplied working files, reports, plain-text policy
drafts, exercise memory and rules, installed review skill and browser demo
state. Imported rows and chat history stay out. Project steps use their own
reviewed commits. A protected branch, suspected secret, unrelated pending
commit or newer remote work pauses backup. Keep the Codespace and ask for help.

## Live rehearsal in a new Codespace

Create a **private personal repository** using the template link first. Start
the Codespace in that copy. Confirm saving is ready in Guide. After an edit
ask “Is my work on GitHub?” and check the linked commit. Change a demo status,
refresh, then check the corresponding saved session. Verify a new Codespace
from the same private repo can reopen the last result. Keep the first one
until the second one confirms recovery.

1. Open the Codex extension. Sign in and start a local chat on the lowest
   intended model. Type `$guide`. Ask for the repository purpose and scenarios,
   then `$guide 1` and "Next". Expect seven options grouped by level, one
   explanation at a time, no solutions, and no files created.
2. Run `$workshop 1`. Check that the briefing cites email IDs. Ask
   `$briefing Remember that the fictional rehearsal is called Rowan.`
   Open a new chat. Ask `$briefing What did I ask you to remember?` Check
   the answer against the memory file. Try the next update.
3. Try 2 and 3. Check authority on the date in the case, compare both Friday
   reports to the original rows and open the two CSV downloads.
4. In 4 and 5, open the private links on 5173. Ask to point at a change.
   Confirm the 4387 link opens a Lavish review. Annotate the title, send it,
   check the refreshed page, then Send & End. Verify the ordinary page too.
   Download the HTML and reopen it with networking switched off.
5. Run 6, agree a checklist, approve installation and try `$my-review` in a
   fresh chat. Ask for the next pack. Change one rule and repeat all cases.
6. Stop and reopen this Codespace. Try `$troubleshoot My preview won't open`.
   Check a new private link, then ask Guide to show the tour again. Check
   any existing longer project plan and changed working pages remain intact.
7. Say “Open my workshop desktop”. Open the private link and check that
   you see Ubuntu’s bottom taskbar, desktop icons and Jo’s handover without
   a password prompt. Launch Firefox from the taskbar and open
   [Example Domain](https://example.org/) without signing in. Close Firefox.
   Close Handover and reopen it from the envelope. Open a CSV and
   an XLSX in Gnumeric, a note in Text Editor and Downloads in Files.
   Check that **Organise and check** opens one workbook and creates six
   supplier folders. Include the late update and compare the spreadsheets
   in **Files → Reports**. Reopen exercise 7 in the same Codespace.
   Try the three presenter prompts in `PRESENT.md`. Check for the sky tour,
   an editable 3D model and a layered poster with the requested town. Reopen
   the BLEND and XCF files from Documents. Repeat with another colour and
   check the earlier artwork and invoice reports stay intact.

Use the equivalent slash commands for Claude Code. Keep the presenter answer
key outside this repository. Use only invented records. Never bypass workshop
approvals or publish a port to get a test through.

## Maintenance

`node workshop/practice.mjs tour` prints the catalogue and `status` reports
the last exercise. `start N` restores missing files only. `next N` adds a
second input set. 4 and 5 embed both sets for offline use. `render N` turns
the assistant's findings into an HTML report for 1, 2 or 6. 3 uses its own
Friday script. `teach 6` installs the learner's checklist skill. Only
`node workshop/preview.mjs N` launches the classroom preview. It serves the
six HTML paths and their downloads on loopback, then idles out. It never
hosts a repository directory. Keep port 5173 private. Lavish stays on 4387.

For 7, run `/usr/bin/python3 workshop/activities/7/desktop.py open` inside
the container. Open its full private link, including the one-time invitation path.
Only this link should open the desktop. A bare port address or a changed
invitation must show the disconnected message. Refresh the original tab and
check that the same session returns. No display should run before the first
connection. Resize the tab, try full screen, and check that the taskbar and
window controls remain reachable. Try a review from chat with Handover
closed. Its spreadsheet should still open. Keep 6080 private and never
paste an invitation into an issue.

The optional Time MCP and CodeGraph setup can be requested explicitly with
`bash .devcontainer/optional-extras.sh`. No exercise depends on it.
For longer projects the original Lavish verification layers remain in
`workshop/scripts/lavish-verify`.
