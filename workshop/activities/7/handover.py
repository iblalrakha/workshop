"""A small, reopenable GNOME window for Jo's note and the two review actions."""
import os
from pathlib import Path
import sys

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
from gi.repository import Adw, Gio, GLib, Gtk

from office import ACCOUNTS, KIT, ROUNDS, WORK, rows, safe
from workspace import APP_ID


def open_file(path):
    # Use the desktop path so Files shows Home → Downloads in its breadcrumbs.
    name = path.relative_to(WORK)
    folder = Path.home() / "Reports" if name.parts[0] in ROUNDS else Path.home()
    visible = folder / name
    if visible.resolve() != safe(path):
        raise ValueError("Check the shortcut in the workshop desktop.")
    Gio.AppInfo.launch_default_for_uri(visible.as_uri(), None)


def button(title, callback):
    widget = Gtk.Button(label=title)
    widget.connect("clicked", lambda _: callback())
    return widget


class Handover(Adw.Application):
    def __init__(self):
        super().__init__(application_id=APP_ID)
        self.marker = self.stage = None

    def do_activate(self):
        if self.get_windows():
            self.get_windows()[0].present()
            return
        self.window = Adw.ApplicationWindow(application=self, title="Handover",
                                            default_width=470, hide_on_close=True)
        header = Adw.HeaderBar()
        header.set_title_widget(Adw.WindowTitle(title="Handover", subtitle="Northbank Learning"))
        view = Adw.ToolbarView()
        view.add_top_bar(header)
        body = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=16,
                       margin_top=16, margin_bottom=20, margin_start=24, margin_end=24)
        view.set_content(body)
        self.window.set_content(view)

        author = Gtk.Box(spacing=12)
        author.append(Adw.Avatar(size=38, text="Jo Morgan", show_initials=True))
        author.append(Gtk.Label(label="Jo Morgan", css_classes=["heading"]))
        author.append(Gtk.Label(label="30 Sep  ·  09:12", xalign=1, hexpand=True,
                                css_classes=["dim-label"]))
        body.append(author)
        subject, text = safe(WORK / "first/Handover.txt").read_text().strip().split("\n\n", 1)
        self.subject = Gtk.Label(label=subject, wrap=True, xalign=0, css_classes=["title-2"])
        self.note = Gtk.Label(label=text, wrap=True, xalign=0)
        body.append(self.subject)
        body.append(self.note)

        links = Gtk.Box(spacing=10, homogeneous=True)
        self.originals = "Inbox" if (Path.home() / "Inbox").exists() else "Downloads"
        self.folder = button(f"Open {self.originals}", self.browse)
        self.book = button("Orders and payments", self.spreadsheet)
        links.append(self.folder)
        links.append(self.book)
        body.append(links)
        self.action = button("Organise and check", self.calculate)
        self.action.add_css_class("suggested-action")
        self.action.add_css_class("pill")
        body.append(self.action)
        self.status = Gtk.Label(label="Fictional files only. No payments or emails are sent.",
                                wrap=True, css_classes=["dim-label", "caption"])
        body.append(self.status)
        self.refresh(initial=True)
        GLib.timeout_add(700, self.refresh)
        self.window.present()
        (Path(os.environ["XDG_RUNTIME_DIR"]) / "visible").touch()

    def browse(self):
        if self.stage:
            open_file(WORK / self.stage / "By supplier")
        else:
            open_file(WORK / self.originals)

    def spreadsheet(self):
        open_file(WORK / self.stage / "Review.xlsx" if self.stage else ACCOUNTS)

    def calculate(self):
        if self.stage == "Update":
            open_file(WORK / "First/Review.xlsx")
            return
        self.action.set_sensitive(False)
        self.status.set_label("Checking the files…")
        phase = "Update" if self.stage else "First"
        commands = [[sys.executable, str(KIT / "office.py"), phase]]
        if self.stage:
            commands.insert(0, ["node", str(KIT.parents[1] / "practice.mjs"), "next", "7"])

        def step(proc=None, result=None):
            try:
                if proc:
                    proc.wait_check_finish(result)
                if commands:
                    child = Gio.Subprocess.new(commands.pop(0), Gio.SubprocessFlags.NONE)
                    child.wait_check_async(None, step)
                    return
                self.refresh()
            except GLib.Error:
                self.status.set_label("Keep this tab open and ask Codex to check the files.")
            self.action.set_sensitive(True)
        step()

    def refresh(self, initial=False):
        # Also pick up reports produced by Codex while the window is closed.
        for stage in ROUNDS:
            report = safe(WORK / stage)
            summary = safe(report / "Summary.txt")
            if not summary.is_file():
                continue
            link = Path.home() / "Reports" / stage
            if not link.exists():
                link.symlink_to(report)
            modified = summary.stat().st_mtime_ns
            if (stage, modified) == (self.stage, self.marker) or (stage == "First" and self.stage == "Update"):
                continue
            self.stage, self.marker = stage, modified
            count = len(rows(report / "Exceptions.csv"))
            self.subject.set_label(f"{stage} review · {count} files to check")
            self.note.set_label(summary.read_text().split("\n\n", 1)[1].strip())
            self.note.add_css_class("monospace")
            self.folder.set_label("Supplier folders")
            self.book.set_label("Open spreadsheet")
            self.action.set_label("Include the late update" if stage == "First" else "Compare with first report")
            self.status.set_label("Find both reviews in Files → Reports." if stage == "Update"
                                  else "Check a flagged invoice against the original before continuing.")
            if not initial:
                self.spreadsheet()
        return True


if __name__ == "__main__":
    Handover().run()
