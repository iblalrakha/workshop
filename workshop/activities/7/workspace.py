"""Start Ubuntu's desktop in the disposable home made by desktop.py."""
import os
from pathlib import Path
import subprocess
import sys
from threading import Thread

from gi.repository import Gio, GLib

from demo import serve
from office import WORK, intake, safe


HOME = Path.home()
APP_ID = "org.northbank.Handover"


def configure_home():
    # Keep desktop preferences private while sharing the actual files with Codex.
    config = HOME / ".config"
    (config / "gtk-3.0").mkdir(parents=True, exist_ok=True)
    dirs = {"DESKTOP": "Desktop", "DOWNLOAD": "Downloads", "DOCUMENTS": "Documents"}
    for folder in dirs.values():
        (HOME / folder).symlink_to(safe(WORK / folder))
    (HOME / "Reports").mkdir()
    if "/" not in intake()[0]["File"]:
        (HOME / "Inbox").symlink_to(safe(WORK / "Inbox"))
    (config / "user-dirs.dirs").write_text("".join(
        f'XDG_{key}_DIR="$HOME/{folder}"\n' for key, folder in dirs.items()))
    (config / "gtk-3.0/bookmarks").write_text(
        f"{HOME.as_uri()}/Desktop Desktop\n{HOME.as_uri()}/Reports Reports\n"
        f"{HOME.as_uri()}/Documents/Accounts Accounts\n")
    (config / "mimeapps.list").write_text("""[Default Applications]
inode/directory=org.gnome.Nautilus.desktop
x-scheme-handler/http=firefox.desktop
x-scheme-handler/https=firefox.desktop
text/html=firefox.desktop
text/plain=org.gnome.TextEditor.desktop
text/csv=org.gnumeric.gnumeric.desktop
application/vnd.openxmlformats-officedocument.spreadsheetml.sheet=org.gnumeric.gnumeric.desktop
""")
    apps = HOME / ".local/share/applications"
    apps.mkdir(parents=True)
    (apps / f"{APP_ID}.desktop").write_text(f"""[Desktop Entry]
Type=Application
Name=Handover
Icon=mail-app
Exec="{sys.executable}" "{Path(__file__).with_name('handover.py')}"
Categories=Office;
""")
    # A private VNC session has no display manager or login screen.
    shell = HOME / ".local/share/gnome-shell"
    shell.mkdir(exist_ok=True)
    (shell / "lock-warning-shown").touch()

    # Yaru otherwise uses the same plain document icon for CSVs and notes.
    for size in ("48x48", "256x256"):
        icons = HOME / ".local/share/icons/Yaru" / size / "mimetypes"
        icons.mkdir(parents=True)
        (icons / "text-csv.png").symlink_to(
            Path("/usr/share/icons/Yaru") / size / "mimetypes/x-office-spreadsheet.png")

    # Leave some loose papers on the other side of the handover. These are
    # initial GNOME icon positions only, so people can drag things around.
    for name, position in (("Friday list.txt", "120,70"), ("To file", "238,232"),
                           ("Open day rota FINAL.csv", "124,475")):
        item = Gio.File.new_for_path(str(HOME / "Desktop" / name))
        try:
            item.set_attribute_string("metadata::nautilus-icon-position", position,
                                      Gio.FileQueryInfoFlags.NONE, None)
        except GLib.Error:
            pass  # GNOME's normal layout also works without GVfs metadata.


def configure_gnome():
    settings = {
        "shell": {
            "favorite-apps": ["org.gnome.Nautilus.desktop", "firefox.desktop", f"{APP_ID}.desktop",
                              "org.gnumeric.gnumeric.desktop", "org.gnome.TextEditor.desktop",
                              "org.gnome.Calculator.desktop", "org.stellarium.Stellarium.desktop",
                              "blender.desktop", "gimp.desktop"],
            "welcome-dialog-last-shown-version": "46",
        },
        "desktop.background": {"picture-uri": "file:///usr/share/backgrounds/warty-final-ubuntu.png"},
        "desktop.interface": {"gtk-theme": "Yaru", "icon-theme": "Yaru", "cursor-theme": "Yaru",
                              "font-name": "Ubuntu Sans 11", "enable-animations": False,
                              "enable-hot-corners": False},
        "desktop.wm.preferences": {"button-layout": ":minimize,maximize,close"},
        "mutter": {"center-new-windows": True},
        "nautilus.icon-view": {"default-zoom-level": "small-plus"},
        "shell.extensions.ding": {"show-trash": False, "start-corner": "top-right"},
        "shell.extensions.dash-to-dock": {
            "dock-position": "BOTTOM", "dock-fixed": True, "extend-height": True,
            "disable-overview-on-startup": True,
            "show-apps-at-top": True, "dash-max-icon-size": 44,
            "click-action": "focus-minimize-or-previews",
        },
    }
    for schema, preferences in settings.items():
        group = Gio.Settings.new("org.gnome." + schema)
        for key, value in preferences.items():
            group[key] = value
    Gio.Settings.sync()


if __name__ == "__main__":
    # The container has no system bus. Keep GNOME's requests on its private bus.
    os.environ["DBUS_SYSTEM_BUS_ADDRESS"] = os.environ["DBUS_SESSION_BUS_ADDRESS"]
    configure_home()
    configure_gnome()
    subprocess.Popen(["/usr/libexec/gsd-xsettings"])
    shell = subprocess.Popen(["gnome-shell", "--x11", "--mode=ubuntu", "--sm-disable"])
    subprocess.run(["gdbus", "wait", "--session", "--timeout", "15", "com.rastersoft.ding"],
                   check=True)
    Thread(target=serve, daemon=True).start()
    subprocess.Popen([sys.executable, str(Path(__file__).with_name("handover.py"))])
    sys.exit(shell.wait())
