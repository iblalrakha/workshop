"""Launch a named demo from chat inside the already-open, private desktop."""
from itertools import count
import os
from pathlib import Path
import socket
import socketserver
import subprocess
import sys
from threading import Thread

from desktop import RUNTIME
from office import KIT, WORK, safe

STUDIO = KIT / "studio"
SOCKET = str(RUNTIME / "demo.sock")


def new_folder(name):
    documents = safe(WORK / "Documents")
    for n in count(1):
        folder = documents / (name if n == 1 else f"{name} ({n})")
        try:
            folder.mkdir()
            return folder
        except FileExistsError:
            continue


def start(*args, **kwargs):
    child = subprocess.Popen(args, **kwargs)
    Thread(target=child.wait, daemon=True).start()


class Demo(socketserver.StreamRequestHandler):
    def handle(self):
        # This socket lives under the private desktop directory. Never accept
        # commands, scripts or paths supplied by the client.
        self.connection.settimeout(3)
        try:
            app, _, option = self.rfile.readline(128).decode().strip().partition(" ")
            result = self.launch(app, option)
        except (OSError, ValueError) as error:
            result = f"Unavailable. {error}"
        self.wfile.write(result.encode())

    def launch(self, app, option):
        if app == "open" and option in ("stellarium", "blender", "gimp"):
            start(option)
            return f"Starting {option}."
        if app == "stellarium" and not option:
            start("stellarium", "--full-screen", "yes", "--startup-script", STUDIO / "maidenhead.ssc")
            return "Starting the Maidenhead sky tour."
        if app == "blender" and option in ("", "coral", "mint", "violet"):
            folder = new_folder("Saturn")
            start("blender", "--factory-startup", "--disable-autoexec", "--python",
                  STUDIO / "planet.py", "--", folder, option or "coral")
            self.server.model = folder
            return f"Starting Blender. Look in Documents/{folder.name} for the model and PNG."
        if app == "gimp" and len(option) <= 24 and (not option or option.isprintable()):
            folder = self.server.model
            if not folder or not safe(folder / "Saturn.blend").is_file():
                return "Run the Blender demo first and wait for the model to finish."
            artwork = safe(folder / "Saturn.png")
            if not artwork.is_file():
                return "The model's PNG is missing. Run the Blender demo again."
            # Pass text as data, never as part of the Script-Fu expression.
            out = new_folder("Poster")
            env = dict(os.environ, PLANET=str(artwork), POSTER=str(out / "Saturn.xcf"),
                       VENUE=(option or "Maidenhead").upper())
            start("gimp", "--new-instance", "--no-splash",
                  "--batch", '(load "poster.scm")', env=env, cwd=STUDIO)
            return f"Starting GIMP. Look in Documents/{out.name} for the editable poster."
        return "Choose stellarium, blender [coral|mint|violet] or gimp [town, up to 24 characters]."


def serve():
    # Called by workspace.py. The apps inherit the display, private bus and
    # disposable home, and exit with the rest of the desktop session.
    if Path(SOCKET).is_socket():
        Path(SOCKET).unlink()
    with socketserver.UnixStreamServer(SOCKET, Demo) as server:
        server.model = None
        server.serve_forever()


if __name__ == "__main__":
    try:
        with socket.socket(socket.AF_UNIX) as client:
            client.settimeout(8)
            client.connect(SOCKET)
            client.sendall((" ".join(sys.argv[1:]) + "\n").encode())
            reply = client.recv(1024).decode()
    except OSError:
        raise SystemExit("Open the workshop desktop first and keep its tab open.")
    if not reply.startswith("Starting"):
        raise SystemExit(reply)
    print(reply)
