"""Native Linux exercise window. Codex and the person at the desktop share files."""
import subprocess
import sys
import tkinter as tk
from pathlib import Path

from office import INBOX, NOTES, ROUNDS, WORK, intake, rows, safe

HOME = Path.home()
config = HOME / ".fluxbox"
config.mkdir(exist_ok=True)
(config / "init").write_text("""session.configVersion: 13
session.styleFile: /usr/share/fluxbox/styles/arch
session.screen0.rootCommand: fbsetroot -solid "#19344b"
session.screen0.workspaces: 1
session.screen0.toolbar.widthPercent: 100
session.screen0.toolbar.tools: iconbar, clock
session.screen0.toolbar.height: 32
session.screen0.focusModel: ClickFocus
session.screen0.toolbar.placement: BottomCenter
""")
(config / "menu").write_text("[begin] (Northbank)\n[workspaces] (Windows)\n[end]\n")
(HOME / ".config").mkdir(exist_ok=True)
(HOME / ".config/mimeapps.list").write_text("""[Default Applications]
text/plain=org.xfce.mousepad.desktop
text/csv=org.gnumeric.gnumeric.desktop
""")
wm = subprocess.Popen(["fluxbox", "-rc", str(config / "init")])
ink, teal, muted, canvas = "#132e43", "#006b60", "#506477", "#edf2f4"
font = "DejaVu Sans"
root = tk.Tk()
root.title("Northbank Learning    •    Accounts desk")
root.geometry("1240x680+18+31")
root.configure(bg=canvas)
root.resizable(False, False)


def label(x, y, s, size=16, fg=ink, bg=canvas, bold=False, **kwargs):
    w = tk.Label(root, text=s, fg=fg, bg=bg, anchor="w", justify="left",
                 font=(font, -size, "bold" if bold else "normal"), **kwargs)
    w.place(x=x, y=y)
    return w


def button(x, y, title, fn, width=292, primary=False):
    w = tk.Button(root, text=title, command=fn, cursor="hand2", relief="flat",
                  fg="white" if primary else ink, bg=teal if primary else "#daebe9",
                  activeforeground="white", activebackground="#195572",
                  font=(font, -16, "bold"), bd=0, highlightthickness=0)
    w.place(x=x, y=y, width=width, height=45)
    return w


def show(source):
    preview.config(state="normal")
    preview.delete("1.0", "end")
    preview.insert("1.0", safe(source).read_text()[:4000])
    preview.config(state="disabled")


def select(_):
    if listing.curselection():
        show(sources[listing.curselection()[0]])


def launch(cmd, file):
    proc = subprocess.Popen([cmd, str(safe(file))])
    children.append(proc)


def calculate():
    action.config(state="disabled")
    if current == "Update":
        launch("gnumeric", WORK / "First/Review.xlsx")
        action.config(state="normal")
        return
    phase = "Update" if current else "First"
    job = ["node", "workshop/practice.mjs", "next", "7"] if current else None
    pending = [[sys.executable, "workshop/activities/7/office.py", phase]]
    if job:
        pending.insert(0, job)
    status.config(text="Checking the files…")

    def step(proc=None):
        if proc and proc.poll() is None:
            root.after(200, step, proc)
        elif proc and proc.returncode:
            status.config(text="Keep this tab. Ask Codex for help.")
            action.config(state="normal")
        elif pending:
            root.after(200, step, subprocess.Popen(pending.pop(0), cwd=WORK.parents[1]))
        else:
            action.config(state="normal")
    step()


def refresh(initial=False):
    global current, marker
    children[:] = [p for p in children if p.poll() is None]
    stage = next((s for s in reversed(ROUNDS) if safe(WORK / s / "Summary.txt").exists()), None)
    if stage:
        report = WORK / stage
        changed = (stage, (report / "Summary.txt").stat().st_mtime_ns)
        if changed != marker:
            current, marker = stage, changed
            n = len(rows(report / "Exceptions.csv"))
            listing.selection_clear(0, "end")
            status.config(text=f"{stage} review    /    {n} files to check")
            help_text.config(text="Open the spreadsheet. Which files would you hold back? Check one against the originals on the left.")
            action.config(text="Include the late update" if stage == "First" else "Compare with first report")
            files.config(text="Browse supplier folders")
            book.config(state="normal")
            show(report / "Summary.txt")
            if not initial:
                launch("gnumeric", report / "Review.xlsx")
    root.after(600, refresh)


current = marker = None
children = []
label(0, 0, "", bg=ink).place(width=1240, height=96)
label(30, 16, "NORTHBANK    /    LEARNING", 14, "#87e8ce", ink, True)
label(30, 42, "Are we about to pay twice?", 30, "white", ink, True)
label(978, 39, "30 SEP 2026    ·    DEMO", 15, "#bed6e6", ink, True)
label(28, 118, "Inbox", 21, bold=True)
label(128, 123, "100 invoices + notes", 14, muted)
label(322, 118, "Document preview", 21, bold=True)
label(895, 118, "Your task", 21, bold=True)
sources = [WORK / "first/Handover.txt"] + [INBOX / n for n in NOTES]
sources += [INBOX / f["File"] for f in intake()]
listing = tk.Listbox(root, bg="white", fg=ink, selectbackground=teal, font=(font, -16),
                     selectforeground="white", activestyle="none", bd=0,
                     highlightthickness=0, exportselection=False)
listing.place(x=30, y=166, width=249, height=469)
scroll = tk.Scrollbar(root, command=listing.yview)
scroll.place(x=279, y=166, width=16, height=469)
listing.config(yscrollcommand=scroll.set)
for file in sources:
    listing.insert("end", "  " + file.name)
listing.selection_set(0)
listing.bind("<<ListboxSelect>>", select)
preview = tk.Text(root, wrap="word", fg=ink, bg="white", font=("DejaVu Sans Mono", -15),
                  spacing3=5, padx=21, pady=22, bd=0, highlightthickness=0)
preview.place(x=324, y=166, width=534, height=469)
show(sources[0])
status = label(896, 171, "100 invoices    /    6 suppliers", 16, teal, bold=True)
help_text = label(896, 216, "Ask Codex to organise the files and check for duplicates. Or try the same checks here.", 18, wraplength=297)
action = button(898, 359, "Organise and check", calculate, primary=True)
files = button(898, 417, "Browse original files",
               lambda: launch("pcmanfm", WORK / current / "By supplier" if current else INBOX))
book = button(898, 475, "Open spreadsheet", lambda: launch("gnumeric", WORK / current / "Review.xlsx"))
book.config(state="disabled")
button(898, 533, "View source spreadsheets", lambda: launch("pcmanfm", WORK / "first"))
label(896, 597, "Fictional data only.\nNo payments or emails are sent.", 14, muted)
root.protocol("WM_DELETE_WINDOW", root.iconify)
refresh(initial=True)
root.update()
(HOME / "visible").touch()
root.mainloop()
