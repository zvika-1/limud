"""Browse and transfer files / gallery."""
from __future__ import annotations

import posixpath
import re
from dataclasses import dataclass

from .adb import Adb

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".mp4", ".mkv"}
ROOT = "/sdcard"


@dataclass(frozen=True)
class Entry:
    name: str
    is_dir: bool
    size: int
    path: str


_LS = re.compile(r"^([-dl])\S+\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+(.+)$")


def parse_ls(output: str, directory: str) -> list[Entry]:
    entries = []
    for line in output.splitlines():
        m = _LS.match(line.strip())
        if not m:
            continue
        kind, size, name = m.groups()
        if name in (".", ".."):
            continue
        if kind == "l":
            name = name.split(" -> ")[0]
        entries.append(Entry(name, kind in "dl", int(size), posixpath.join(directory, name)))
    entries.sort(key=lambda e: (not e.is_dir, e.name.lower()))
    return entries


def list_dir(adb: Adb, directory: str = ROOT) -> list[Entry]:
    out = adb.shell(f'ls -la "{directory}/"')
    return parse_ls(out, directory.rstrip("/") or "/")


def gallery(adb: Adb, directory: str = ROOT + "/DCIM/Camera") -> list[Entry]:
    return [e for e in list_dir(adb, directory)
            if not e.is_dir and posixpath.splitext(e.name.lower())[1] in IMAGE_EXT]


def download(adb: Adb, remote: str, local_dir: str) -> str:
    return adb.pull(remote, local_dir)


def upload(adb: Adb, local: str, remote_dir: str = ROOT + "/Download") -> str:
    return adb.push(local, remote_dir)
