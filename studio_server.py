#!/usr/bin/env python3
"""
Lightweight local server for Universal Insta Studio.
Serves index.html and provides /api/version, /api/git-status, and /api/git-pull
for one-click Pull & Reload and automatic browser reload on repo updates.
"""
import http.server
import json
import os
import socketserver
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8181"))


def run_git(args):
    try:
        res = subprocess.run(
            ["git", *args],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            timeout=20,
        )
        return res.returncode, res.stdout.strip(), res.stderr.strip()
    except Exception as exc:
        return 1, "", str(exc)


def get_version_info():
    index_path = ROOT / "index.html"
    mtime = index_path.stat().st_mtime if index_path.exists() else 0
    _, commit, _ = run_git(["rev-parse", "--short", "HEAD"])
    return {"mtime": mtime, "commit": commit or "local"}


class StudioHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/api/version":
            return self._send_json(get_version_info())
        if self.path.split("?")[0] == "/api/git-status":
            _, branch, _ = run_git(["rev-parse", "--abbrev-ref", "HEAD"])
            _, commit, _ = run_git(["rev-parse", "--short", "HEAD"])
            _, status, _ = run_git(["status", "--porcelain"])
            return self._send_json({
                "ok": True,
                "branch": branch or "main",
                "commit": commit or "local",
                "dirty": bool(status),
            })
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] == "/api/git-pull":
            before_info = get_version_info()
            code, out, err = run_git(["pull", "--rebase", "--autostash", "origin", "main"])
            after_info = get_version_info()
            return self._send_json({
                "ok": code == 0,
                "updated": before_info != after_info,
                "commit": after_info["commit"],
                "output": (out + "\n" + err).strip(),
            }, status=200 if code == 0 else 500)
        return self._send_json({"error": "Not found"}, status=404)

    def log_message(self, format, *args):
        pass


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), StudioHandler) as httpd:
        print(f"Universal Insta Studio running at http://localhost:{PORT}/index.html")
        httpd.serve_forever()
