using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using FamilyGuard.Core;
namespace FamilyGuard.Service;

/// <summary>קריאות ל-Windows: התחברויות פעילות וחשבונות מקומיים.</summary>
static class Native
{
    // ---------- התחברויות ----------
    [StructLayout(LayoutKind.Sequential)]
    struct WTS_SESSION_INFO { public int SessionId; public IntPtr Name; public int State; }

    [DllImport("wtsapi32", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "WTSEnumerateSessionsW")]
    static extern bool WTSEnumerateSessions(IntPtr server, int reserved, int version, out IntPtr info, out int count);
    [DllImport("wtsapi32", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "WTSQuerySessionInformationW")]
    static extern bool WTSQuerySessionInformation(IntPtr server, int session, int cls, out IntPtr buf, out int bytes);
    [DllImport("wtsapi32")] static extern void WTSFreeMemory(IntPtr p);
    [DllImport("wtsapi32", SetLastError = true)] public static extern bool WTSDisconnectSession(IntPtr server, int session, bool wait);
    [DllImport("wtsapi32", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "WTSSendMessageW")]
    public static extern bool WTSSendMessage(IntPtr server, int session, string title, int titleBytes, string msg, int msgBytes, int style, int timeout, out int response, bool wait);
    [DllImport("kernel32", SetLastError = true)]
    public static extern bool GetNamedPipeClientSessionId(SafeHandle pipe, out int session);

    const int Active = 0, WTSUserName = 5, WTSSessionInfoEx = 25;

    public static List<int> ActiveSessionIds()
    {
        if (!WTSEnumerateSessions(IntPtr.Zero, 0, 1, out var p, out var n)) throw new Win32Exception();
        try
        {
            var size = Marshal.SizeOf<WTS_SESSION_INFO>();
            return Enumerable.Range(0, n).Select(i => Marshal.PtrToStructure<WTS_SESSION_INFO>(p + i * size))
                .Where(s => s.State == Active).Select(s => s.SessionId).ToList();
        }
        finally { WTSFreeMemory(p); }
    }

    public static string SessionUser(int session)
    {
        if (!WTSQuerySessionInformation(IntPtr.Zero, session, WTSUserName, out var p, out _)) return "";
        try { return Marshal.PtrToStringUni(p) ?? ""; } finally { WTSFreeMemory(p); }
    }

    public static bool SessionLocked(int session)
    {
        if (!WTSQuerySessionInformation(IntPtr.Zero, session, WTSSessionInfoEx, out var p, out _)) return false;
        // Level(4) + יישור(4) + SessionId(4) + State(4) + Flags(4). Flags: 0=נעול, 1=פתוח
        try { return Marshal.ReadInt32(p) == 1 && Marshal.ReadInt32(p, 16) == 0; } finally { WTSFreeMemory(p); }
    }

    // ---------- קבצי תהליכים ----------
    [DllImport("kernel32", SetLastError = true)] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "QueryFullProcessImageNameW")]
    static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder sb, ref int size);

    public static string? ProcessPath(int pid)
    {
        var h = OpenProcess(0x1000, false, pid);
        if (h == IntPtr.Zero) return null;
        try { var sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageName(h, 0, sb, ref n) ? sb.ToString() : null; }
        finally { CloseHandle(h); }
    }

    // ---------- חשבונות מקומיים ----------
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct USER_INFO_1
    {
        public string name; public string? password; public int age; public int priv;
        public string? home; public string? comment; public int flags; public string? script;
    }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct USER_INFO_20 { public string name; public string fullName; public string comment; public int flags; public int id; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct USER_INFO_1003 { public string? password; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct LOCALGROUP_MEMBERS_INFO_3 { public string name; }

    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetUserEnum(string? server, int level, int filter, out IntPtr buf, int max, out int read, out int total, IntPtr resume);
    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetUserAdd(string? server, int level, ref USER_INFO_1 u, out int parm);
    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetUserDel(string? server, string name);
    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetUserSetInfo(string? server, string name, int level, ref USER_INFO_1003 u, out int parm);
    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetLocalGroupAddMembers(string? server, string group, int level, ref LOCALGROUP_MEMBERS_INFO_3 m, int count);
    [DllImport("netapi32", CharSet = CharSet.Unicode)] static extern int NetUserGetLocalGroups(string? server, string user, int level, int flags, out IntPtr buf, int max, out int read, out int total);
    [DllImport("netapi32")] static extern int NetApiBufferFree(IntPtr p);

    static string GroupName(WellKnownSidType t) =>
        ((NTAccount)new SecurityIdentifier(t, null).Translate(typeof(NTAccount))).Value.Split('\\').Last();
    static readonly Lazy<string> Admins = new(() => GroupName(WellKnownSidType.BuiltinAdministratorsSid));

    /// <summary>null = לא ניתן לבדוק (למשל חשבון של ארגון).</summary>
    public static bool? IsAdmin(string user)
    {
        // דגל 1 = כולל חברות עקיפה בקבוצה
        if (NetUserGetLocalGroups(null, user, 0, 1, out var p, -1, out var n, out _) != 0) return null;
        try
        {
            return Enumerable.Range(0, n).Any(i =>
                string.Equals(Marshal.PtrToStringUni(Marshal.ReadIntPtr(p, i * IntPtr.Size)), Admins.Value, StringComparison.OrdinalIgnoreCase));
        }
        finally { NetApiBufferFree(p); }
    }

    public static List<WindowsAccount> Accounts()
    {
        int rc = NetUserEnum(null, 20, 2, out var p, -1, out var n, out _, IntPtr.Zero);
        if (rc != 0) throw new Win32Exception(rc);
        try
        {
            var size = Marshal.SizeOf<USER_INFO_20>();
            return Enumerable.Range(0, n).Select(i => Marshal.PtrToStructure<USER_INFO_20>(p + i * size))
                .Where(u => u.id >= 1000 || u.id == 500)            // בלי חשבונות פנימיים של Windows
                .Select(u => new WindowsAccount(u.name, u.fullName, IsAdmin(u.name) ?? false, (u.flags & 2) != 0)).ToList();
        }
        finally { NetApiBufferFree(p); }
    }

    public static void CreateAccount(string name, string? password)
    {
        // סקריפט(1) + ללא תפוגה(0x10000); לאורח: בלי סיסמה חובה(0x20) ואי אפשר לשנות(0x40)
        var u = new USER_INFO_1 { name = name, password = password, priv = 1, flags = 0x10001 | (password is null ? 0x60 : 0), comment = "Family Guard" };
        Check(NetUserAdd(null, 1, ref u, out _));
        var m = new LOCALGROUP_MEMBERS_INFO_3 { name = Environment.MachineName + "\\" + name };
        int rc = NetLocalGroupAddMembers(null, GroupName(WellKnownSidType.BuiltinUsersSid), 3, ref m, 1);
        if (rc is not (0 or 1378)) { NetUserDel(null, name); Check(rc); }
    }

    public static void SetPassword(string name, string? password)
    {
        var u = new USER_INFO_1003 { password = password ?? "" };
        Check(NetUserSetInfo(null, name, 1003, ref u, out _));
    }

    static void Check(int rc)
    {
        if (rc == 0) return;
        throw rc switch
        {
            2224 => new UserError("כבר קיים חשבון בשם הזה"),
            2202 => new UserError("Windows לא מקבל את השם הזה"),
            2245 or 1325 => new UserError("Windows לא מקבל את הסיסמה. נסו סיסמה ארוכה יותר, עם אותיות ומספרים"),
            2221 => new UserError("החשבון לא קיים ב-Windows"),
            _ => new Win32Exception(rc)
        };
    }
}
