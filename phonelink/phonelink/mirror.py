"""Screen mirroring + mouse/keyboard control via scrcpy (USB or Wi-Fi)."""
from __future__ import annotations

import subprocess
from typing import Optional


def build_command(scrcpy: str, serial: Optional[str] = None, max_size: int = 1280,
                  bitrate: str = "8M", max_fps: int = 60, turn_screen_off: bool = False,
                  stay_awake: bool = True, audio: bool = True, record: Optional[str] = None,
                  window_title: str = "PhoneLink") -> list[str]:
    cmd = [scrcpy]
    if serial:
        cmd += ["-s", serial]
    cmd += ["--max-size", str(max_size), "--video-bit-rate", bitrate,
            "--max-fps", str(max_fps), "--window-title", window_title]
    if turn_screen_off:
        cmd.append("--turn-screen-off")
    if stay_awake:
        cmd.append("--stay-awake")
    if not audio:
        cmd.append("--no-audio")
    if record:
        cmd += ["--record", record]
    return cmd


class MirrorSession:
    def __init__(self, cmd: list[str]):
        self.cmd = cmd
        self.proc: Optional[subprocess.Popen] = None

    def start(self) -> None:
        if self.running:
            return
        self.proc = subprocess.Popen(self.cmd, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))

    @property
    def running(self) -> bool:
        return self.proc is not None and self.proc.poll() is None

    def stop(self) -> None:
        if self.running:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
