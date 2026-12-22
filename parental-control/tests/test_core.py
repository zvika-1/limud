import sys, os, tempfile, unittest
from datetime import datetime
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "agent"))
from parental import policy as P
from parental.store import Family
from parental.enforcer import DryRunEnforcer
from parental.agent import tick

MON_16 = datetime(2026, 12, 21, 16, 0)   # יום שני

class T(unittest.TestCase):
    def fam(self):
        f = Family(os.path.join(tempfile.mkdtemp(), "f.json")); f.set_parent_password("abba")
        f.add_user("abba", "dan", "דן", "1234", policy={
            "allowedWindows": {"0": [["15:00", "18:00"]]}, "dailyMinutes": {"default": 60},
            "internet": {"blockedCategories": ["games"]}, "apps": {"blocked": ["game.exe"]}})
        return f

    def test_window_and_quota(self):
        u = self.fam().data["users"]["dan"]
        self.assertTrue(P.evaluate(u, MON_16, P.Usage(10)).login_allowed)
        self.assertFalse(P.evaluate(u, datetime(2026,12,21,19,0), P.Usage()).login_allowed)
        self.assertFalse(P.evaluate(u, MON_16, P.Usage(60)).login_allowed)
        self.assertFalse(P.evaluate(u, datetime(2026,12,22,16,0), P.Usage()).login_allowed)  # שלישי: אין חלון

    def test_exception_needs_parent(self):
        f = self.fam()
        with self.assertRaises(PermissionError): f.grant_exception("x", "dan", "time", "", 30, MON_16)
        f.grant_exception("abba", "dan", "time", "", 30, MON_16)
        d = P.evaluate(f.data["users"]["dan"], MON_16, P.Usage(99), f.data["exceptions"])
        self.assertTrue(d.login_allowed)

    def test_pause(self):
        f = self.fam(); f.pause("abba", "*", 60, MON_16)
        self.assertTrue(P.evaluate(f.data["users"]["dan"], datetime(2026,12,21,16,30), P.Usage(99), pauses=f.data["pauses"]).login_allowed)

    def test_domains(self):
        u = self.fam().data["users"]["dan"]
        self.assertFalse(P.domain_verdict(u, "www.roblox.com")[0])
        self.assertTrue(P.domain_verdict(u, "wikipedia.org")[0])

    def test_guest_and_unknown_user(self):
        f = self.fam(); f.add_user("abba", "guest", "אורח", role="guest", policy={"internet": {"blockedCategories": ["adult"]}})
        e = DryRunEnforcer()
        self.assertTrue(tick(f, e, "guest", MON_16).login_allowed)
        self.assertIsNone(tick(f, e, "stranger", MON_16)); self.assertEqual(e.log[-1][0], "lock")

    def test_app_blocked(self):
        u = self.fam().data["users"]["dan"]
        self.assertFalse(P.app_allowed(u, "Game.exe")); self.assertTrue(P.app_allowed(u, "word.exe"))

if __name__ == "__main__": unittest.main()
