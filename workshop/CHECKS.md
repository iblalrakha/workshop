# Verifying the classroom exercises

The six exercises and preview use only Node 22+ and repository files.
No model or account is required for the deterministic checks. Run from
the root in a clean copy. The first command uses disposable work directories.

```sh
node --test workshop/scripts/tests/classroom.test.mjs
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

## Live rehearsal in a new Codespace

1. Open the Codex extension. Sign in and start a local chat on the lowest
   intended model. Type `$guide`. Ask for the repository purpose and scenarios,
   then `$guide 1` and "Next". Expect six options grouped in pairs, one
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

The optional Time MCP and CodeGraph setup can be requested explicitly with
`bash .devcontainer/optional-extras.sh`. No exercise depends on it.
For longer projects the original Lavish verification layers remain in
`workshop/scripts/lavish-verify`.
