"""One loopback gateway per Codespace. Start a private X session only on demand."""
import asyncio
import errno
import fcntl
import os
from pathlib import Path
import re
import secrets
import signal
import shutil
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RUNTIME = ROOT / ".workshop-local/desktop"
PORT = 6080
LOCAL = f"http://127.0.0.1:{PORT}"
CLIENT = Path(os.environ.get("NOVNC_ROOT", "/usr/share/novnc"))
READY = RUNTIME / "ready"
TICKET = RUNTIME / "ticket"
DISPLAY = ":71"


def origin():
    if os.environ.get("CODESPACES") != "true":
        return LOCAL
    name = os.environ.get("CODESPACE_NAME", "")
    domain = os.environ.get("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", "")
    if not re.fullmatch(r"[a-zA-Z0-9-]+", name) or not re.fullmatch(r"[a-zA-Z0-9.-]+", domain):
        raise SystemExit("Codespace link unavailable. Ask for help with the private desktop.")
    return f"https://{name}-{PORT}.{domain}"


def lock():
    if RUNTIME.resolve() != RUNTIME:
        raise SystemExit("Unexpected link in workshop storage.")
    RUNTIME.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(RUNTIME / "lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return fd
    except BlockingIOError:
        os.close(fd)
        return None


def start():
    fd = lock()
    if fd is not None:
        READY.unlink(missing_ok=True)
        with open(RUNTIME / "service.log", "w", opener=lambda p, f: os.open(p, f | os.O_NOFOLLOW, 0o600)) as log:
            child = subprocess.Popen([sys.executable, __file__, "serve", str(fd)], cwd=ROOT,
                                     stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                                     start_new_session=True, pass_fds=(fd,))
        os.close(fd)
    for _ in range(100):
        if READY.is_file() and not READY.is_symlink():
            return READY.read_text()
        if fd is not None and child.poll() is not None:
            break
        time.sleep(.1)
    raise SystemExit("Desktop unavailable. Keep this Codespace and ask Troubleshoot for exercise 7.")


class Desktop:
    def __init__(self):
        self.x = self.ui = self.home = None
        self.guard = asyncio.Lock()

    def close(self):
        for proc in (self.ui, self.x):
            if proc and proc.poll() is None:
                os.killpg(proc.pid, signal.SIGTERM)
                try:
                    proc.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    os.killpg(proc.pid, signal.SIGKILL)
                    proc.wait()
        if self.home:
            # The document portal can briefly leave a closing FUSE mount at
            # .run/doc after its session bus exits.
            for attempt in range(10):
                try:
                    self.home.cleanup()
                    break
                except OSError as error:
                    if error.errno not in (errno.EBUSY, errno.ENOTCONN, errno.ECONNABORTED) or attempt == 9:
                        raise
                    time.sleep(.1)
        self.x = self.ui = self.home = None

    async def connect(self):
        async with self.guard:
            if not (self.x and self.ui and self.x.poll() is None and self.ui.poll() is None):
                self.close()
                self.home = tempfile.TemporaryDirectory(prefix="northbank-")
                home = Path(self.home.name)
                runtime = home / ".run"
                runtime.mkdir(mode=0o700)
                self.socket = str(runtime / "vnc")
                # No GitHub, agent or shell credentials in the desktop environment.
                env = dict(PATH=os.environ["PATH"], HOME=str(home), DISPLAY=DISPLAY,
                           XAUTHORITY=str(home / ".Xauthority"), LANG="C.UTF-8",
                           XDG_RUNTIME_DIR=str(runtime), PYTHONDONTWRITEBYTECODE="1",
                           XDG_SESSION_TYPE="x11", XDG_CURRENT_DESKTOP="ubuntu:GNOME",
                           GNOME_SHELL_SESSION_MODE="ubuntu", LIBGL_ALWAYS_SOFTWARE="1",
                           GSK_RENDERER="cairo")
                subprocess.run(["xauth", "-q"], input=f"add {DISPLAY} . {secrets.token_hex(16)}\n",
                               text=True, env=env, check=True)
                self.x = subprocess.Popen([
                    "Xtigervnc", DISPLAY, "-geometry", "1280x768", "-depth", "24",
                    "-auth", env["XAUTHORITY"], "-nolisten", "tcp", "-localhost",
                    "-rfbport", "-1", "-rfbunixpath", self.socket, "-SecurityTypes", "None",
                    "-AcceptCutText=0", "-SendCutText=0", "-AcceptSetDesktopSize=1",
                    "-MaxDisconnectionTime", "600", "-desktop", "Northbank Learning",
                ], env=env, start_new_session=True)
                try:
                    for _ in range(150):
                        if self.x.poll() is not None:
                            raise RuntimeError("The desktop display is unavailable.")
                        if Path(self.socket).is_socket():
                            break
                        await asyncio.sleep(.05)
                    self.ui = subprocess.Popen(
                        ["dbus-run-session", "--", sys.executable, str(HERE / "workspace.py")],
                        cwd=ROOT / "my-work/7", env=env, start_new_session=True)
                    for _ in range(400):
                        if self.ui.poll() is not None:
                            break
                        if (runtime / "visible").exists():
                            return await asyncio.open_unix_connection(self.socket)
                        await asyncio.sleep(.05)
                    raise RuntimeError("The desktop could not open the handover.")
                except BaseException:
                    self.close()
                    raise
            return await asyncio.open_unix_connection(self.socket)


async def bridge(ws, reader, writer):
    from aiohttp import WSMsgType

    async def send():
        while data := await reader.read(65536):
            await ws.send_bytes(data)

    async def receive():
        async for msg in ws:
            if msg.type != WSMsgType.BINARY:
                break
            writer.write(msg.data)
            await writer.drain()

    tasks = [asyncio.create_task(send()), asyncio.create_task(receive())]
    try:
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        for task in tasks:
            task.cancel()
        writer.close()
        await asyncio.gather(*tasks, return_exceptions=True)
        await ws.close()


def invitation():
    # Private port sign-in can discard a fragment. Send a short-lived, single-use
    # ticket through that redirect, never the key for the desktop itself.
    start()
    ticket = secrets.token_hex(24)
    with tempfile.NamedTemporaryFile(mode="w", dir=RUNTIME, delete=False) as f:
        f.write(ticket)
    os.replace(f.name, TICKET)
    return origin() + "/open/" + ticket


async def serve():
    from aiohttp import web
    # GitHub rewrites the browser Origin to https://localhost:<port> for private tunnels.
    allowed = {origin(), LOCAL, f"http://localhost:{PORT}", f"https://localhost:{PORT}"}
    key = secrets.token_urlsafe(32)
    desktop = Desktop()

    async def enter(request):
        if not TICKET.is_symlink() and TICKET.is_file() and time.time() - TICKET.stat().st_mtime < 600:
            if secrets.compare_digest(request.match_info["ticket"].encode(), TICKET.read_bytes()):
                TICKET.unlink()
                raise web.HTTPFound("/#" + key, headers={
                    "Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
        raise web.HTTPFound("/")

    async def page(request):
        return web.FileResponse(HERE / "desktop.html", headers={
            "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'; "
            "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; connect-src 'self' " +
            " ".join(url.replace("http", "ws", 1) for url in allowed),
        })

    async def socket(request):
        if request.headers.get("Origin") not in allowed:
            print("Rejected a non-workshop origin.", flush=True)
            raise web.HTTPForbidden()
        ws = web.WebSocketResponse(heartbeat=25, compress=False, max_msg_size=65536)
        await ws.prepare(request)
        try:
            # The session key stays out of HTTP paths, referrers and access logs.
            token = await ws.receive_str(timeout=8)
            if not secrets.compare_digest(token.encode(), key.encode()):
                print("Invalid desktop invitation.", flush=True)
                return ws
            if not (ROOT / "my-work/7/Desktop").is_dir():
                return ws
            print("Opening the workshop desktop.", flush=True)
            await bridge(ws, *await desktop.connect())
        finally:
            await ws.close()
        return ws

    if not (CLIENT / "core/rfb.js").is_file():
        raise RuntimeError("Desktop packages missing. Rebuild the workshop container.")
    app = web.Application()
    app.router.add_get("/open/{ticket}", enter, allow_head=False)
    app.router.add_get("/", page)
    app.router.add_get("/screen", socket)
    for path in ("core", "vendor"):
        app.router.add_static("/" + path, CLIENT / path)
    runner = web.AppRunner(app, access_log=None, shutdown_timeout=2)
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", PORT).start()
    stop = asyncio.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        asyncio.get_running_loop().add_signal_handler(sig, stop.set)
    temp = RUNTIME / f"ready-{os.getpid()}"
    with temp.open("x") as pending:
        pending.write("ready")
    temp.replace(READY)
    try:
        await stop.wait()
    finally:
        READY.unlink(missing_ok=True)
        desktop.close()
        await runner.cleanup()


if __name__ == "__main__":
    os.umask(0o077)
    mode = sys.argv[1]
    if mode == "serve":
        # Keep the inherited lock open for the full server lifetime.
        os.set_inheritable(int(sys.argv[2]), False)
        asyncio.run(serve())
    elif mode == "standby":
        try:
            start()
        except (SystemExit, OSError):
            print("Desktop not ready. Exercises 1 to 6 are still available.")
    elif mode == "open":
        needed = ["Xtigervnc", "xauth", "dbus-run-session", "gnome-shell", "nautilus",
                  "gnumeric", "gnome-text-editor", "/usr/libexec/gsd-xsettings"]
        if not all(shutil.which(tool) for tool in needed):
            raise SystemExit("Desktop packages are missing. Ask Troubleshoot about this Codespace.")
        subprocess.run(["node", "workshop/practice.mjs", "start", "7"], cwd=ROOT,
                       check=True, stdout=subprocess.DEVNULL)
        print(invitation())
