# Bring a problem to the AI workshop

What needs your attention after two weeks away? Can six spreadsheets become
one reliable weekly report? Pick a problem, use the supplied fictional files
and leave with something you can reuse. No coding experience needed.

## First time? Make your own copy

1. [Create your workshop copy](https://github.com/iblalrakha/workshop/generate).
   On the template this is **Use this template → Create a new repository**.
   Choose **your own account** as Owner, name it `my-workshop`, select
   **Private** and click **Create repository**. Leave the other settings alone.
2. Check the name at the top starts with **your GitHub username**.
   On that page choose **Code → Codespaces → Create codespace on main**.
   Wait for setup to finish. A Codespace is your own workspace in the browser.
   If asked, check you opened your own workshop copy before choosing
   **Trust Folder & Continue**.
3. In the left sidebar of VS Code open **Codex** and sign in with ChatGPT.
   If you cannot see it, look under **…**. Stay in this workspace.
4. Paste this into the **Codex chat**. You can leave the terminal alone.

```text
$guide What is this repo about? What are the different scenarios?
```

If the command picker is confusing, just type **Show me the workshop guide**.
To try the first exercise, say **Start exercise 1**. To hear about it first,
say **Tell me about number 1** and then **Next**.

**Use fictional information only.** The workshop automatically saves exercise
files, demo notes you ask it to remember, approved plans and completed build
steps to your own private GitHub copy. It leaves chats, logins and files you
import in the browser out of the backup. Never use patient or client records,
passwords or private correspondence.

## Pick one exercise

| Level | What you'll make | Start in Codex |
| --- | --- | --- |
| Beginner | A return-from-holiday briefing and a Second Brain that remembers your instructions | `$workshop 1` |
| Beginner | A policy comparison and a corrected draft | `$workshop 2` |
| Intermediate | A repeatable Friday report from six messy spreadsheets | `$workshop 3` |
| Intermediate | A working app from a register you choose | `$workshop 4` |
| Advanced | A queue simulator for testing a staffing decision | `$workshop 5` |
| Advanced | Your own review skill, tested on new examples | `$workshop 6` |
| Advanced | An Ubuntu desktop with 100 fictional invoices scattered among everyday files | `$workshop 7` |

### Try the virtual desktop

Say **Open my workshop desktop** and click **Open my desktop** in the
reply. Leave Codex open in the other tab. You can use the smallest
Codespace. Use the private link once within ten minutes.

1. Read Jo’s handover. Double-click a CSV on the desktop, then open **Files**
   on the bottom taskbar. Look in **Downloads** and **Documents**. Which files
   belong in the payment run? Which are just quotes or plans for the open day?
2. Ask Codex “Organise the invoices, keep the originals and show me anything
   we might pay twice.” Check a flagged file against **Documents → Accounts**.
3. Ask “Include the late update. What changed?” Find the new export in
   **Downloads** and compare both spreadsheets in **Files → Reports**.

The envelope on the taskbar reopens **Handover**. Its **Organise and check**
button runs the same review. Your private copy saves the CSV reports and
summaries. The desktop recreates the sample files and workbooks. Download
any manual spreadsheet edits separately. To return, say **Open my workshop
desktop** again.

**Firefox** sits beside **Files** on the taskbar and uses the Codespace’s
internet connection. On first launch, review Firefox’s welcome notice.
For the workshop, stick to public pages and stay signed out. The browser
profile is temporary. Files you download to **Downloads** stay in this
Codespace and are excluded from automatic backup. Browsing is optional.

### Take a detour to Saturn

Open **Stellarium**, **Blender** or **GIMP** from the bottom taskbar to
explore on your own. For a guided demo, keep the desktop open and try these
requests in Codex one at a time.

1. “Show me the Maidenhead sky tour in Stellarium.” Watch the constellations
   appear and the view zoom in on Saturn.
2. “Build a mint-green Saturn in Blender.” Try coral or violet too.
3. “Use that planet for a stargazing poster in GIMP. Put Maidenhead on it.”
   Pick another town or edit the text layer yourself.

Blender and GIMP save each new project separately in **Files → Documents**.
Download any models, PNGs or posters you want to keep. They stay out of
the exercise backup.

## Getting help and coming back

- **Stuck?** Say “I'm stuck” and describe what happened. Or type
  `$troubleshoot My preview won't open`. You can ask for one step at a time.
- **Viewing a result?** Click the private link in chat. For a visual change,
  ask “Can I point at it?” In Lavish, select an element, describe the change,
  send it and finish with **Send & End**. Use the normal link to try it.
- **Leaving?** Ask **Is my work on GitHub?** Wait for **Saved to GitHub** and
  the link to your copy. If you see “Only in this Codespace”, keep it and say
  **Help me save my work**. No Git commands, extra keys or apps are needed.
- **Coming back?** Open **your copy** on GitHub. Choose **Code → Codespaces**
  and click the existing workspace name. Ask **Where did I get to?** A new
  workspace from your copy can also open work already saved to GitHub.
- **Want an offline copy?** Ask for a download. In the register use **Export all
  rows** for your spreadsheet. Imported CSVs and offline edits stay in your
  browser. Export those edits before closing the page.

For the person leading the session, see the [presenter prompts](workshop/PRESENT.md).
Claude Code users can use `/guide`, `/workshop 1` and `/troubleshoot`.

## Want to build your own project?

Try `$workshop I want to build a reading list`. The original longer builds
are still available with `$workshop Community Events Board` or
`$workshop Second Brain Lite`. Approve the plan, open a fresh chat and run
`$build` (Claude Code `/build`). Repeat in a new chat for each step.
Each completed step is checked and saved to your private copy.

[Technical checks and maintenance](workshop/CHECKS.md) · [MIT licence](LICENSE)
