using FamilyGuard.Core;

public class GuardTests
{
    class FakeOs : IPlatform
    {
        public List<Session> S = []; public List<Proc> P = []; public List<int> Killed = [], Gone = [];
        public List<string> Msg = [], Created = []; public Dictionary<string, bool> Net = [];
        public IReadOnlyList<Session> ActiveSessions() => S;
        public IReadOnlyList<Proc> Processes(int s) => P;
        public void Kill(int pid) => Killed.Add(pid);
        public void Disconnect(int s) => Gone.Add(s);
        public void ShowMessage(int s, string t) => Msg.Add(t);
        public void SetInternetBlocked(string u, bool b) => Net[u] = b;
        public IReadOnlyList<WindowsAccount> Accounts() => [];
        public void CreateAccount(string n, string? p) => Created.Add(n + ":" + p);
        public void SetAccountPassword(string n, string? p) { }
    }

    readonly FakeOs os = new(); readonly Family f; readonly Guard g; int saves;
    DateTimeOffset now = new(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
    readonly UserPolicy dan = new() { Id = "dan", DisplayName = "דן", WindowsUser = "Dan" };

    public GuardTests()
    {
        f = new(new() { TimeZoneId = "UTC", Users = [dan] }, new());
        g = new(f, os, () => saves++, () => saves++);
        f.SetUp("secret1", now); f.Config.TimeZoneId = "UTC";
        os.S.Add(new(1, "DAN", false, false));
    }
    void Run(double seconds) { for (double t = 0; t < seconds; t += 5) { g.Tick(now, TimeSpan.FromSeconds(5)); now = now.AddSeconds(5); } }
    Response Send(Request r, string who = "Dan", bool admin = false) => g.Handle(r, who, admin, now);
    Status Poll() => Send(new() { Cmd = "status" }).Status!;

    [Fact] public void ParentAdminIsNeverLockedOut_StrangerIs()
    {
        os.S = [new(2, "Mom", true, false)]; Run(300); Assert.Empty(os.Gone);
        os.S = [new(3, "Stranger", false, false)]; Run(120); Assert.Contains(3, os.Gone);
    }

    [Fact] public void NothingHappensBeforeSetup()
    {
        var g2 = new Guard(new(new(), new()), os, () => { }, () => { });
        os.S = [new(3, "Stranger", false, false)];
        for (int i = 0; i < 50; i++) g2.Tick(now.AddSeconds(i * 5), TimeSpan.FromSeconds(5));
        Assert.Empty(os.Gone);
        Assert.False(g2.Handle(new() { Cmd = "setup", NewPassword = "secret1" }, "Dan", false, now).Ok);
        Assert.NotNull(g2.Handle(new() { Cmd = "setup", NewPassword = "secret1" }, "Mom", true, now).Text);
    }

    [Fact] public void WarnsAtFiveAndOne_ThenDisconnects_ThenShortGrace()
    {
        dan.DailyMinutes[0] = 6;
        var notices = new List<string>();
        for (int i = 0; i < 71; i++) { Run(5); notices.AddRange(Poll().Notices); }
        Assert.Equal(2, notices.Count);
        Assert.Empty(os.Gone);
        Run(15); Assert.Equal("הזמן היומי נגמר", Poll().BlockedReason);
        Run(60); Assert.Single(os.Gone);
        os.Gone.Clear(); Run(20); Assert.NotEmpty(os.Gone);   // כניסה מחדש: רק 10 שניות
    }

    [Fact] public void ParentPasswordOnTheSpotExtends()
    {
        dan.DailyMinutes[0] = 0; Run(10); Assert.NotNull(Poll().BlockedReason);
        Assert.False(Send(new() { Cmd = "grant", Password = "wrong", Minutes = 30 }).Ok);
        Assert.True(Send(new() { Cmd = "grant", Password = "secret1", Minutes = 30 }).Ok);
        Run(120); Assert.Empty(os.Gone); Assert.Null(Poll().BlockedReason);
    }

    [Fact] public void LockedScreenDoesNotCount()
    {
        os.S = [new(1, "Dan", false, true)]; Run(60); Assert.Equal(0, f.UsedToday(dan, now));
        os.S = [new(1, "Dan", false, false)]; Run(60); Assert.Equal(1, f.UsedToday(dan, now), 3);
    }

    [Fact] public void KillsBlockedAndRenamed_NeverCritical()
    {
        dan.Apps = [new() { Exe = "game.exe" }, new() { Exe = "explorer.exe" }];
        os.P = [new(10, "game.exe", null, false), new(11, "homework.exe", "GAME.EXE", false), new(12, "explorer.exe", null, true), new(13, "word.exe", null, false)];
        Run(5); Assert.Equal([10, 11], os.Killed);
    }

    [Fact] public void HomeworkKeepsWindowsParts()
    {
        dan.HomeworkMode = true; dan.HomeworkApps = ["word.exe"];
        os.P = [new(1, "word.exe", null, false), new(2, "taskhostw.exe", null, true), new(3, "chrome.exe", null, false)];
        Run(5); Assert.Equal([3], os.Killed);
    }

    [Fact] public void InternetFollowsPolicyAndIsReleasedOnRemove()
    {
        dan.InternetEnabled = false; Run(5); Assert.True(os.Net["Dan"]);
        Send(new() { Cmd = "grant", Password = "secret1", Kind = GrantKind.Internet, Minutes = 1 });
        Run(5); Assert.False(os.Net["Dan"]); Run(65); Assert.True(os.Net["Dan"]);
        Send(new() { Cmd = "removeuser", Password = "secret1", UserId = "dan" }); Assert.False(os.Net["Dan"]);
    }

    [Theory, InlineData("view"), InlineData("grant"), InlineData("pause"), InlineData("lock"), InlineData("nonet"), InlineData("saveuser"),
     InlineData("removeuser"), InlineData("createaccount"), InlineData("accountpassword"), InlineData("warn"), InlineData("parentpassword"), InlineData("deny")]
    public void EveryParentCommandNeedsPassword(string cmd)
    {
        var r = Send(new() { Cmd = cmd, UserId = "dan", Minutes = 5, NewPassword = "hacked1", Value = "x" });
        Assert.False(r.Ok); Assert.Null(r.Parent); Assert.Empty(os.Created);
        f.RequireParent("secret1", "mom", now);
    }

    [Fact] public void ViewDoesNotLeakHashes_AndCreatesAccounts()
    {
        var r = Send(new() { Cmd = "createaccount", Password = "secret1", Value = "Noa", Text = "נועה", NewPassword = "1234" });
        Assert.True(r.Ok, r.Error); Assert.Equal(["Noa:1234"], os.Created);
        Assert.DoesNotContain("Hash", Json.To(r));
        Assert.False(Send(new() { Cmd = "createaccount", Password = "secret1", Value = "a/b", NewPassword = "1" }).Ok);
        Assert.True(Send(new() { Cmd = "createaccount", Password = "secret1", Value = "Guest1", On = true }).Ok);
        Assert.Equal("Guest1:", os.Created[1]);
    }

    [Fact] public void MessageShownByWindowsWhenUiClosed()
    { dan.DailyMinutes[0] = 5; Run(5); Assert.Single(os.Msg); }

    [Fact] public void HoursTextRoundTrip()
    {
        Assert.Equal("15:00-18:00, 19:30-24:00", HoursText.Format(HoursText.Parse("15-18:00,19:30-24")));
        foreach (var bad in new[] { "abc", "18-15", "25-26", "10:75-11" }) Assert.Throws<UserError>(() => HoursText.Parse(bad));
    }
}
