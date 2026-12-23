#!/usr/bin/env python3
"""טיימרים - רשימת טיימרים עם ספירה לאחור, תצוגה דיגיטלית/אנלוגית ופעולות בסיום."""
import array
import json
import math
import os
import random
import subprocess
import sys
import tempfile
import threading
import time
import tkinter as tk
import uuid
import wave
from tkinter import filedialog, messagebox

CONFIG_PATH = os.path.join(os.path.expanduser("~"), ".simple_timer.json")
FONT = "Segoe UI" if sys.platform.startswith("win") else "DejaVu Sans"

THEMES = {
    "light": dict(bg="#f3f3f3", card="#ffffff", fg="#1a1a1a", muted="#7a7a7a", line="#dcdcdc",
                  btn="#e6e6e6", btn_hover="#d6d6d6", accent="#0067c0", accent_hover="#1a78cf",
                  danger="#c42b1c", input="#ffffff", face="#ffffff"),
    "dark": dict(bg="#202020", card="#2b2b2b", fg="#f1f1f1", muted="#a0a0a0", line="#444444",
                 btn="#3a3a3a", btn_hover="#4a4a4a", accent="#4cc2ff", accent_hover="#6fd0ff",
                 danger="#ff6b5e", input="#333333", face="#2b2b2b"),
}
QUICK = [("דקה", 60), ("5 דק׳", 300), ("10 דק׳", 600), ("15 דק׳", 900), ("30 דק׳", 1800), ("שעה", 3600)]

DEFAULT_FINISH = {"popup": True, "sound": False, "sound_preset": "", "sound_file": "", "open": False, "open_path": "",
                  "repeat": False, "snooze": False, "snooze_min": 5}


def new_timer(name="טיימר", duration=900):
    return {"id": uuid.uuid4().hex, "name": name, "duration": duration, "mode": "digital",
            "on_finish": {**DEFAULT_FINISH, "sound_preset": "calm"}}


def load_config():
    cfg = {"theme": "light", "topmost": False, "zoom": 1.0, "geometry": "900x640", "timers": []}
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            cfg.update(json.load(f))
    except (OSError, ValueError):
        pass
    if not cfg["timers"]:
        cfg["timers"] = [new_timer("תרגיל מה\"ט", 900)]
    for t in cfg["timers"]:
        t["on_finish"] = {**DEFAULT_FINISH, **t.get("on_finish", {})}
        if not t["on_finish"]["sound_preset"]:
            t["on_finish"]["sound_preset"] = "file" if t["on_finish"]["sound_file"] else "calm"
        if t["on_finish"]["sound_preset"] not in (*SOUNDS, "file"):
            t["on_finish"]["sound_preset"] = "calm"
        t.setdefault("mode", "digital")
        t.setdefault("id", uuid.uuid4().hex)
    return cfg


def save_config(cfg):
    try:
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
    except OSError:
        pass


def open_external(path):
    try:
        if sys.platform.startswith("win"):
            os.startfile(path)  # noqa
        elif sys.platform == "darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
    except Exception as e:  # noqa
        messagebox.showerror("שגיאה", f"לא ניתן לפתוח:\n{path}\n{e}")


# ---------- מוזיקה מובנית (נוצרת בקוד, בלי קבצים חיצוניים) ----------
RATE = 22050
TRACK_SECONDS = 30
MUSIC_VERSION = 2

# כלי נגינה: (הרמוניות, התקפה, דעיכה, שחרור, ויברטו)
INSTRUMENTS = {
    "bell": ([1, .35, .12], .005, 2.2, .15, 0),
    "pad": ([1, .3, .15], .25, .15, .4, 0),
    "flute": ([1, .18, .05], .06, .4, .08, .004),
    "clarinet": ([1, 0, .45, 0, .22, 0, .1], .03, .3, .05, .006),
    "oud": ([1, .7, .45, .3, .18, .1], .004, 3.5, .05, .003),
    "sitar": ([.6, .8, .7, .5, .55, .35, .3, .25, .2, .15], .004, 2.2, .1, .007),
    "drone": ([1, .5, .35, .25, .15], .5, 0, .5, 0),
    "strings": ([1, .5, .33, .25, .2, .16], .03, 1.0, .05, .005),
    "organ": ([1, .5, .25, .12], .01, 1.5, .03, 0),
    "bass": ([1, .45, .15], .008, 2.0, .05, 0),
    "square": ([1, 0, .33, 0, .2, 0, .14, 0, .11], .003, 1.0, .02, 0),
}

# כל קטע: קצב (BPM) ורשימת ערוצים (כלי, עוצמה, תווים). תו = שם:אורך-בפעמות, "-" = שקט, "+" = אקורד.
# תופים: (סוג, תבנית של תיבה אחת).
SOUNDS = {
    "calm": ("רגועה", 72, [
        ("bell", .5, "E5:2 G5 E5 | D5:2 B4:2 | C5:2 E5 C5 | A4:2 C5:2"),
        ("bell", .25, "C4:.5 E4:.5 G4:.5 E4:.5 C4:.5 E4:.5 G4:.5 E4:.5 B3:.5 D4:.5 G4:.5 D4:.5 B3:.5 D4:.5 G4:.5 D4:.5 "
                      "A3:.5 C4:.5 E4:.5 C4:.5 A3:.5 C4:.5 E4:.5 C4:.5 F3:.5 A3:.5 C4:.5 A3:.5 F3:.5 A3:.5 C4:.5 A3:.5"),
        ("pad", .25, "C3+G3:4 G2+D3:4 A2+E3:4 F2+C3:4"),
    ], []),
    "nervous": ("עצבנית", 152, [
        ("strings", .45, "D5:.5 D5:.5 F5:.5 D5:.5 A5 G#5 | D5:.5 D5:.5 F5:.5 D5:.5 Bb5 A5 | "
                         "E5:.5 E5:.5 G5:.5 E5:.5 C6 B5 | C#6:.5 Bb5:.5 G5:.5 E5:.5 C#5:2"),
        ("strings", .22, "D4:.5 A4:.5 D4:.5 A4:.5 D4:.5 A4:.5 D4:.5 A4:.5 D4:.5 Bb4:.5 D4:.5 Bb4:.5 D4:.5 Bb4:.5 D4:.5 Bb4:.5 "
                         "E4:.5 C5:.5 E4:.5 C5:.5 E4:.5 C5:.5 E4:.5 C5:.5 C#4:.5 A4:.5 C#4:.5 A4:.5 C#4:.5 A4:.5 C#4:.5 A4:.5"),
        ("bass", .5, "D2 D2 D2 D2 Bb1 Bb1 Bb1 Bb1 C2 C2 C2 C2 A1 A1 A1 A1"),
    ], [("kick", "x.x.x.x."), ("hat", "xxxxxxxx"), ("snare", "..x...x.")]),
    "hasidic": ("חסידית", 132, [
        ("clarinet", .5, "E5:.5 E5:.5 F5:.5 G#5:.5 A5 G#5:.5 F5:.5 | E5 G#5:.5 F5:.5 E5:2 | "
                         "F5:.5 F5:.5 G#5:.5 A5:.5 B5 A5:.5 G#5:.5 | A5:.5 G#5:.5 F5:.5 G#5:.5 E5:2 | "
                         "A5 A5:.5 B5:.5 C6 B5:.5 A5:.5 | G#5 A5:.5 G#5:.5 F5:2 | "
                         "D5:.5 F5:.5 A5:.5 F5:.5 G#5:.5 F5:.5 E5:.5 D5:.5 | E5 G#5 E5:2"),
        ("bass", .5, "E2 B2 E2 B2 E2 B2 E2 B2 F2 C3 F2 C3 E2 B2 E2 B2 A2 E3 A2 E3 D2 A2 D2 A2 D2 A2 D2 A2 E2 B2 E2 B2"),
        ("organ", .16, ("-:.5 E4+G#4+B4:.5 " * 8) + ("-:.5 F4+A4+C5:.5 " * 4) + ("-:.5 E4+G#4+B4:.5 " * 4)
                       + ("-:.5 E4+A4+C5:.5 " * 4) + ("-:.5 D4+F4+A4:.5 " * 8) + ("-:.5 E4+G#4+B4:.5 " * 4)),
    ], [("kick", "x...x..."), ("snare", "..x...x."), ("hat", ".x.x.x.x")]),
    "stoner": ("סטלנית", 76, [
        ("flute", .35, "-:1 E5:1.5 D5:.5 C5 | D5:2 -:2 | -:1 C5 D5:.5 E5:1.5 | D5:.5 B4:1.5 -:2"),
        ("organ", .22, ("-:.5 A3+C4+E4:.5 " * 4) + ("-:.5 G3+B3+D4:.5 " * 4)
                       + ("-:.5 F3+A3+C4:.5 " * 4) + ("-:.5 G3+B3+D4:.5 " * 4)),
        ("bass", .75, "A1:1.5 A1:.5 -:.5 C2:.5 E2 G1:1.5 G1:.5 -:.5 B1:.5 D2 "
                      "F1:1.5 F1:.5 -:.5 A1:.5 C2 G1:1.5 G1:.5 D2 B1"),
    ], [("kick", "....x..."), ("snare", "....x..."), ("hat", "x.x.x.x.")]),
    "arabic": ("ערבית", 96, [
        ("oud", .6, "D4:.5 Eb4:.5 F#4:.5 G4:.5 A4:1.5 Bb4:.5 | A4:.5 G4:.5 F#4:.5 G4:.5 A4:2 | "
                    "D5:.5 C5:.5 Bb4:.5 A4:.5 Bb4:.5 A4:.5 G4:.5 F#4:.5 | G4:.5 F#4:.5 Eb4:.5 F#4:.5 D4:2 | "
                    "A4:.25 Bb4:.25 A4:.5 D5 C5:.5 D5:.5 Eb5:.5 D5:.5 | C5:.5 Bb4:.5 A4 Bb4:.25 A4:.25 G4:.5 A4 | "
                    "G4:.5 A4:.5 Bb4:.5 G4:.5 F#4:.5 G4:.5 A4:.5 F#4:.5 | Eb4:.5 F#4:.5 Eb4:.5 D4:.5 D4:2"),
        ("drone", .18, "D2+A2:16 D2+A2:16"),
    ], [("dum", "x...x..."), ("tek", ".x.x..x.")]),
    "indian": ("הודית", 84, [
        ("sitar", .5, "C4:.5 D4:.5 E4 G4 A4:.5 G4:.5 | E4:.5 G4:.5 A4:.5 C5:.5 D5:2 | "
                      "E5 D5:.5 C5:.5 A4:.5 C5:.5 D5:.5 C5:.5 | A4 G4:.5 E4:.5 G4:2 | "
                      "G4:.25 A4:.25 C5:.5 A4:.5 G4:.5 E4:.5 D4:.5 E4 | G4:.5 E4:.5 D4:.5 E4:.5 D4:.5 C4:.5 A3 | "
                      "C4:.25 D4:.25 E4:.25 G4:.25 A4:.25 C5:.25 D5:.25 E5:.25 D5 C5 | A4:.5 G4:.5 E4:.5 D4:.5 C4:2"),
        ("drone", .28, "C3+G3:16 C3+G3:16"),
    ], [("dum", "x..x..x."), ("tek", ".xx..x.x")]),
    "classical": ("קלאסית", 112, [
        ("flute", .5, "E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | E5:1.5 D5:.5 D5:2 | "
                      "E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2"),
        ("strings", .2, "C4+E4:4 G3+D4:4 C4+E4:4 G3+B3:4 C4+E4:4 G3+D4:4 C4+E4:4 G3+B3:2 C4+E4:2"),
        ("bass", .4, "C3:2 G2:2 G2:2 D3:2 C3:2 G2:2 G2:4 C3:2 G2:2 G2:2 D3:2 C3:2 G2:2 G2:2 C3:2"),
    ], []),
    "retro": ("משחק מחשב רטרו", 140, [
        ("square", .28, "C5:.5 E5:.5 G5:.5 C6:.5 B5 G5 | A5:.5 F5:.5 A5:.5 C6:.5 G5:2 | "
                        "F5:.5 A5:.5 F5:.5 D5:.5 E5:.5 G5:.5 E5:.5 C5:.5 | D5:.5 E5:.5 F5:.5 D5:.5 G5 -"),
        ("bass", .55, ("C2:.5 C3:.5 " * 4) + ("F2:.5 F3:.5 " * 2) + ("C2:.5 C3:.5 " * 2)
                      + ("D2:.5 D3:.5 " * 2) + ("C2:.5 C3:.5 " * 2) + ("G1:.5 G2:.5 " * 4)),
    ], [("kick", "x...x..."), ("snare", "..x...x."), ("hat", "x.x.x.x.")]),
    "bossa": ("בוסה נובה", 120, [
        ("flute", .4, "F5:1.5 E5:.5 D5 A4 | B4:1.5 D5:.5 F5:2 | E5:1.5 D5:.5 C5 G4 | B4:3 - | "
                      "A5:1.5 G5:.5 F5 D5 | G5:1.5 F5:.5 D5:2 | E5 G5 B4 D5 | C5:3 -"),
        ("organ", .18, ("D4+F4+A4+C5:1.5 D4+F4+A4+C5:1 -:.5 D4+F4+A4+C5:1 "
                        "F4+G4+B4+D5:1.5 F4+G4+B4+D5:1 -:.5 F4+G4+B4+D5:1 "
                        + "E4+G4+B4+C5:1.5 E4+G4+B4+C5:1 -:.5 E4+G4+B4+C5:1 " * 2) * 2),
        ("bass", .6, ("D2:1.5 D2:.5 A2:1.5 A2:.5 G1:1.5 G1:.5 D2:1.5 D2:.5 "
                      + "C2:1.5 C2:.5 G2:1.5 G2:.5 " * 2) * 2),
    ], [("hat", "xxxxxxxx"), ("tek", "x..x..x.")]),
}

_NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note_freq(name):
    semi = _NOTES[name[0]] + name.count("#") - name[1:].count("b")
    midi = (int(name[-1]) + 1) * 12 + semi
    return 440.0 * 2 ** ((midi - 69) / 12)


def parse_notes(text):
    for token in text.split():
        if token == "|":
            continue
        names, _, length = token.partition(":")
        yield ([] if names == "-" else [note_freq(n) for n in names.split("+")]), float(length or 1)


def synth_note(inst, freq, dur):
    harmonics, attack, decay, release, vibrato = INSTRUMENTS[inst]
    size = 2048
    table = [sum(a * math.sin(2 * math.pi * (k + 1) * i / size) for k, a in enumerate(harmonics)) for i in range(size)]
    norm = max(abs(v) for v in table)
    n = int(RATE * (dur + release))
    att, rel = max(1, int(RATE * attack)), max(1, int(RATE * release))
    step = freq * size / RATE
    fall = math.exp(-decay / RATE)
    out, level, phase = [0.0] * n, 1.0 / norm, 0.0
    for i in range(n):
        env = level
        if i < att:
            env *= i / att
        if i > n - rel:
            env *= (n - i) / rel
        out[i] = table[int(phase) % size] * env
        level *= fall
        phase += step * (1 + vibrato * math.sin(2 * math.pi * 5.5 * i / RATE)) if vibrato else step
    return out


def synth_drum(kind):
    rnd = random.Random(kind)
    dur = {"kick": .22, "snare": .16, "hat": .04, "dum": .28, "tek": .07}[kind]
    n = int(RATE * dur)
    out, phase = [0.0] * n, 0.0
    for i in range(n):
        t = i / RATE
        noise = rnd.uniform(-1, 1)
        if kind in ("kick", "dum"):
            phase += 2 * math.pi * ((50 if kind == "kick" else 80) + 90 * math.exp(-t * 30)) / RATE
            v = .8 * math.sin(phase) * math.exp(-t * 14)
        elif kind == "snare":
            v = .35 * noise * math.exp(-t * 28)
        elif kind == "hat":
            v = .12 * noise * math.exp(-t * 90)
        else:  # tek
            v = (.22 * noise + .3 * math.sin(2 * math.pi * 420 * t)) * math.exp(-t * 60)
        out[i] = v * min(1.0, i / 30, (n - i) / 60)
    return out


def render_track(key):
    """מנגן לולאה אחת, וחוזר עליה עד חצי דקה."""
    _, bpm, voices, drums = SOUNDS[key]
    beat = 60.0 / bpm
    total_beats = max(sum(d for _, d in parse_notes(v[2])) for v in voices)
    length = int(total_beats * beat * RATE)
    mix = [0.0] * length

    def add(samples, start, volume):
        for i, v in enumerate(samples, start):
            mix[i % length] += v * volume  # הזנב של הצליל ממשיך לתחילת הלולאה

    cache = {}
    for inst, volume, text in voices:
        pos = 0.0
        for freqs, dur in parse_notes(text):
            for f in freqs:
                k = (inst, f, dur)
                if k not in cache:
                    cache[k] = synth_note(inst, f, dur * beat)
                add(cache[k], int(pos * beat * RATE), volume / math.sqrt(len(freqs)))
            pos += dur
    for kind, pattern in drums:
        hit = synth_drum(kind)
        for step in range(int(total_beats * 2)):  # שמיניות
            if pattern[step % len(pattern)] == "x":
                add(hit, int(step / 2 * beat * RATE), .8)

    total = TRACK_SECONDS * RATE
    gain = 26000 / max(abs(v) for v in mix)
    loop = array.array("h", (int(v * gain) for v in mix))
    data = (loop * (total // length + 1))[:total]
    fade = int(1.5 * RATE)
    for i in range(fade):
        data[total - fade + i] = int(data[total - fade + i] * (1 - i / fade))
    return data


def sound_path(key):
    folder = os.path.join(tempfile.gettempdir(), "simple_timer_sounds")
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"{key}-{MUSIC_VERSION}.wav")
    if not os.path.exists(path):
        data = render_track(key)
        if sys.byteorder == "big":
            data.byteswap()
        tmp = f"{path}.{threading.get_ident()}.tmp"
        with wave.open(tmp, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(data.tobytes())
        os.replace(tmp, path)
    return path


def fmt(seconds):
    s = max(0, int(math.ceil(seconds - 1e-9)))
    return f"{s // 3600:02d}:{s % 3600 // 60:02d}:{s % 60:02d}"


class FlatButton(tk.Label):
    def __init__(self, master, text, command, th, primary=False, size=11, padx=14, pady=6, danger=False):
        self.th, self.primary, self.danger = th, primary, danger
        self.base = th["accent"] if primary else th["btn"]
        self.hover = th["accent_hover"] if primary else th["btn_hover"]
        fg = "#ffffff" if primary and th["bg"] == "#f3f3f3" else ("#000000" if primary else th["fg"])
        if danger:
            fg = th["danger"]
        super().__init__(master, text=text, bg=self.base, fg=fg, cursor="hand2",
                         font=(FONT, size), padx=padx, pady=pady)
        self.command = command
        self.bind("<Button-1>", lambda e: self.command())
        self.bind("<Enter>", lambda e: self.config(bg=self.hover))
        self.bind("<Leave>", lambda e: self.config(bg=self.base))


def icon_label(parent, text, command, th, size=14, bg=None, fg=None):
    bg = bg or th["card"]
    fg = fg or th["muted"]
    b = tk.Label(parent, text=text, bg=bg, fg=fg, font=(FONT, size), cursor="hand2", padx=4)
    b.bind("<Button-1>", lambda e: command())
    b.bind("<Enter>", lambda e: b.config(fg=th["accent"]))
    b.bind("<Leave>", lambda e: b.config(fg=fg))
    return b


class SpinColumn(tk.Frame):
    def __init__(self, master, value, maximum, th):
        super().__init__(master, bg=th["input"])
        self.maximum = maximum
        self.var = tk.StringVar(value=f"{value:02d}")
        up = tk.Label(self, text="︿", bg=th["input"], fg=th["muted"], cursor="hand2", font=(FONT, 12))
        dn = tk.Label(self, text="﹀", bg=th["input"], fg=th["muted"], cursor="hand2", font=(FONT, 12))
        self.entry = tk.Entry(self, textvariable=self.var, width=3, justify="center",
                              font=(FONT, 28, "bold"), relief="flat", bg=th["input"], fg=th["fg"],
                              insertbackground=th["fg"], highlightthickness=1,
                              highlightbackground=th["line"], highlightcolor=th["accent"])
        up.pack(); self.entry.pack(); dn.pack()
        up.bind("<Button-1>", lambda e: self.step(1))
        dn.bind("<Button-1>", lambda e: self.step(-1))
        for w in (self.entry, up, dn):
            w.bind("<MouseWheel>", lambda e: self.step(1 if e.delta > 0 else -1))
            w.bind("<Button-4>", lambda e: self.step(1))
            w.bind("<Button-5>", lambda e: self.step(-1))
        self.entry.bind("<Up>", lambda e: self.step(1))
        self.entry.bind("<Down>", lambda e: self.step(-1))
        self.entry.bind("<FocusIn>", lambda e: self.entry.after(1, self.entry.select_range, 0, "end"))

    def get(self):
        try:
            return min(self.maximum, max(0, int(self.var.get())))
        except ValueError:
            return 0

    def set(self, v):
        self.var.set(f"{v:02d}")

    def step(self, d):
        v = self.get() + d
        self.set(0 if v > self.maximum else self.maximum if v < 0 else v)
        return "break"


class Dialog(tk.Toplevel):
    def __init__(self, app, title):
        super().__init__(app.root, bg=app.th["bg"])
        self.app, self.th = app, app.th
        self.title(title)
        self.resizable(False, False)
        self.transient(app.root)
        self.bind("<Escape>", lambda e: self.destroy())

    def place_center(self):
        self.update_idletasks()
        r = self.app.root
        x = r.winfo_x() + (r.winfo_width() - self.winfo_width()) // 2
        y = r.winfo_y() + (r.winfo_height() - self.winfo_height()) // 2
        self.geometry(f"+{max(0, x)}+{max(0, y)}")
        self.grab_set()


class EditDialog(Dialog):
    """עריכת טיימר: שם, זמן, כפתורים מהירים, ופעולות בסיום."""

    def __init__(self, app, data, is_new=False):
        super().__init__(app, "טיימר חדש" if is_new else "עריכת טיימר")
        th = self.th
        self.data, self.is_new = data, is_new
        h, rem = divmod(data["duration"], 3600)
        m, s = divmod(rem, 60)

        head = tk.Frame(self, bg=th["bg"])
        head.pack(fill="x", padx=20, pady=(16, 8))
        tk.Label(head, text="טיימר חדש" if is_new else "עריכת טיימר", bg=th["bg"], fg=th["fg"],
                 font=(FONT, 16, "bold")).pack(side="right")
        if not is_new:
            icon_label(head, "🗑", self.delete, th, bg=th["bg"], fg=th["danger"]).pack(side="left")

        box = tk.Frame(self, bg=th["input"], padx=10, pady=6, highlightthickness=1,
                       highlightbackground=th["line"])
        box.pack(padx=20)
        self.h, self.m, self.s = SpinColumn(box, h, 99, th), SpinColumn(box, m, 59, th), SpinColumn(box, s, 59, th)
        self.h.pack(side="left", padx=3)
        for col in (self.m, self.s):
            tk.Label(box, text=":", bg=th["input"], fg=th["muted"], font=(FONT, 24, "bold")).pack(side="left")
            col.pack(side="left", padx=3)
        tk.Label(self, text="שעות : דקות : שניות", bg=th["bg"], fg=th["muted"], font=(FONT, 9)).pack(pady=(2, 8))

        quick = tk.Frame(self, bg=th["bg"])
        quick.pack(padx=20)
        for label, secs in reversed(QUICK):
            FlatButton(quick, label, lambda s=secs: self.set_quick(s), th, size=9, padx=7, pady=3).pack(
                side="right", padx=2)

        tk.Label(self, text="שם הטיימר", bg=th["bg"], fg=th["muted"], font=(FONT, 10)).pack(
            anchor="e", padx=20, pady=(14, 2))
        self.name = tk.StringVar(value=data["name"])
        tk.Entry(self, textvariable=self.name, justify="right", font=(FONT, 13), relief="flat",
                 bg=th["input"], fg=th["fg"], insertbackground=th["fg"], highlightthickness=1,
                 highlightbackground=th["line"], highlightcolor=th["accent"]).pack(fill="x", padx=20, ipady=5)

        tk.Frame(self, bg=th["line"], height=1).pack(fill="x", padx=20, pady=(14, 0))
        tk.Label(self, text="מה קורה כשהזמן נגמר?  (אפשר לסמן כמה יחד)", bg=th["bg"], fg=th["fg"],
                 font=(FONT, 11, "bold")).pack(anchor="e", padx=20, pady=(10, 2))
        of = data["on_finish"]
        self.popup, self.sound, self.open = (tk.BooleanVar(value=of["popup"]), tk.BooleanVar(value=of["sound"]),
                                             tk.BooleanVar(value=of["open"]))
        self.sound_file, self.open_path = tk.StringVar(value=of["sound_file"]), tk.StringVar(value=of["open_path"])
        self._check("הקפצת חלון מהבהב", self.popup)
        self._check("השמעת צליל", self.sound)
        self.preset = tk.StringVar(value=of.get("sound_preset") or ("file" if of["sound_file"] else "calm"))
        sounds = tk.Frame(self, bg=th["bg"])
        sounds.pack(fill="x", padx=34, pady=2)
        labels = {**{k: v[0] for k, v in SOUNDS.items()}, "file": "קובץ משלי"}
        tk.Label(sounds, text="מוזיקה:", bg=th["bg"], fg=th["fg"], font=(FONT, 10)).pack(side="right")
        pick = tk.Menubutton(sounds, text=labels[self.preset.get()] + "  ▾", bg=th["btn"], fg=th["fg"],
                             activebackground=th["btn_hover"], activeforeground=th["fg"], relief="flat",
                             font=(FONT, 10), width=18, cursor="hand2")
        menu = tk.Menu(pick, tearoff=False, bg=th["input"], fg=th["fg"], font=(FONT, 10))
        for key, label in labels.items():
            menu.add_radiobutton(label=label, value=key, variable=self.preset, command=self.pick_preset)
        pick.config(menu=menu)
        self.preset.trace_add("write", lambda *a: pick.config(text=labels[self.preset.get()] + "  ▾"))
        pick.pack(side="right", padx=6)
        FlatButton(sounds, "▶", self.preview, th, size=9, padx=8, pady=2).pack(side="right", padx=2)
        FlatButton(sounds, "■", self.app.stop_sound, th, size=9, padx=8, pady=2).pack(side="right", padx=2)
        self._picker(self.sound_file, [("קובצי שמע", "*.wav *.mp3 *.ogg *.m4a"), ("הכל", "*.*")],
                     "", self.sound)
        self.repeat = tk.BooleanVar(value=of.get("repeat", False))
        self.snooze = tk.BooleanVar(value=of.get("snooze", False))
        self.snooze_min = tk.StringVar(value=str(of.get("snooze_min", 5)))
        extra = tk.Frame(self, bg=th["bg"])
        extra.pack(fill="x", padx=20, pady=4)
        check = dict(bg=th["bg"], fg=th["fg"], selectcolor=th["input"], activebackground=th["bg"],
                     activeforeground=th["fg"], highlightthickness=0, font=(FONT, 11))
        tk.Checkbutton(extra, text="צליל חוזר עד לסגירה", variable=self.repeat,
                       command=lambda: self.repeat.get() and self.sound.set(True), **check).pack(side="right")
        tk.Label(extra, text="דקות", bg=th["bg"], fg=th["fg"], font=(FONT, 10)).pack(side="left")
        tk.Spinbox(extra, from_=1, to=120, textvariable=self.snooze_min, width=4, justify="center",
                   bg=th["input"], fg=th["fg"], buttonbackground=th["btn"],
                   insertbackground=th["fg"]).pack(side="left", padx=4)
        tk.Checkbutton(extra, text="נודניק", variable=self.snooze, **check).pack(side="left")
        self._check("פתיחת תוכנה או קובץ", self.open)
        self._picker(self.open_path, [("הכל", "*.*")], "בחר תוכנה או קובץ לפתיחה", self.open)

        row = tk.Frame(self, bg=th["bg"])
        row.pack(fill="x", padx=20, pady=16)
        FlatButton(row, "💾  שמור", self.save, th, primary=True).pack(side="right")
        FlatButton(row, "✕  ביטול", self.destroy, th).pack(side="right", padx=8)
        FlatButton(row, "בדיקת סיום", lambda: self.app.finish_actions(self.collect(), self.name.get()), th,
                   size=9).pack(side="left")
        self.bind("<Return>", lambda e: self.save())
        self.place_center()

    def _check(self, text, var):
        tk.Checkbutton(self, text=text, variable=var, bg=self.th["bg"], fg=self.th["fg"],
                       selectcolor=self.th["input"], activebackground=self.th["bg"],
                       activeforeground=self.th["fg"], font=(FONT, 11), anchor="e").pack(
            fill="x", padx=20, pady=(4, 0))

    def _picker(self, var, types, hint, flag):
        row = tk.Frame(self, bg=self.th["bg"])
        row.pack(fill="x", padx=34)
        FlatButton(row, "בחר…", lambda: self._browse(var, types, flag), self.th, size=9, padx=8, pady=2).pack(
            side="left", padx=(0, 6))
        tk.Entry(row, textvariable=var, width=30, relief="flat", bg=self.th["input"], fg=self.th["fg"],
                 insertbackground=self.th["fg"], highlightthickness=1, highlightbackground=self.th["line"]).pack(
            side="left", fill="x", expand=True, ipady=3)
        if hint:
            tk.Label(self, text=hint, bg=self.th["bg"], fg=self.th["muted"], font=(FONT, 8)).pack(anchor="e", padx=34)

    def _browse(self, var, types, flag):
        p = filedialog.askopenfilename(parent=self, filetypes=types)
        if p:
            var.set(p)
            flag.set(True)
            if var is self.sound_file:
                self.preset.set("file")

    def pick_preset(self):
        self.sound.set(True)
        self.preview()

    def preview(self):
        self.app.play_sound(self.collect())

    def destroy(self):
        self.app.resume_sound()  # עוצר תצוגה מקדימה, וממשיך צלצול פעיל אם יש
        super().destroy()

    def set_quick(self, secs):
        h, rem = divmod(secs, 3600)
        m, s = divmod(rem, 60)
        self.h.set(h); self.m.set(m); self.s.set(s)

    def minutes(self):
        try:
            return max(1, min(120, int(self.snooze_min.get())))
        except ValueError:
            return 5

    def collect(self):
        return {"popup": self.popup.get(), "sound": self.sound.get(), "sound_preset": self.preset.get(), "sound_file": self.sound_file.get().strip(),
                "open": self.open.get(), "open_path": self.open_path.get().strip(), "repeat": self.repeat.get(),
                "snooze": self.snooze.get(), "snooze_min": self.minutes()}

    def save(self):
        total = self.h.get() * 3600 + self.m.get() * 60 + self.s.get()
        if total <= 0:
            messagebox.showwarning("זמן לא תקין", "יש להגדיר זמן גדול מאפס.", parent=self)
            return
        self.data.update(name=self.name.get().strip() or "טיימר", duration=total, on_finish=self.collect())
        self.app.timer_saved(self.data, self.is_new)
        self.destroy()

    def delete(self):
        if messagebox.askyesno("מחיקה", f"למחוק את \"{self.data['name']}\"?", parent=self):
            self.app.delete_timer(self.data["id"])
            self.destroy()


class Card(tk.Frame):
    """כרטיס טיימר אחד."""

    def __init__(self, app, data):
        th = app.th
        super().__init__(app.inner, bg=th["card"], highlightthickness=1, highlightbackground=th["line"])
        self.app, self.data, self.th = app, data, th
        self.remaining = float(data["duration"])
        self.running = False
        self.end_at = 0.0
        self.snoozed = False
        z = app.cfg["zoom"]
        self.cw, self.ch = int(250 * z), int(190 * z)

        head = tk.Frame(self, bg=th["card"])
        head.pack(fill="x", padx=8, pady=(8, 0))
        self.name_lbl = tk.Label(head, bg=th["card"], fg=th["fg"], font=(FONT, int(12 * min(z, 1.4)), "bold"),
                                 cursor="hand2", anchor="e")
        self.name_lbl.pack(side="right", fill="x", expand=True)
        self.name_lbl.bind("<Button-1>", lambda e: app.edit_timer(data))
        icon_label(head, "✎", lambda: app.edit_timer(data), th, size=12).pack(side="left")
        self.mode_btn = icon_label(head, "◷" if data["mode"] == "digital" else "🔢", self.toggle_mode, th, size=12)
        self.mode_btn.pack(side="left")
        icon_label(head, "▣", lambda: app.toggle_mini(data["id"]), th, size=12).pack(side="left")

        self.canvas = tk.Canvas(self, bg=th["card"], highlightthickness=0, width=self.cw, height=self.ch)
        self.canvas.pack(padx=8, pady=4)
        self.canvas.bind("<Double-Button-1>", lambda e: app.edit_timer(data))

        ctrl = tk.Frame(self, bg=th["card"])
        ctrl.pack(pady=(0, 12))
        self.play = FlatButton(ctrl, "▶ התחל", self.toggle_run, th, primary=True, size=11, padx=16)
        self.play.pack(side="right", padx=4)
        FlatButton(ctrl, "↺", self.reset, th, size=12, padx=10).pack(side="right", padx=4)
        self.refresh()

    def toggle_mode(self):
        self.data["mode"] = "analog" if self.data["mode"] == "digital" else "digital"
        self.mode_btn.config(text="◷" if self.data["mode"] == "digital" else "🔢")
        self.app.save()
        self.draw()

    def toggle_run(self):
        if self.running:
            self.remaining = max(0.0, self.end_at - time.monotonic())
            self.running = False
        else:
            if self.remaining <= 0:
                self.remaining = float(self.data["duration"])
                self.snoozed = False
            self.app.stop_alert(self.data["id"])
            self.end_at = time.monotonic() + self.remaining
            self.running = True
        self.refresh()

    def reset(self):
        self.running = False
        self.snoozed = False
        self.remaining = float(self.data["duration"])
        self.app.stop_alert(self.data["id"])
        self.refresh()

    def snooze(self, minutes):
        self.remaining = minutes * 60.0
        self.end_at = time.monotonic() + self.remaining
        self.running = self.snoozed = True
        self.refresh()

    def refresh(self):
        self.name_lbl.config(text=self.data["name"])
        self.play.config(text="⏸ השהה" if self.running else "▶ התחל")
        self.draw()

    def tick(self):
        if self.running:
            self.remaining = self.end_at - time.monotonic()
            if self.remaining <= 0:
                self.remaining = 0.0
                self.running = False
                self.refresh()
                of = self.data["on_finish"]
                if self.snoozed:  # אחרי נודניק לא פותחים שוב את התוכנה/הקובץ
                    of = {**of, "open": False}
                self.app.finish_actions(of, self.data["name"], self.data["id"])
                return
        if self.running or self.remaining <= 0:
            self.draw()

    def draw(self, c=None, w=None, h=None):
        th = self.th
        c = c or self.canvas
        c.delete("all")
        w, h = w or self.cw, h or self.ch
        done = self.remaining <= 0
        color = th["danger"] if done else th["accent"]
        if self.data["mode"] == "digital":
            size = max(10, int(min(w / 7.2, h / 2.2)))
            c.create_text(w / 2, h / 2, text=fmt(self.remaining), fill=color if done else th["fg"],
                          font=(FONT, size, "bold"))
            total = max(1, self.data["duration"])
            frac = max(0.0, min(1.0, self.remaining / total))
            c.create_rectangle(10, h - 10, w - 10, h - 6, fill=th["line"], outline="")
            if frac > 0:  # פס התקדמות שמתרוקן מימין לשמאל
                c.create_rectangle(w - 10 - (w - 20) * frac, h - 10, w - 10, h - 6, fill=color, outline="")
        else:
            r = min(w, h) / 2 - 6
            cx, cy = w / 2, h / 2
            c.create_oval(cx - r, cy - r, cx + r, cy + r, fill=th["face"], outline=th["line"], width=2)
            total = max(1, self.data["duration"])
            frac = max(0.0, min(1.0, self.remaining / total))
            pad, wd = r * 0.07, max(3, r / 14)
            box = (cx - r + pad, cy - r + pad, cx + r - pad, cy + r - pad)
            if frac >= 0.9999:
                c.create_oval(*box, outline=color, width=wd)
            elif frac > 0:
                c.create_arc(*box, start=90, extent=-360 * frac, style="arc", outline=color, width=wd)
            for i in range(60):
                a = math.radians(i * 6)
                long = i % 5 == 0
                r1, r2 = r * (0.74 if long else 0.80), r * 0.86
                c.create_line(cx + r1 * math.sin(a), cy - r1 * math.cos(a), cx + r2 * math.sin(a),
                              cy - r2 * math.cos(a), fill=th["muted"] if long else th["line"], width=2 if long else 1)
            rem = max(0.0, self.remaining)
            sa, ma = math.radians((rem % 60) * 6), math.radians((rem / 60 % 60) * 6)
            c.create_line(cx, cy, cx + r * 0.5 * math.sin(ma), cy - r * 0.5 * math.cos(ma), fill=th["fg"],
                          width=max(3, r / 20), capstyle="round")
            c.create_line(cx, cy, cx + r * 0.7 * math.sin(sa), cy - r * 0.7 * math.cos(sa), fill=color,
                          width=max(2, r / 38), capstyle="round")
            c.create_oval(cx - 4, cy - 4, cx + 4, cy + 4, fill=color, outline=color)
            c.create_text(cx, cy + r * 0.42, text=fmt(self.remaining), fill=th["muted"],
                          font=(FONT, max(8, int(r / 6.5))))


class Mini(tk.Toplevel):
    """ריבוע צף קטן: ללא מסגרת, תמיד מעל, נגרר בעכבר, ומשנים גודל בפינה."""

    def __init__(self, app, tid, x, y):
        super().__init__(app.root)
        self.app, self.tid = app, tid
        th = app.th
        self.size = int(app.cfg.get("mini_size", 190))
        self.overrideredirect(True)
        self.attributes("-topmost", True)
        self.configure(bg=th["accent"])
        self.geometry(f"{self.size}x{self.size}+{x}+{y}")
        body = tk.Frame(self, bg=th["card"])
        body.pack(fill="both", expand=True, padx=2, pady=2)

        top = tk.Frame(body, bg=th["card"])
        top.pack(fill="x", side="top")
        icon_label(top, "✕", self.close, th, size=10).pack(side="left")
        self.name = tk.Label(top, bg=th["card"], fg=th["muted"], font=(FONT, 10, "bold"), anchor="e")
        self.name.pack(side="right", fill="x", expand=True, padx=4)

        bottom = tk.Frame(body, bg=th["card"])
        bottom.pack(fill="x", side="bottom")
        icon_label(bottom, "⤢", self.app.show_main, th, size=13).pack(side="left", padx=2)  # פתיחת האפליקציה
        self.play = icon_label(bottom, "▶", self.toggle, th, size=14)
        self.play.pack(side="left", expand=True)
        grip = tk.Label(bottom, text="◢", bg=th["card"], fg=th["muted"], cursor="sizing", font=(FONT, 10))
        grip.pack(side="right")
        grip.bind("<Button-1>", self._grip_press)
        grip.bind("<B1-Motion>", self._grip_move)
        grip.bind("<ButtonRelease-1>", self._grip_release)

        self.canvas = tk.Canvas(body, bg=th["card"], highlightthickness=0)
        self.canvas.pack(fill="both", expand=True)
        for w in (body, top, self.name, bottom, self.canvas):  # גרירה מכל מקום ריק
            w.bind("<Button-1>", self._drag_press)
            w.bind("<B1-Motion>", self._drag_move)
        self.canvas.bind("<MouseWheel>", lambda e: self._resize(self.size + (12 if e.delta > 0 else -12)))
        self.canvas.bind("<Button-4>", lambda e: self._resize(self.size + 12))
        self.canvas.bind("<Button-5>", lambda e: self._resize(self.size - 12))
        self.update_view()

    def _drag_press(self, e):
        self._dx, self._dy = e.x_root - self.winfo_x(), e.y_root - self.winfo_y()

    def _drag_move(self, e):
        self.geometry(f"+{e.x_root - self._dx}+{e.y_root - self._dy}")

    def _grip_press(self, e):
        self._gx, self._gs = e.x_root, self.size

    def _grip_move(self, e):
        self._resize(self._gs + e.x_root - self._gx, save=False)

    def _grip_release(self, e):
        self.app.cfg["mini_size"] = self.size
        self.app.save()

    def _resize(self, n, save=True):
        self.size = max(120, min(520, int(n)))
        self.geometry(f"{self.size}x{self.size}")
        if save:
            self.app.cfg["mini_size"] = self.size
            self.app.save()
        self.update_view()

    def toggle(self):
        card = self.app.card_for(self.tid)
        if card:
            card.toggle_run()

    def close(self):
        self.app.minis.pop(self.tid, None)
        self.destroy()

    def update_view(self):
        card = self.app.card_for(self.tid)
        if not card:
            self.close()
            return
        self.name.config(text=card.data["name"])
        self.play.config(text="⏸" if card.running else "▶")
        w, h = self.canvas.winfo_width(), self.canvas.winfo_height()
        if w > 20 and h > 20:
            card.draw(self.canvas, w, h)


class App:
    def __init__(self):
        self.cfg = load_config()
        self.root = tk.Tk()
        self.root.title("טיימרים")
        self.root.geometry(self.cfg["geometry"])
        self.root.minsize(300, 300)
        self.root.attributes("-topmost", self.cfg["topmost"])
        self.alerts = {}
        self.ringing = {}  # צלילים חוזרים פעילים
        self.minis = {}
        self.cards = []
        self.th = THEMES[self.cfg["theme"]]
        self.build()
        self.prepare_sounds()
        self.root.protocol("WM_DELETE_WINDOW", self.close)
        self.root.bind("<Configure>", self.on_configure)
        self.root.bind("<Control-n>", lambda e: self.add_timer())
        self.root.after(100, self.tick)

    # ---------- בניית ממשק ----------
    def build(self):
        old = {c.data["id"]: (c.remaining, c.running, c.end_at, c.snoozed) for c in self.cards}
        for w in self.root.winfo_children():
            if not isinstance(w, tk.Toplevel):
                w.destroy()
        th = self.th
        self.root.configure(bg=th["bg"])
        bar = tk.Frame(self.root, bg=th["bg"])
        bar.pack(fill="x", padx=12, pady=10)
        FlatButton(bar, "＋  טיימר חדש", self.add_timer, th, primary=True, size=11).pack(side="right")
        tools = tk.Frame(bar, bg=th["bg"])
        tools.pack(side="left")
        icon_label(tools, "☀" if self.cfg["theme"] == "dark" else "🌙", self.toggle_theme, th, 15, th["bg"]).pack(
            side="left", padx=2)
        self.pin = icon_label(tools, "📌", self.toggle_pin, th, 15, th["bg"],
                              th["accent"] if self.cfg["topmost"] else th["muted"])
        self.pin.pack(side="left", padx=2)
        icon_label(tools, "A+", lambda: self.zoom(1.15), th, 12, th["bg"]).pack(side="left", padx=2)
        icon_label(tools, "A−", lambda: self.zoom(1 / 1.15), th, 12, th["bg"]).pack(side="left", padx=2)

        wrap = tk.Frame(self.root, bg=th["bg"])
        wrap.pack(fill="both", expand=True)
        self.scroll = tk.Canvas(wrap, bg=th["bg"], highlightthickness=0)
        sb = tk.Scrollbar(wrap, orient="vertical", command=self.scroll.yview)
        self.scroll.configure(yscrollcommand=sb.set)
        sb.pack(side="left", fill="y")
        self.scroll.pack(side="right", fill="both", expand=True)
        self.inner = tk.Frame(self.scroll, bg=th["bg"])
        self.win = self.scroll.create_window(0, 0, window=self.inner, anchor="ne")
        self.inner.bind("<Configure>", lambda e: self.scroll.configure(scrollregion=self.scroll.bbox("all")))
        self.scroll.bind("<MouseWheel>", lambda e: self.scroll.yview_scroll(-1 * (e.delta // 120), "units"))
        self.scroll.bind("<Button-4>", lambda e: self.scroll.yview_scroll(-1, "units"))
        self.scroll.bind("<Button-5>", lambda e: self.scroll.yview_scroll(1, "units"))

        self.cards = []
        for data in self.cfg["timers"]:
            card = Card(self, data)
            if data["id"] in old:
                card.remaining, card.running, card.end_at, card.snoozed = old[data["id"]]
                card.refresh()
            self.cards.append(card)
        self.layout()

    def layout(self):
        self.root.update_idletasks()
        W = self.scroll.winfo_width()
        if W < 10:
            W = self.root.winfo_width() - 20
        self.scroll.coords(self.win, W, 0)
        if not self.cards:
            return
        cw = self.cards[0].cw + 40
        cols = max(1, W // cw)
        for card in self.cards:
            card.grid_forget()
        for i, card in enumerate(self.cards):  # מימין לשמאל
            card.grid(row=i // cols, column=cols - 1 - i % cols, padx=8, pady=8, sticky="n")

    def on_configure(self, e):
        if e.widget is self.root:
            self._last_w = getattr(self, "_last_w", 0)
            if abs(e.width - self._last_w) > 5:
                self._last_w = e.width
                self.root.after_idle(self.layout)

    # ---------- פעולות ----------
    def tick(self):
        for c in self.cards:
            c.tick()
        for m in list(self.minis.values()):
            m.update_view()
        self.root.after(100, self.tick)

    def show_main(self):
        """מחזיר את החלון הראשי (גם אם היה ממוזער) ומביא אותו לקדמת המסך."""
        self.root.deiconify()
        self.root.lift()
        self.root.attributes("-topmost", True)
        self.root.after(200, lambda: self.root.attributes("-topmost", self.cfg["topmost"]))
        self.root.focus_force()
        self.root.after(250, lambda: [m.lift() for m in self.minis.values()])  # הריבוע נשאר מעל

    def card_for(self, tid):
        return next((c for c in self.cards if c.data["id"] == tid), None)

    def toggle_mini(self, tid, pos=None):
        if tid in self.minis:
            self.minis[tid].close()
            return
        size = int(self.cfg.get("mini_size", 190))
        x, y = pos or (self.root.winfo_screenwidth() - size - 40, 60 + 30 * len(self.minis))
        self.minis[tid] = Mini(self, tid, x, y)

    def save(self):
        save_config(self.cfg)

    def add_timer(self):
        EditDialog(self, new_timer(), is_new=True)

    def edit_timer(self, data):
        EditDialog(self, data)

    def prepare_sounds(self):
        keys = {t["on_finish"]["sound_preset"] for t in self.cfg["timers"] if t["on_finish"]["sound"]}
        threading.Thread(target=lambda: [sound_path(k) for k in keys if k in SOUNDS], daemon=True).start()

    def timer_saved(self, data, is_new):
        self.root.after(200, self.prepare_sounds)
        if is_new:
            self.cfg["timers"].append(data)
            self.save()
            self.build()
            return
        self.save()
        for c in self.cards:
            if c.data is data:
                c.reset()
                c.refresh()

    def delete_timer(self, tid):
        self.cfg["timers"] = [t for t in self.cfg["timers"] if t["id"] != tid]
        self.stop_alert(tid)
        if tid in self.minis:
            self.minis[tid].close()
        self.save()
        self.build()

    def toggle_theme(self):
        self.cfg["theme"] = "dark" if self.cfg["theme"] == "light" else "light"
        self.th = THEMES[self.cfg["theme"]]
        self.save()
        keep = [(t, m.winfo_x(), m.winfo_y()) for t, m in self.minis.items()]
        for m in list(self.minis.values()):
            m.close()
        self.build()
        for t, x, y in keep:
            self.toggle_mini(t, (x, y))

    def toggle_pin(self):
        self.cfg["topmost"] = not self.cfg["topmost"]
        self.root.attributes("-topmost", self.cfg["topmost"])
        self.pin.config(fg=self.th["accent"] if self.cfg["topmost"] else self.th["muted"])
        self.save()

    def zoom(self, f):
        self.cfg["zoom"] = max(0.6, min(3.0, self.cfg["zoom"] * f))
        self.save()
        self.build()

    # ---------- סיום ----------
    def finish_actions(self, of, name, tid="test"):
        repeat = of["sound"] and of.get("repeat")
        if repeat:
            self.ringing[tid] = of
        if of["sound"]:
            self.play_sound(of, loop=repeat)
        if of["open"] and of["open_path"]:
            open_external(of["open_path"])
        if of["popup"] or repeat or of.get("snooze"):  # צריך חלון כדי לעצור או לדחות
            self.show_alert(name, tid, of)
        if not (of["popup"] or of["sound"] or of["open"] or of.get("snooze")):
            self.root.bell()

    def play_sound(self, of, loop=False):
        try:
            preset = of.get("sound_preset") or "calm"
            path = of.get("sound_file") if preset == "file" else ""
            if not path:
                path = sound_path(preset if preset in SOUNDS else "calm")
            if sys.platform.startswith("win"):
                import winsound
                if path.lower().endswith(".wav"):
                    flags = winsound.SND_FILENAME | winsound.SND_ASYNC
                    winsound.PlaySound(path, flags | (winsound.SND_LOOP if loop else 0))
                    return
            open_external(path)
        except Exception:
            self.root.bell()

    def stop_sound(self):
        if sys.platform.startswith("win"):
            import winsound
            winsound.PlaySound(None, 0)

    def resume_sound(self):
        self.stop_sound()
        if self.ringing:
            self.play_sound(list(self.ringing.values())[-1], loop=True)

    def show_alert(self, name, tid, of):
        old = self.alerts.get(tid)
        if old and old.winfo_exists():
            return
        a = tk.Toplevel(self.root)
        self.alerts[tid] = a
        a.title("הזמן נגמר")
        a.attributes("-topmost", True)
        a.geometry("380x230")
        a.lbl = tk.Label(a, text=f"{name}\nהזמן נגמר!", fg="white", font=(FONT, 22, "bold"))
        a.lbl.pack(expand=True, fill="both")
        row = tk.Frame(a)
        row.pack(pady=(0, 18))
        a.row = row
        FlatButton(row, "סגור", lambda: self.stop_alert(tid), self.th, size=13, padx=30).pack(side="right", padx=6)
        if of.get("snooze"):
            mins = of.get("snooze_min", 5)
            FlatButton(row, f"נודניק ({mins} דק׳)", lambda: self.snooze(tid, mins), self.th, primary=True,
                       size=13).pack(side="right", padx=6)
        a.protocol("WM_DELETE_WINDOW", lambda: self.stop_alert(tid))
        a.lift(); a.focus_force()
        if a.grab_current():  # חלון עריכה פתוח תופס את הקלט - מעבירים לחלון ההתראה
            a.prev_grab = a.grab_current()
            a.grab_set()
        self.flash(a, True)

    def flash(self, a, on):
        if not a.winfo_exists():
            return
        col = "#c42b1c" if on else "#ffb900"
        a.configure(bg=col)
        a.row.configure(bg=col)
        a.lbl.configure(bg=col, fg="white" if on else "#222222")
        a.after(450, lambda: self.flash(a, not on))

    def snooze(self, tid, minutes):
        self.stop_alert(tid)
        card = self.card_for(tid)
        if card:
            card.snooze(minutes)

    def stop_alert(self, tid):
        was_ringing = self.ringing.pop(tid, None) is not None
        a = self.alerts.pop(tid, None)
        if a and a.winfo_exists():
            prev = getattr(a, "prev_grab", None)
            a.destroy()
            if prev and prev.winfo_exists():
                prev.grab_set()
            was_ringing = True
        if was_ringing:
            self.resume_sound()

    def close(self):
        self.cfg["geometry"] = self.root.geometry().split("+")[0]
        self.save()
        self.stop_sound()
        self.root.destroy()

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    App().run()
