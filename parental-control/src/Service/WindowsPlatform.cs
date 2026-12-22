using System.Collections.Concurrent;
using System.Diagnostics;
using System.Security.Principal;
using FamilyGuard.Core;
namespace FamilyGuard.Service;

class WindowsPlatform(Action<string> log) : IPlatform
{
    const string RulePrefix = "FamilyGuard-NoInternet-";
    static readonly string Win = Environment.GetFolderPath(Environment.SpecialFolder.Windows).TrimEnd('\\') + "\\";
    static readonly string[] SystemDirs = ["System32\\", "SysWOW64\\", "SystemApps\\", "ImmersiveControlPanel\\", "WinSxS\\"];
    readonly ConcurrentDictionary<string, string?> _original = new(StringComparer.OrdinalIgnoreCase);

    public IReadOnlyList<Session> ActiveSessions() =>
        Native.ActiveSessionIds().Select(id => (id, user: Native.SessionUser(id))).Where(x => x.user != "")
            // לא ניתן לבדוק? מתייחסים כמנהל, כדי לא לנעול הורה בטעות
            .Select(x => new Session(x.id, x.user, Native.IsAdmin(x.user) ?? true, Native.SessionLocked(x.id))).ToList();

    public IReadOnlyList<Proc> Processes(int session)
    {
        var list = new List<Proc>();
        foreach (var p in Process.GetProcesses())
            using (p)
            {
                try
                {
                    if (p.SessionId != session) continue;
                    var path = Native.ProcessPath(p.Id);
                    if (path is null) { list.Add(new(p.Id, p.ProcessName + ".exe", null, true)); continue; }
                    bool system = IsSystem(path);
                    list.Add(new(p.Id, Path.GetFileName(path), system ? null : _original.GetOrAdd(path, Original), system));
                }
                catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) { }  // נסגר בינתיים
            }
        return list;
    }

    static bool IsSystem(string path)
    {
        if (path.StartsWith(AppContext.BaseDirectory, StringComparison.OrdinalIgnoreCase)) return true;
        if (!path.StartsWith(Win, StringComparison.OrdinalIgnoreCase)) return false;
        var rest = path[Win.Length..];
        return !rest.Contains('\\') || SystemDirs.Any(d => rest.StartsWith(d, StringComparison.OrdinalIgnoreCase));
    }

    static string? Original(string path)
    {
        try { return FileVersionInfo.GetVersionInfo(path).OriginalFilename; } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }

    public void Kill(int pid)
    {
        try { using var p = Process.GetProcessById(pid); p.Kill(); } catch (ArgumentException) { }   // כבר נסגר
    }

    public void Disconnect(int session)
    {
        if (!Native.WTSDisconnectSession(IntPtr.Zero, session, false)) throw new System.ComponentModel.Win32Exception();
    }

    public void ShowMessage(int session, string text)
    {
        const string title = "Family Guard";
        // MB_ICONINFORMATION | MB_RTLREADING | MB_RIGHT | MB_TOPMOST
        Native.WTSSendMessage(IntPtr.Zero, session, title, title.Length * 2, text, text.Length * 2, 0x40 | 0x100000 | 0x80000 | 0x40000, 30, out _, false);
    }

    /// <summary>כלל בחומת האש של Windows שחל רק על המשתמש הזה. נשאר גם אם השירות נעצר.</summary>
    public void SetInternetBlocked(string windowsUser, bool blocked)
    {
        string sid;
        try { sid = new NTAccount(Environment.MachineName, windowsUser).Translate(typeof(SecurityIdentifier)).Value; }
        catch (IdentityNotMappedException) { log($"החשבון {windowsUser} לא קיים"); return; }
        dynamic policy = Activator.CreateInstance(Type.GetTypeFromProgID("HNetCfg.FwPolicy2", true)!)!;
        var name = RulePrefix + sid;
        policy.Rules.Remove(name);                  // לא זורק שגיאה אם הכלל לא קיים
        if (!blocked) return;
        dynamic rule = Activator.CreateInstance(Type.GetTypeFromProgID("HNetCfg.FWRule", true)!)!;
        rule.Name = name;
        rule.Description = "Family Guard: " + windowsUser;
        rule.Direction = 2;                         // יוצא
        rule.Action = 0;                            // חסימה
        rule.Profiles = int.MaxValue;               // כל סוגי הרשתות
        rule.LocalUserAuthorizedList = $"D:(A;;CC;;;{sid})";
        rule.Enabled = true;
        policy.Rules.Add(rule);
    }

    public static void RemoveAllRules()
    {
        dynamic policy = Activator.CreateInstance(Type.GetTypeFromProgID("HNetCfg.FwPolicy2", true)!)!;
        var names = new List<string>();
        foreach (dynamic r in policy.Rules) if (r.Name is string n && n.StartsWith(RulePrefix)) names.Add(n);
        foreach (var n in names) policy.Rules.Remove(n);
    }

    public IReadOnlyList<WindowsAccount> Accounts() => Native.Accounts();
    public void CreateAccount(string name, string? password) => Native.CreateAccount(name, password);
    public void SetAccountPassword(string name, string? password) => Native.SetPassword(name, password);
}
