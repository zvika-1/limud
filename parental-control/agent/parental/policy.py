"""מנוע ההחלטות. טהור (ללא תלות במערכת הפעלה) ולכן ניתן לבדיקה."""
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from . import categories as cat

DEFAULT_POLICY = {
    "role": "child",                # child | guest
    "enabled": True,
    "allowedWindows": {},           # {"0": [["15:00","20:00"]], ...} 0=שני ... 6=ראשון; ריק = בלי הגבלת שעות
    "dailyMinutes": {},             # {"default": 120, "4": 60}
    "weeklyMinutes": None,
    "internet": {
        "enabled": True,
        "blockedCategories": [],
        "blockedDomains": [],
        "allowOnlyDomains": None,   # רשימה לבנה: אם מוגדר - רק אלה מותרים
        "allowedDomains": [],       # חריגים תמיד מותרים
    },
    "apps": {"blocked": [], "allowOnly": None},
}

def _hm(s):  # "HH:MM" -> דקות
    h, m = s.split(":"); return int(h) * 60 + int(m)

@dataclass
class Usage:
    today_minutes: float = 0.0
    week_minutes: float = 0.0

@dataclass
class Decision:
    login_allowed: bool = True
    reason: str = ""
    minutes_left: float | None = None
    internet_allowed: bool = True
    blocked_apps: list = field(default_factory=list)
    allow_only_apps: list | None = None

def active_exceptions(exceptions, user, kind, now):
    return [e for e in exceptions if e["user"] in (user, "*") and e["kind"] == kind
            and datetime.fromisoformat(e["until"]) > now]

def paused(pauses, user, now):
    return any(p["user"] in (user, "*") and datetime.fromisoformat(p["until"]) > now for p in pauses)

def evaluate(policy, now: datetime, usage: Usage, exceptions=(), pauses=()) -> Decision:
    p = {**DEFAULT_POLICY, **policy}
    p["internet"] = {**DEFAULT_POLICY["internet"], **policy.get("internet", {})}
    p["apps"] = {**DEFAULT_POLICY["apps"], **policy.get("apps", {})}
    user = p.get("id", "")
    d = Decision(blocked_apps=list(p["apps"].get("blocked", [])), allow_only_apps=p["apps"].get("allowOnly"))
    d.internet_allowed = p["internet"]["enabled"]

    if not p["enabled"] or paused(pauses, user, now):
        return Decision(minutes_left=None)          # השהיה = הכול פתוח

    if active_exceptions(exceptions, user, "time", now):
        d.minutes_left = None
        return d                                     # חריג זמן מאושר ע"י הורה

    if p["role"] == "guest" and not p["allowedWindows"] and not p["dailyMinutes"]:
        return d

    wd = str(now.weekday()); cur = now.hour * 60 + now.minute
    wins = p["allowedWindows"].get(wd)
    if p["allowedWindows"] and (wins is None or not any(_hm(a) <= cur < _hm(b) for a, b in wins)):
        d.login_allowed, d.reason = False, "מחוץ לשעות המותרות"
        return d

    left = []
    daily = p["dailyMinutes"].get(wd, p["dailyMinutes"].get("default"))
    if daily is not None: left.append(daily - usage.today_minutes)
    if p["weeklyMinutes"] is not None: left.append(p["weeklyMinutes"] - usage.week_minutes)
    if wins:  # גם לא לחרוג מסוף החלון
        end = max(_hm(b) for a, b in wins if _hm(a) <= cur < _hm(b)); left.append(end - cur)
    if left:
        d.minutes_left = min(left)
        if d.minutes_left <= 0:
            d.login_allowed, d.reason = False, "נגמר הזמן המותר"
    return d

def domain_verdict(policy, host, exceptions=(), now=None, user=""):
    """מחזיר (allowed, reason)."""
    now = now or datetime.now()
    net = {**DEFAULT_POLICY["internet"], **policy.get("internet", {})}
    if any(host == e["value"] or host.endswith("." + e["value"])
           for e in active_exceptions(exceptions, user, "domain", now)):
        return True, "חריג מאושר"
    if not net["enabled"]: return False, "אינטרנט חסום"
    if cat.host_matches(host, net["allowedDomains"]): return True, "ברשימה לבנה"
    if net["allowOnlyDomains"] is not None and not cat.host_matches(host, net["allowOnlyDomains"]):
        return False, "לא ברשימת האתרים המותרים"
    if cat.host_matches(host, net["blockedDomains"]): return False, "אתר חסום ידנית"
    hit = [c for c in cat.categories_of(host) if c in net["blockedCategories"]]
    if hit: return False, "קטגוריה חסומה: " + cat.CATEGORIES[hit[0]]["he"]
    return True, ""

def app_allowed(policy, exe: str, exceptions=(), now=None, user=""):
    now = now or datetime.now()
    exe = exe.lower()
    if any(e["value"].lower() == exe for e in active_exceptions(exceptions, user, "app", now)): return True
    a = {**DEFAULT_POLICY["apps"], **policy.get("apps", {})}
    if exe in [x.lower() for x in a["blocked"]]: return False
    if a["allowOnly"] is not None and exe not in [x.lower() for x in a["allowOnly"]]: return False
    return True
