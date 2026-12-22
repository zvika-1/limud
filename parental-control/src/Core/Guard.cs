namespace FamilyGuard.Core;

/// <summary>הלב: בודק כל כמה שניות מי מחובר ואוכף, ומטפל בבקשות מהמסך.</summary>
public class Guard(Family family, IPlatform os, Action saveConfig, Action saveState, Action<string>? log = null)
{
    class Live
    {
        public int? LastLeft;
        public DateTimeOffset? BlockedAt, LastLongGrace;
        public TimeSpan Grace;
        public DateTimeOffset LastPoll;
        public readonly List<string> Notices = new();
        public readonly Dictionary<string, DateTimeOffset> AppNotice = new();
    }

    static readonly TimeSpan LongGrace = TimeSpan.FromSeconds(60), ShortGrace = TimeSpan.FromSeconds(10);
    // סגירה של אלה מפילה את Windows או את שולחן העבודה
    static readonly HashSet<string> Critical = new(StringComparer.OrdinalIgnoreCase)
    { "explorer.exe", "csrss.exe", "winlogon.exe", "wininit.exe", "dwm.exe", "svchost.exe", "sihost.exe", "lsass.exe",
      "services.exe", "smss.exe", "fontdrvhost.exe", "ctfmon.exe", "logonui.exe", "familyguard.app.exe", "familyguard.service.exe" };

    readonly object _lock = new();
    readonly Dictionary<string, Live> _live = new(StringComparer.OrdinalIgnoreCase);
    readonly Dictionary<string, bool> _netBlocked = new(StringComparer.OrdinalIgnoreCase);
    DateTimeOffset _lastSave, _lastPrune;

    Live Of(string user) => _live.TryGetValue(user, out var l) ? l : _live[user] = new();

    // ---------- ניטור ----------

    public void Tick(DateTimeOffset now, TimeSpan elapsed)
    {
        lock (_lock)
        {
            if (!family.IsSetUp) return;            // לפני הגדרה ראשונה לא נוגעים בכלום
            family.GuardClock(now);
            foreach (var u in family.Config.Users) Try("internet", () => ApplyInternet(u, now));
            foreach (var s in os.ActiveSessions()) Try("session", () => TickSession(s, now, elapsed));
            if (now - _lastPrune > TimeSpan.FromHours(6) || now < _lastPrune) { family.Prune(now); _lastPrune = now; }
            if (now - _lastSave > TimeSpan.FromMinutes(1) || now < _lastSave) { saveState(); _lastSave = now; }
        }
    }

    void Try(string what, Action a) { try { a(); } catch (Exception e) { log?.Invoke($"{what}: {e}"); } }

    void ApplyInternet(UserPolicy u, DateTimeOffset now)
    {
        bool block = !family.Evaluate(u, now).Internet;
        if (_netBlocked.TryGetValue(u.WindowsUser, out var cur) && cur == block) return;
        os.SetInternetBlocked(u.WindowsUser, block);
        _netBlocked[u.WindowsUser] = block;
    }

    void TickSession(Session s, DateTimeOffset now, TimeSpan elapsed)
    {
        var live = Of(s.User);
        var u = family.ByWindowsUser(s.User);
        if (u is null)
        {
            // חשבון מנהל שלא הוגדר הוא הורה. לעולם לא נועלים אותו, כדי שההורים לא יינעלו בחוץ.
            if (!s.IsAdmin) Block(s, live, "החשבון הזה לא הוגדר על ידי ההורים", now);
            return;
        }
        if (u.Role == Role.Parent) return;

        var d = family.Evaluate(u, now);
        if (!d.Allowed) { Block(s, live, d.Reason, now); return; }
        live.BlockedAt = null;
        if (s.Locked) return;                       // מסך נעול לא נספר כזמן שימוש

        Warn(s, live, d, now);

        var procs = os.Processes(s.Id);
        foreach (var p in procs)
        {
            if (Critical.Contains(PolicyEngine.NormalizeExe(p.Exe))) continue;
            var name = Names(p).FirstOrDefault(n => Reason(u, n, p, now) is not null);
            if (name is null) continue;
            Try("kill", () => os.Kill(p.Pid));
            if (!live.AppNotice.TryGetValue(name, out var last) || now - last > TimeSpan.FromMinutes(1))
            {
                live.AppNotice[name] = now;
                Notify(s, live, $"{Title(p.Exe)}: {Reason(u, name, p, now)}", now);
                family.Audit(u.DisplayName, $"נחסמה תוכנה: {p.Exe}", now);
            }
        }
        family.AddUsage(u, elapsed.TotalMinutes, procs.Where(p => !p.System).Select(p => p.Exe), now);
    }

    string? Reason(UserPolicy u, string name, Proc p, DateTimeOffset now)
    {
        // במצב שיעורי בית לא סוגרים רכיבי Windows, אלא אם ההורה חסם אותם במפורש
        if (p.System && !u.Apps.Any(a => PolicyEngine.NormalizeExe(a.Exe) == PolicyEngine.NormalizeExe(name))) return null;
        return family.AppBlockReason(u, name, now);
    }

    /// <summary>שם הקובץ, וגם השם המקורי שבתוכו, כדי ששינוי שם לא יעקוף חסימה מפורשת.</summary>
    IEnumerable<string> Names(Proc p)
    {
        yield return p.Exe;
        if (p.OriginalName is { Length: > 0 } o && family.Config.Users.SelectMany(u => u.Apps)
                .Any(a => PolicyEngine.NormalizeExe(a.Exe) == PolicyEngine.NormalizeExe(o))) yield return o;
    }

    static string Title(string exe) => Path.GetFileNameWithoutExtension(exe);

    void Warn(Session s, Live live, Decision d, DateTimeOffset now)
    {
        if (d.MinutesLeft is { } left)
        {
            // אזהרה אחת לכל סף, גם אם כמה ספים נחצו יחד
            var hit = family.Config.WarnMinutes.Where(w => left <= w && (live.LastLeft is null || live.LastLeft > w)).DefaultIfEmpty(0).Min();
            if (hit > 0) Notify(s, live, left == 1 ? "נשארה דקה אחת. כדאי לשמור את העבודה" : $"נשארו {left} דקות. כדאי לשמור את העבודה", now);
        }
        live.LastLeft = d.MinutesLeft;
    }

    void Block(Session s, Live live, string reason, DateTimeOffset now)
    {
        live.LastLeft = null;
        if (live.BlockedAt is null)
        {
            live.BlockedAt = now;
            // דקה אחת להזנת סיסמת הורה, אבל לא בכל כניסה מחדש, כדי שלא יצברו כך זמן
            bool longOk = live.LastLongGrace is null || now - live.LastLongGrace > TimeSpan.FromMinutes(10);
            live.Grace = longOk ? LongGrace : ShortGrace;
            if (longOk) live.LastLongGrace = now;
            if (!HasUi(live, now)) os.ShowMessage(s.Id, reason);
            family.Audit(s.User, $"נעילה: {reason}", now);
        }
        if (s.Locked) return;
        if (now - live.BlockedAt >= live.Grace) { os.Disconnect(s.Id); live.BlockedAt = null; }
    }

    static bool HasUi(Live l, DateTimeOffset now) => now - l.LastPoll < TimeSpan.FromSeconds(20);

    void Notify(Session s, Live live, string text, DateTimeOffset now)
    {
        if (HasUi(live, now)) live.Notices.Add(text);
        else os.ShowMessage(s.Id, text);            // המסך שלנו נסגר? Windows יציג את ההודעה
    }

    // ---------- בקשות מהמסך ----------

    public Response Handle(Request r, string windowsUser, bool isAdmin, DateTimeOffset now)
    {
        lock (_lock)
        {
            try { return Dispatch(r, windowsUser, isAdmin, now); }
            catch (UserError e) { saveState(); return Response.Fail(e.Message); }
            catch (Exception e) { log?.Invoke($"{r.Cmd}: {e}"); return Response.Fail("אירעה תקלה. הפרטים נשמרו ביומן התוכנה"); }
        }
    }

    Response Dispatch(Request r, string who, bool admin, DateTimeOffset now)
    {
        var me = family.ByWindowsUser(who);
        switch (r.Cmd)
        {
            case "status": return new() { Status = StatusOf(me, who, admin, now) };
            case "request":
                if (me is null) throw new UserError("החשבון לא מנוהל");
                family.AddRequest(me, r.Kind, r.Value ?? "", r.Text ?? "", now);
                saveState(); return new();
            case "theme":
                if (me is null) throw new UserError("החשבון לא מנוהל");
                me.Theme = r.Value is { Length: < 30 } v ? v : "clean";
                saveConfig(); return new();
            case "setup":
                if (!admin) throw new UserError("את ההגדרה הראשונה עושים מחשבון ההורה (מנהל המחשב)");
                var code = family.SetUp(r.NewPassword ?? "", now);
                Save(); return new() { Text = code };
            case "recover":
                var next = family.Recover(r.Value, r.NewPassword ?? "", who, now);
                Save(); return new() { Text = next };
        }

        family.RequireParent(r.Password, who, now);
        string? text = null;
        switch (r.Cmd)
        {
            case "view": break;
            case "grant": family.Grant(r.UserId ?? me?.Id ?? "", r.Kind, r.Value ?? "", r.Minutes, now); break;
            case "deny": family.State.Requests.RemoveAll(q => q.Id == r.Value); break;
            case "pause": family.SetOverride(family.State.Pauses, r.UserId ?? "*", r.Minutes, "השהיית חסימות", now); break;
            case "lock": family.SetOverride(family.State.Locks, r.UserId ?? "*", r.Minutes, "נעילה", now); break;
            case "nonet": family.SetOverride(family.State.NoInternet, r.UserId ?? "*", r.Minutes, "ניתוק אינטרנט", now); break;
            case "saveuser":
                var u = r.User ?? throw new UserError("חסרים פרטי משתמש");
                var old = family.Config.Users.FirstOrDefault(x => x.Id == u.Id);
                if (old is not null && !old.WindowsUser.Equals(u.WindowsUser, StringComparison.OrdinalIgnoreCase)) OpenInternet(old);
                family.SaveUser(u, now);
                break;
            case "removeuser":
                OpenInternet(family.ById(r.UserId));
                family.RemoveUser(r.UserId, now);
                break;
            case "createaccount":
                var name = CheckAccountName(r.Value);
                if (string.IsNullOrEmpty(r.NewPassword) && !r.On) throw new UserError("חסרה סיסמה. רק לחשבון אורח אין סיסמה");
                os.CreateAccount(name, r.On ? null : r.NewPassword);
                family.SaveUser(new() { WindowsUser = name, DisplayName = r.Text ?? name, Role = r.On ? Role.Guest : Role.Child }, now);
                break;
            case "accountpassword":
                if (string.IsNullOrEmpty(r.NewPassword)) throw new UserError("חסרה סיסמה");
                var target = family.ById(r.UserId);
                os.SetAccountPassword(target.WindowsUser, r.NewPassword);
                family.Audit(target.DisplayName, "סיסמת הכניסה הוחלפה", now);
                break;
            case "warn":
                family.Config.WarnMinutes = (r.Warn ?? []).Where(m => m is > 0 and <= 120).Distinct().OrderDescending().ToList();
                break;
            case "parentpassword": family.SetPassword(r.NewPassword ?? ""); family.Audit(who, "סיסמת ההורים הוחלפה", now); break;
            default: throw new UserError("פקודה לא מוכרת");
        }
        if (r.Cmd != "view") Save();
        return new() { Text = text, Parent = ViewOf() };
    }

    void OpenInternet(UserPolicy u) { os.SetInternetBlocked(u.WindowsUser, false); _netBlocked.Remove(u.WindowsUser); }
    void Save() { saveConfig(); saveState(); }

    static string CheckAccountName(string? n)
    {
        n = n?.Trim() ?? "";
        if (n.Length is 0 or > 20 || n.IndexOfAny("\"/\\[]:;|=,+*?<>@".ToCharArray()) >= 0 || n.All(c => c is '.' or ' '))
            throw new UserError("שם המשתמש צריך להיות עד 20 תווים, בלי סימנים מיוחדים");
        return n;
    }

    Status StatusOf(UserPolicy? me, string who, bool admin, DateTimeOffset now)
    {
        var live = Of(who);
        live.LastPoll = now;
        var st = new Status { NeedsSetup = !family.IsSetUp, IsAdmin = admin, DisplayName = me?.DisplayName ?? who, WarnMinutes = family.Config.WarnMinutes };
        if (live.BlockedAt is not null)
            st.BlockedReason = me is null ? "החשבון הזה לא הוגדר על ידי ההורים" : family.Evaluate(me, now) is { Allowed: false } b ? b.Reason : null;
        st.Notices.AddRange(live.Notices);
        live.Notices.Clear();
        if (me is null) return st;
        var d = family.Evaluate(me, now);
        (st.Managed, st.Theme, st.MinutesLeft, st.Paused, st.Internet) = (me.Role != Role.Parent, me.Theme, d.MinutesLeft, d.Paused, d.Internet);
        st.UsedToday = family.UsedToday(me, now);
        st.RequestPending = family.State.Requests.Any(q => q.UserId == me.Id);
        return st;
    }

    ParentView ViewOf() => Json.From<ParentView>(Json.To(new ParentView
    {
        Users = family.Config.Users, WarnMinutes = family.Config.WarnMinutes,
        State = family.State, Accounts = os.Accounts().ToList()
    }));                                            // עותק, כדי שהשליחה לא תתנגש עם הניטור

    public void SaveNow() { lock (_lock) saveState(); }
}
