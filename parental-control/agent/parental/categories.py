"""סינון אתרים לפי נושאים.

כאן רק רשימת זרע קטנה לדוגמה. בפועל טוענים רשימות גדולות (ראו docs/DESIGN.he.md):
- UT1 Blacklists (אוניברסיטת טולוז) - רשימות לפי קטגוריות, בחינם
- StevenBlack hosts - פרסומות/תוכנות זדוניות
- DNS מסנן: CleanBrowsing / Cloudflare for Families (1.1.1.3) לתוכן למבוגרים
"""
CATEGORIES = {
    "games":  {"he": "משחקים",  "domains": ["roblox.com", "steampowered.com", "epicgames.com", "miniclip.com", "friv.com", "twitch.tv"]},
    "adult":  {"he": "תוכן למבוגרים / לא צנוע", "domains": []},   # לטעון מ-UT1 "adult"
    "social": {"he": "רשתות חברתיות", "domains": ["facebook.com", "instagram.com", "tiktok.com", "snapchat.com", "x.com"]},
    "video":  {"he": "סרטונים", "domains": ["youtube.com", "netflix.com"]},
    "gambling": {"he": "הימורים", "domains": []},
    "proxy":  {"he": "עקיפת סינון (VPN/Proxy)", "domains": ["hidemyass.com", "proxysite.com"]},
}

def load_list(category: str, domains):
    """הרחבת קטגוריה מרשימה חיצונית (למשל קובץ UT1)."""
    CATEGORIES.setdefault(category, {"he": category, "domains": []})["domains"].extend(domains)

def _match(host: str, domain: str) -> bool:
    return host == domain or host.endswith("." + domain)

def categories_of(host: str):
    host = host.lower().rstrip(".")
    return [c for c, v in CATEGORIES.items() if any(_match(host, d) for d in v["domains"])]

def host_matches(host: str, domains) -> bool:
    host = host.lower().rstrip(".")
    return any(_match(host, d.lower()) for d in domains)
