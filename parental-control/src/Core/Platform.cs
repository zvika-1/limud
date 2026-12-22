namespace FamilyGuard.Core;

public record Session(int Id, string User, bool IsAdmin, bool Locked);
/// <param name="System">קובץ של Windows עצמו, או של Family Guard.</param>
public record Proc(int Pid, string Exe, string? OriginalName, bool System);

/// <summary>כל מה שהתוכנה עושה במערכת ההפעלה. ב-Windows המימוש ב-Service; בבדיקות יש מימוש מדומה.</summary>
public interface IPlatform
{
    IReadOnlyList<Session> ActiveSessions();
    IReadOnlyList<Proc> Processes(int session);
    void Kill(int pid);
    /// <summary>מחזיר את המחשב למסך הכניסה. התוכנות והקבצים של הילד נשארים פתוחים.</summary>
    void Disconnect(int session);
    void ShowMessage(int session, string text);
    void SetInternetBlocked(string windowsUser, bool blocked);
    IReadOnlyList<WindowsAccount> Accounts();
    void CreateAccount(string name, string? password);
    void SetAccountPassword(string name, string? password);
}
