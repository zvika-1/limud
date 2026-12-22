"""לולאת האייג'נט. ברירת מחדל: בדיקה כל 30 שניות, אזהרה 5 דקות לפני סיום."""
import getpass, time
from datetime import datetime
from . import policy as P

def tick(family, enforcer, wuser, now, interval_min=0.5):
    u = family.user_by_windows(wuser)
    if u is None:
        enforcer.lock("משתמש לא מוכר: אין שימוש במחשב ללא משתמש"); return None
    family.add_usage(u["id"], interval_min, now)
    d = P.evaluate(u, now, family.usage(u["id"], now), family.data["exceptions"], family.data["pauses"])
    if not d.login_allowed:
        enforcer.lock(d.reason)
    else:
        if d.minutes_left is not None and 0 < d.minutes_left <= 5:
            enforcer.warn(f"נשארו {int(d.minutes_left)} דקות")
        for exe in enforcer.running():
            if not P.app_allowed(u, exe, family.data["exceptions"], now, u["id"]):
                enforcer.kill(exe)
    return d

def run(family, enforcer):  # pragma: no cover
    while True:
        tick(family, enforcer, getpass.getuser(), datetime.now()); family.save(); time.sleep(30)
