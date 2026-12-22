namespace FamilyGuard.Core;

/// <summary>הודעות בין המסך לשירות, שורה אחת של JSON לכל הודעה.</summary>
public class Request
{
    public string Cmd { get; set; } = "";
    public string? Password { get; set; }
    public string? NewPassword { get; set; }
    public string? UserId { get; set; }
    public GrantKind Kind { get; set; }
    public string? Value { get; set; }
    public string? Text { get; set; }
    public int Minutes { get; set; }
    public bool On { get; set; }
    public UserPolicy? User { get; set; }
    public List<int>? Warn { get; set; }
}

public class Response
{
    public bool Ok { get; set; } = true;
    public string? Error { get; set; }
    public string? Text { get; set; }
    public Status? Status { get; set; }
    public ParentView? Parent { get; set; }
    public static Response Fail(string e) => new() { Ok = false, Error = e };
}

public class Status
{
    public bool NeedsSetup { get; set; }
    /// <summary>המשתמש המחובר הוא מנהל Windows (רק הוא רשאי לבצע הגדרה ראשונה).</summary>
    public bool IsAdmin { get; set; }
    public string DisplayName { get; set; } = "";
    public string Theme { get; set; } = "clean";
    public bool Managed { get; set; }
    public int? MinutesLeft { get; set; }
    public double UsedToday { get; set; }
    public bool Paused { get; set; }
    public bool Internet { get; set; } = true;
    /// <summary>הזמן נגמר: המסך מציג חלון חוסם עד שההתחברות מנותקת.</summary>
    public string? BlockedReason { get; set; }
    public bool RequestPending { get; set; }
    public List<int> WarnMinutes { get; set; } = new();
    /// <summary>הודעות חד-פעמיות להצגה, למשל "התוכנה חסומה".</summary>
    public List<string> Notices { get; set; } = new();
}

public class ParentView
{
    public List<UserPolicy> Users { get; set; } = new();
    public List<int> WarnMinutes { get; set; } = new();
    public FamilyState State { get; set; } = new();
    public List<WindowsAccount> Accounts { get; set; } = new();
}

public record WindowsAccount(string Name, string FullName, bool IsAdmin, bool Disabled);
