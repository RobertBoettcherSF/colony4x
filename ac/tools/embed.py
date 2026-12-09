#!/usr/bin/env python3
"""Embed ac.wasm into one HTML file and write the D-005 stamp.

Stamp: vMAJOR.MINOR bYYYYMMDD-HHMM <short-sha>[+]   (from hunter-swarm)
The clock is Europe/Berlin. A trailing + means the source tree was dirty.
ac/index.html, ac/version.txt and ac/obj/ are build products and do not count.
usage: embed.py ac.wasm web/template.html index.html version.txt
"""
import base64
import datetime
import subprocess
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

VERSION = "v0.30.1-play"
wasm_path, template_path, html_path, version_path = sys.argv[1:5]
ac_dir = Path(__file__).resolve().parent.parent

def dirty():
    out = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all", "."], cwd=ac_dir, text=True)
    for line in out.splitlines():
        path = line[3:].strip()
        if path.endswith(("ac/index.html", "ac/version.txt")) or "ac/obj/" in path:
            continue
        return True
    return False

sha = subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=ac_dir, text=True).strip()
if dirty():
    sha += "+"
when = datetime.datetime.now(ZoneInfo("Europe/Berlin")).strftime("%Y%m%d-%H%M")
stamp = f"{VERSION} b{when} {sha}"

html = Path(template_path).read_text(encoding="utf-8")
wasm = Path(wasm_path).read_bytes()
html = html.replace("__WASM_BASE64__", base64.b64encode(wasm).decode("ascii"))
html = html.replace("__STAMP__", stamp)
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ac_dir, text=True).strip()
html = html.replace("__COMMIT__", commit)
planet = Path(template_path).with_name("planet.webp").read_bytes()
html = html.replace("__PLANET_WEBP__", base64.b64encode(planet).decode("ascii"))
if "__WASM_BASE64__" in html or "__STAMP__" in html or "__COMMIT__" in html or "__PLANET_WEBP__" in html:
    raise SystemExit("template placeholders left unreplaced")
Path(html_path).write_text(html, encoding="utf-8")
Path(version_path).write_text(stamp + "\n", encoding="utf-8")
print(f"Built {html_path} ({len(wasm)} bytes of WebAssembly), {stamp}")
