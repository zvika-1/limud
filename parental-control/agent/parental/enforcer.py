"""אכיפה. WindowsEnforcer רץ רק בווינדוס; DryRun לבדיקות."""
import subprocess, sys

class DryRunEnforcer:
    def __init__(self): self.log = []
    def lock(self, reason): self.log.append(("lock", reason))
    def warn(self, text): self.log.append(("warn", text))
    def kill(self, exe): self.log.append(("kill", exe))
    def running(self): return []

class WindowsEnforcer:
    def lock(self, reason):
        self.warn(reason)
        subprocess.run(["rundll32.exe", "user32.dll,LockWorkStation"])
    def warn(self, text):
        subprocess.run(["msg", "*", text])
    def kill(self, exe):
        subprocess.run(["taskkill", "/F", "/IM", exe, "/T"], capture_output=True)
    def running(self):
        out = subprocess.run(["tasklist", "/FO", "CSV", "/NH"], capture_output=True, text=True).stdout
        return [l.split('","')[0].strip('"') for l in out.splitlines() if l]
