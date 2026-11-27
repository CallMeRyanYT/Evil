#!/usr/bin/env python3
"""E.V.I.L. Vercel Serverless API Entrypoint (Python 3 stdlib, zero external deps)."""
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote
from xml.sax.saxutils import escape as esc_xml
import json, os, shutil, subprocess, sys, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if os.path.join(ROOT, "runtime") not in sys.path:
    sys.path.insert(0, os.path.join(ROOT, "runtime"))

import polyglot_vm as vm

EXTRA_FILES = {"python": ["api/index.py"]}
TOOLS = {
    "bash": shutil.which("bash"),
    "perl": shutil.which("perl"),
    "awk": shutil.which("gawk") or shutil.which("awk"),
    "sed": shutil.which("sed"),
}
WASM_CACHE = None


def lang_bytes(entry):
    total = 0
    for rel in [entry["path"]] + EXTRA_FILES.get(entry["id"], []):
        fp = os.path.join(ROOT, rel)
        if os.path.exists(fp):
            total += os.path.getsize(fp)
    return total


def runtime_matrix():
    return [
        {"id": "python", "language": "Python", "available": True, "mode": "native", "detail": f"Vercel Python {sys.version.split()[0]}"},
        {"id": "shell", "language": "Shell", "available": bool(TOOLS["bash"]), "mode": "native" if TOOLS["bash"] else "vm", "detail": TOOLS["bash"] or "VM fallback"},
        {"id": "perl", "language": "Perl", "available": bool(TOOLS["perl"]), "mode": "native" if TOOLS["perl"] else "vm", "detail": TOOLS["perl"] or "VM fallback"},
        {"id": "awk", "language": "Awk", "available": bool(TOOLS["awk"]), "mode": "native" if TOOLS["awk"] else "vm", "detail": TOOLS["awk"] or "VM fallback"},
        {"id": "sed", "language": "sed", "available": bool(TOOLS["sed"]), "mode": "native" if TOOLS["sed"] else "vm", "detail": TOOLS["sed"] or "VM fallback"},
        {"id": "typescript", "language": "TypeScript", "available": False, "mode": "vm", "detail": "Local Node / Serverless VM"},
        {"id": "rust", "language": "Rust", "available": False, "mode": "vm", "detail": "Local rustc / Serverless VM"},
        {"id": "c", "language": "C", "available": False, "mode": "vm", "detail": "Local C / Serverless VM"},
        {"id": "cpp", "language": "C++", "available": False, "mode": "vm", "detail": "Local C++ / Serverless VM"},
        {"id": "csharp", "language": "C#", "available": False, "mode": "vm", "detail": "Local .NET / Serverless VM"},
        {"id": "fsharp", "language": "F#", "available": False, "mode": "vm", "detail": "Local .NET / Serverless VM"},
        {"id": "vbnet", "language": "Visual Basic .NET", "available": False, "mode": "vm", "detail": "Local .NET / Serverless VM"},
        {"id": "java", "language": "Java", "available": False, "mode": "vm", "detail": "Local JVM / Serverless VM"},
        {"id": "powershell", "language": "PowerShell", "available": False, "mode": "vm", "detail": "Local PowerShell / Serverless VM"},
        {"id": "batchfile", "language": "Batchfile", "available": False, "mode": "vm", "detail": "Local cmd.exe / Serverless VM"},
        {"id": "vbscript", "language": "VBScript", "available": False, "mode": "vm", "detail": "Local WSH / Serverless VM"},
    ]


def run_curse(lang_id, seed, wave):
    t0 = time.perf_counter()
    s, w = str(seed), str(wave)
    try:
        raw = None
        if lang_id == "shell" and TOOLS["bash"]:
            raw = subprocess.check_output([TOOLS["bash"], os.path.join(ROOT, "native/shell/evil_pipe.sh"), s, w], timeout=3).decode()
        elif lang_id == "perl" and TOOLS["perl"]:
            raw = subprocess.check_output([TOOLS["perl"], os.path.join(ROOT, "native/perl/evil_regex.pl"), s, w], timeout=3).decode()
        elif lang_id == "awk" and TOOLS["awk"]:
            raw = subprocess.check_output([TOOLS["awk"], "-v", f"seed={s}", "-v", f"wave={w}", "-f", os.path.join(ROOT, "native/awk/evil_split.awk")], timeout=3).decode()
        elif lang_id == "sed" and TOOLS["sed"]:
            raw = subprocess.check_output([TOOLS["sed"], "-E", "-f", os.path.join(ROOT, "native/sed/evil_mangle.sed")], input=f"{s}:{w}:HOPE AND SHIELD CANNOT ESCAPE MERCY\n".encode(), timeout=3).decode()
        if raw:
            line = next((l for l in reversed(raw.splitlines()) if l.strip().startswith("{")), raw)
            parsed = json.loads(line)
            parsed["elapsedMs"] = round((time.perf_counter() - t0) * 1000, 2)
            return parsed
    except Exception:
        pass
    return vm.eval_curse(lang_id, seed, wave)


def dispatch_request(raw_path):
    global WASM_CACHE
    parsed = urlparse(raw_path)
    qs = parse_qs(parsed.query)
    if "__path" in qs and qs["__path"]:
        sub = "/" + qs["__path"][0].lstrip("/")
    else:
        sub = parsed.path
        if sub.startswith("/api/"):
            sub = sub[4:]
        elif sub == "/api":
            sub = "/"

    if sub == "/bootstrap":
        items = [dict(m, bytes=lang_bytes(m)) for m in vm.MANIFEST]
        payload = {"totalLanguages": len(items), "totalBytes": sum(i["bytes"] for i in items), "nativeRuntimes": runtime_matrix(), "languages": items, "hosting": "vercel"}
        return 200, "application/json; charset=utf-8", json.dumps(payload).encode("utf-8")

    if sub.startswith("/curse/"):
        lid = unquote(sub[len("/curse/"):])
        seed = int((qs.get("seed") or ["1337"])[0])
        wave = max(1, int((qs.get("wave") or ["1"])[0]))
        return 200, "application/json; charset=utf-8", json.dumps(run_curse(lid, seed, wave)).encode("utf-8")

    if sub.startswith("/source/"):
        lid = unquote(sub[len("/source/"):])
        entry = vm.BY_ID.get(lid)
        if not entry:
            return 404, "text/plain; charset=utf-8", b"Not found"
        src = open(os.path.join(ROOT, entry["path"]), encoding="utf-8").read()
        payload = dict(entry, bytes=lang_bytes(entry), source=src)
        return 200, "application/json; charset=utf-8", json.dumps(payload).encode("utf-8")

    if sub == "/codex.xml":
        rows = "".join(
            f'<lang id="{esc_xml(m["id"])}" index="{m["index"]}" name="{esc_xml(m["language"])}" tier="{m["tier"]}" color="{m["color"]}" bytes="{lang_bytes(m)}" curse="{esc_xml(m["curseName"])}" mechanic="{m["mechanic"]}" path="{esc_xml(m["path"])}"/>'
            for m in vm.MANIFEST
        )
        xml = f'<?xml version="1.0" encoding="UTF-8"?><evilCodex total="{len(vm.MANIFEST)}">{rows}</evilCodex>'
        return 200, "application/xml; charset=utf-8", xml.encode("utf-8")

    if sub == "/wasm":
        if WASM_CACHE is None:
            WASM_CACHE = vm.build_wasm_from_wat()
        return 200, "application/wasm", WASM_CACHE

    if sub == "/bench":
        ids = ["python", "shell", "perl", "awk", "sed", "brainfuck", "befunge", "forth", "postscript", "gcode", "plpgsql", "plsql", "common_lisp", "prolog", "freebasic", "scss", "handlebars", "rust", "c", "cpp", "csharp", "java"]
        results = [run_curse(i, 666, 3) for i in ids]
        return 200, "application/json; charset=utf-8", json.dumps({"count": len(results), "results": results}).encode("utf-8")

    return 404, "application/json; charset=utf-8", b'{"error":"Unknown E.V.I.L. API route"}'


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            code, ctype, body = dispatch_request(self.path)
        except Exception as exc:
            code, ctype, body = 500, "application/json; charset=utf-8", json.dumps({"error": str(exc)}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        return
