"""Thin wrapper around the `adb` command line tool."""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

Runner = Callable[[list[str]], "subprocess.CompletedProcess[str]"]


class AdbError(RuntimeError):
    pass


@dataclass
class Device:
    serial: str
    state: str
    model: str = ""

    @property
    def is_wireless(self) -> bool:
        return ":" in self.serial

    @property
    def label(self) -> str:
        kind = "Wi-Fi" if self.is_wireless else "USB"
        return f"{self.model or self.serial} ({kind})"


def find_tool(name: str, extra_dirs: tuple[str, ...] = ()) -> Optional[str]:
    """Locate adb/scrcpy on PATH or in ./tools next to the app (Windows bundle)."""
    exe = name + (".exe" if os.name == "nt" else "")
    dirs = extra_dirs + (str(Path(__file__).resolve().parent.parent / "tools"),)
    if getattr(sys, "frozen", False):
        dirs = (str(Path(sys.executable).parent / "tools"),) + dirs
    for d in dirs:
        p = Path(d) / exe
        if p.exists():
            return str(p)
    return shutil.which(name)


def default_runner(args: list[str]) -> "subprocess.CompletedProcess[str]":
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # no console flash on Windows
    return subprocess.run(args, capture_output=True, text=True, timeout=60,
                          encoding="utf-8", errors="replace", creationflags=flags)


def parse_devices(output: str) -> list[Device]:
    devices = []
    for line in output.splitlines()[1:]:
        line = line.strip()
        if not line:
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        m = re.search(r"model:(\S+)", line)
        devices.append(Device(parts[0], parts[1], m.group(1).replace("_", " ") if m else ""))
    return devices


class Adb:
    def __init__(self, adb_path: str = "adb", serial: Optional[str] = None,
                 runner: Runner = default_runner):
        self.adb_path = adb_path
        self.serial = serial
        self._run = runner

    def _cmd(self, *args: str) -> list[str]:
        base = [self.adb_path]
        if self.serial:
            base += ["-s", self.serial]
        return base + list(args)

    def run(self, *args: str, check: bool = True) -> str:
        res = self._run(self._cmd(*args))
        if check and res.returncode != 0:
            raise AdbError((res.stderr or res.stdout).strip() or f"adb failed: {args}")
        return res.stdout

    def shell(self, command: str) -> str:
        return self.run("shell", command)

    def devices(self) -> list[Device]:
        return parse_devices(self._run([self.adb_path, "devices", "-l"]).stdout)

    # --- wireless (Wi-Fi) connection; Bluetooth cannot carry adb ---
    def pair(self, host_port: str, code: str) -> str:
        return self.run("pair", host_port, code)

    def connect(self, host_port: str) -> str:
        out = self._run([self.adb_path, "connect", host_port])
        text = (out.stdout + out.stderr).strip()
        if "connected" not in text.lower() or "unable" in text.lower() or "failed" in text.lower():
            raise AdbError(text)
        return text

    def enable_tcpip(self, port: int = 5555) -> str:
        return self.run("tcpip", str(port))

    def device_ip(self) -> Optional[str]:
        out = self.shell("ip -f inet addr show wlan0")
        m = re.search(r"inet (\d+\.\d+\.\d+\.\d+)", out)
        return m.group(1) if m else None

    # --- input ---
    def tap(self, x: int, y: int) -> None:
        self.shell(f"input tap {x} {y}")

    def key(self, keycode: str) -> None:
        self.shell(f"input keyevent {keycode}")

    def text(self, s: str) -> None:
        escaped = s.replace("\\", "\\\\").replace(" ", "%s")
        escaped = re.sub(r"([&|;<>()$`\"'*?#~{}\[\]!])", r"\\\1", escaped)
        self.shell(f"input text '{escaped}'")

    # --- files ---
    def push(self, local: str, remote: str) -> str:
        return self.run("push", local, remote)

    def pull(self, remote: str, local: str) -> str:
        return self.run("pull", remote, local)
