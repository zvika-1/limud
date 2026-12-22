"""מצב המשפחה. כאן קובץ JSON מקומי; באותו ממשק מחברים Firestore לסנכרון בין מחשבים וטלפון."""
import json, os, tempfile
from datetime import datetime, timedelta
from . import auth

class Family:
    def __init__(self, path):
        self.path = path
        self.data = {"parentHash": None, "users": {}, "exceptions": [], "pauses": [], "usage": {}}
        if os.path.exists(path):
            self.data = json.load(open(path, encoding="utf-8"))

    def save(self):
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(self.path) or ".")
        with os.fdopen(fd, "w", encoding="utf-8") as f: json.dump(self.data, f, ensure_ascii=False, indent=1)
        os.replace(tmp, self.path)

    # --- הורה ---
    def set_parent_password(self, pw): self.data["parentHash"] = auth.hash_password(pw); self.save()
    def is_parent(self, pw): return bool(self.data["parentHash"]) and auth.verify_password(pw, self.data["parentHash"])
    def _need_parent(self, pw):
        if not self.is_parent(pw): raise PermissionError("סיסמת הורה שגויה")

    # --- משתמשים ---
    def add_user(self, parent_pw, uid, name, password=None, windows_user=None, role="child", policy=None):
        self._need_parent(parent_pw)
        u = {"id": uid, "name": name, "role": role, "windowsUser": windows_user or uid,
             "passwordHash": auth.hash_password(password) if password else None, **(policy or {})}
        self.data["users"][uid] = u; self.save()

    def user_by_windows(self, wname):
        for u in self.data["users"].values():
            if u["windowsUser"].lower() == wname.lower(): return u
        return None   # משתמש לא מוכר -> האייג'נט נועל (אין שימוש בלי משתמש)

    # --- חריגים והשהיה (דורשים סיסמת הורה) ---
    def grant_exception(self, parent_pw, user, kind, value, minutes, now=None):
        self._need_parent(parent_pw); now = now or datetime.now()
        self.data["exceptions"].append({"user": user, "kind": kind, "value": value,
                                        "until": (now + timedelta(minutes=minutes)).isoformat()}); self.save()

    def pause(self, parent_pw, user, minutes, now=None):
        self._need_parent(parent_pw); now = now or datetime.now()
        self.data["pauses"].append({"user": user, "until": (now + timedelta(minutes=minutes)).isoformat()}); self.save()

    # --- שימוש (לכל מחשב בנפרד, סכום בין מחשבים נעשה בענן) ---
    def add_usage(self, uid, minutes, now):
        day = now.date().isoformat(); wk = f"{now.isocalendar()[0]}-W{now.isocalendar()[1]:02d}"
        us = self.data["usage"].setdefault(uid, {"days": {}, "weeks": {}})
        us["days"][day] = us["days"].get(day, 0) + minutes
        us["weeks"][wk] = us["weeks"].get(wk, 0) + minutes

    def usage(self, uid, now):
        from .policy import Usage
        us = self.data["usage"].get(uid, {"days": {}, "weeks": {}})
        wk = f"{now.isocalendar()[0]}-W{now.isocalendar()[1]:02d}"
        return Usage(us["days"].get(now.date().isoformat(), 0), us["weeks"].get(wk, 0))
