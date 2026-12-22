using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.Primitives;
using Avalonia.Layout;
using Avalonia.Media;
using FamilyGuard.Core;
using static FamilyGuard.App.Ui;
namespace FamilyGuard.App;

/// <summary>מסך ההורים: משפחה, דוחות, הגדרות.</summary>
public class ParentPanel : DockPanel
{
    readonly IClient _client; string _pw; readonly Action _exit;
    readonly TextBlock _msg = Text("", "Danger");
    
    readonly string[] _tabs = ["המשפחה", "דוחות", "הגדרות"];
    int _tab; UserPolicy? _edit;
    ParentView _v = new();
    static readonly string[] Days = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

    public ParentPanel(IClient client, string pw, Action exit)
    {
        (_client, _pw, _exit) = (client, pw, exit);
        LastChildFill = true; Margin = new(20);
    }

    public async Task Reload() => await Do(new() { Cmd = "view" });

    async Task<bool> Do(Request r, string? done = null)
    {
        r.Password = _pw;
        var res = await _client.Send(r);
        if (res.Parent is not null) _v = res.Parent;
        if (res.Ok) Render();
        _msg.Res(TextBlock.ForegroundProperty, res.Ok ? "Accent" : "Danger");
        _msg.Text = res.Ok ? done ?? "" : res.Error;
        return res.Ok;
    }

    public void Show(int tab, UserPolicy? edit = null) { (_tab, _edit) = (tab, edit is null ? null : Json.From<UserPolicy>(Json.To(edit))); _msg.Text = ""; Render(); }

    void Render()
    {
        Children.Clear();
        var nav = Row(_tabs.Select((t, i) => (Control)Button(t, () => Show(i), i == _tab ? Look.Primary : Look.Plain)).Append(Button("רענון", Reload)).Append(Button("יציאה", _exit)).ToArray());
        nav.Margin = new(0, 0, 0, 8); _msg.Margin = new(0, 0, 0, 8);
        SetDock(nav, Dock.Top); SetDock(_msg, Dock.Top);
        Children.Add(nav); Children.Add(_msg);
        Children.Add(new ScrollViewer { Content = _edit is not null ? Editor(_edit) : _tab switch { 0 => Home(), 1 => Reports(), _ => Settings() }, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled });
    }

    // ---------- המשפחה ----------
    Control Home()
    {
        var now = DateTimeOffset.UtcNow;
        var col = Col();
        foreach (var q in _v.State.Requests)
        {
            Button Yes(int m) => Button($"{m} דקות", () => Do(new() { Cmd = "grant", UserId = q.UserId, Kind = q.Kind, Value = q.Value, Minutes = m }, "אושר"), Look.Primary);
            var card = Card(Text($"{q.UserName} מבקש/ת: {Core.Family.KindName(q.Kind)} {q.Value}", bold: true),
                Text(q.Reason == "" ? "בלי הסבר" : q.Reason, "Muted"), Row(Yes(15), Yes(30), Yes(60), Button("דחייה", () => Do(new() { Cmd = "deny", Value = q.Id }, "נדחה"), Look.Danger)));
            card.Res(Border.BorderBrushProperty, "Accent"); card.BorderThickness = new(2);
            col.Children.Add(card);
        }

        col.Children.Add(Card(Text("לכל המשפחה", bold: true), Override("*", now)));

        foreach (var u in _v.Users)
        {
            var used = PolicyEngine.Usage(_v.State, u.Id, PolicyEngine.DayKey(DateTime.Now)).Minutes;
            var limit = u.DailyMinutes.TryGetValue((int)DateTime.Now.DayOfWeek, out var m) ? $" מתוך {Dur(m)}" : "";
            var role = u.Role switch { Role.Guest => " (אורח)", Role.Parent => " (הורה)", _ => "" };
            var warn = u.Role != Role.Parent && _v.Accounts.Any(a => a.IsAdmin && a.Name.Equals(u.WindowsUser, StringComparison.OrdinalIgnoreCase));
            var card = Card(Text(u.DisplayName + role, bold: true),
                Muted($"היום: {Dur(used)}{limit}" + (u.InternetEnabled ? "" : " · בלי אינטרנט") + (u.HomeworkMode ? " · מצב שיעורי בית" : "") + (u.Enabled ? "" : " · ההגבלות כבויות")));
            var inner = (StackPanel)card.Child!;
            if (warn) inner.Children.Add(Text("שימו לב: החשבון הזה הוא מנהל ב-Windows ויכול לעקוף את ההגבלות.", "Danger", "SmallSize"));
            if (u.Role != Role.Parent)
            {
                Button Plus(int x) => Button($"+{x} דק׳", () => Do(new() { Cmd = "grant", UserId = u.Id, Minutes = x }, $"ל{u.DisplayName} נוספו {x} דקות"));
                inner.Children.Add(Row(Plus(15), Plus(30), Plus(60), Button("הגדרות", () => Show(0, u), Look.Primary)));
                inner.Children.Add(Override(u.Id, now));
            }
            else inner.Children.Add(Button("הגדרות", () => Show(0, u)));
            col.Children.Add(card);
        }
        col.Children.Add(AddUser());
        return col;
    }

    Control Override(string id, DateTimeOffset now)
    {
        var mins = new ComboBox { ItemsSource = new[] { "לחצי שעה", "לשעה", "לשעתיים", "ל-24 שעות" }, SelectedIndex = 1 };
        int M() => new[] { 30, 60, 120, 1440 }[mins.SelectedIndex];
        Control One(string cmd, List<Override> list, string on, string active, Look look)
        {
            var cur = list.FirstOrDefault(o => o.UserId == id && o.Until > now);
            return cur is null ? Button(on, () => Do(new() { Cmd = cmd, UserId = id, Minutes = M() }, "בוצע"), look)
                : Button($"{active} עד {cur.Until.ToLocalTime():HH:mm} · ביטול", () => Do(new() { Cmd = cmd, UserId = id, Minutes = 0 }, "בוטל"), Look.Primary);
        }
        return Row(One("pause", _v.State.Pauses, "השהיית חסימות", "מושהה", Look.Plain), One("nonet", _v.State.NoInternet, "ניתוק אינטרנט", "מנותק", Look.Plain),
            One("lock", _v.State.Locks, "נעילה עכשיו", "נעול", Look.Danger), mins);
    }

    Control AddUser()
    {
        var free = _v.Accounts.Where(a => !a.Disabled && !_v.Users.Any(u => u.WindowsUser.Equals(a.Name, StringComparison.OrdinalIgnoreCase))).ToList();
        var name = Input("למשל: דן"); var login = Input("באנגלית, למשל: Dan"); var pw = Input("סיסמת כניסה", password: true);
        var guest = Check("אורח, בלי סיסמה", false);
        guest.IsCheckedChanged += (_, _) => pw.IsEnabled = guest.IsChecked != true;
        var exist = Row(free.Select(a => (Control)Button(a.Name + (a.IsAdmin ? " (מנהל)" : ""), () => Do(new() { Cmd = "saveuser", User = new() { WindowsUser = a.Name, DisplayName = a.FullName == "" ? a.Name : a.FullName, Role = a.IsAdmin ? Role.Parent : Role.Child } }, "נוסף"))).ToArray());
        var c = Card(Text("משתמש חדש במחשב", bold: true), Row(Field("שם לתצוגה", name), Field("שם משתמש לכניסה", login), Field("סיסמה", pw)), guest,
            Button("יצירת משתמש", async () => { await Do(new() { Cmd = "createaccount", Text = string.IsNullOrWhiteSpace(name.Text) ? null : name.Text, Value = login.Text, NewPassword = pw.Text, On = guest.IsChecked == true }, "המשתמש נוצר ומופיע במסך הכניסה של Windows"); }, Look.Primary));
        if (free.Count > 0) ((StackPanel)c.Child!).Children.AddRange([Muted("חשבונות שכבר קיימים במחשב ועוד לא הוגדרו (לחיצה מוסיפה):"), exist]);
        return c;
    }

    // ---------- הגדרות משתמש ----------
    Control Editor(UserPolicy u)
    {
        var name = Input("", text: u.DisplayName);
        var role = new ComboBox { ItemsSource = new[] { "ילד/ה", "אורח", "הורה (בלי הגבלות)" }, SelectedIndex = (int)u.Role };
        var enabled = Check("ההגבלות פעילות", u.Enabled); var net = Check("אינטרנט מותר", u.InternetEnabled);
        var theme = new ComboBox { ItemsSource = Themes.All.Select(t => t.Name).ToList(), SelectedIndex = Math.Max(0, Array.FindIndex(Themes.All, t => t.Id == u.Theme)) };

        var grid = new Grid { ColumnDefinitions = new("Auto,Auto,Auto,Auto"), RowDefinitions = new(string.Join(",", Enumerable.Repeat("Auto", 8))) };
        void Put(Control c, int row, int col) { c.Margin = new(0, 3, 12, 3); Grid.SetRow(c, row); Grid.SetColumn(c, col); grid.Children.Add(c); }
        Put(Muted("יום"), 0, 0); Put(Muted("מותר"), 0, 1); Put(Muted("שעות (ריק = כל היום)"), 0, 2); Put(Muted("דקות ביום (ריק = בלי הגבלה)"), 0, 3);
        var allow = new CheckBox[7]; var hours = new TextBox[7]; var daily = new TextBox[7];
        for (int d = 0; d < 7; d++)
        {
            var has = u.Hours.TryGetValue(d, out var r);
            var (a, h, m) = (allow[d] = new() { IsChecked = !has || r!.Count > 0 }, hours[d] = Input("15:00-18:00, 19:00-20:30", 260, text: has ? HoursText.Format(r!) : ""), daily[d] = Input("", 110, text: u.DailyMinutes.TryGetValue(d, out var dm) ? dm.ToString() : ""));
            h.FlowDirection = FlowDirection.LeftToRight;
            h.IsEnabled = m.IsEnabled = a.IsChecked == true;
            a.IsCheckedChanged += (_, _) => h.IsEnabled = m.IsEnabled = a.IsChecked == true;
            Put(Text(Days[d]), d + 1, 0); Put(a, d + 1, 1); Put(h, d + 1, 2); Put(m, d + 1, 3);
        }
        var weekly = Input("ריק = בלי הגבלה", 180, text: u.WeeklyMinutes?.ToString() ?? "");
        var copy = Button("העתקת יום ראשון לימים שני עד חמישי", () => { for (int d = 1; d < 5; d++) { allow[d].IsChecked = allow[0].IsChecked; hours[d].Text = hours[0].Text; daily[d].Text = daily[0].Text; } });

        var apps = Col(); var rows = new List<(TextBox Exe, TextBox Min, Control Row)>();
        void AddApp(string exe, string min)
        {
            var e = Input("למשל game.exe", text: exe); e.FlowDirection = FlowDirection.LeftToRight; var m = Input("ריק = חסום", 130, text: min);
            Control row = null!; row = Row(e, m, Text("דקות ביום"), Button("הסרה", () => { apps.Children.Remove(row); rows.RemoveAll(x => x.Row == row); }));
            rows.Add((e, m, row)); apps.Children.Add(row);
        }
        foreach (var a in u.Apps) AddApp(a.Exe, a.DailyMinutes?.ToString() ?? "");
        var seen = _v.State.Usage.GetValueOrDefault(u.Id)?.Values.SelectMany(x => x.Apps.Keys).Distinct(StringComparer.OrdinalIgnoreCase).Order().Take(40).ToList() ?? [];
        var hw = Check("מצב שיעורי בית: רק התוכנות האלה נפתחות", u.HomeworkMode);
        var hwApps = Input("winword.exe, chrome.exe", 420, text: string.Join(", ", u.HomeworkApps)); hwApps.FlowDirection = FlowDirection.LeftToRight;
        var pw = Input("סיסמה חדשה", password: true);

        int? Num(TextBox t, string what)
        {
            if (string.IsNullOrWhiteSpace(t.Text)) return null;
            return int.TryParse(t.Text, out var n) && n is >= 0 and <= 10080 ? n : throw new UserError($"{what}: צריך לכתוב מספר דקות");
        }
        async Task Save()
        {
            try
            {
                u.DisplayName = name.Text ?? ""; u.Role = (Role)role.SelectedIndex; u.Enabled = enabled.IsChecked == true; u.InternetEnabled = net.IsChecked == true;
                u.Theme = Themes.All[theme.SelectedIndex].Id; u.WeeklyMinutes = Num(weekly, "זמן שבועי");
                u.Hours.Clear(); u.DailyMinutes.Clear();
                for (int d = 0; d < 7; d++)
                {
                    if (allow[d].IsChecked != true) { u.Hours[d] = []; continue; }
                    if (HoursText.Parse(hours[d].Text ?? "") is { Count: > 0 } r) u.Hours[d] = r;
                    if (Num(daily[d], "יום " + Days[d]) is { } n) u.DailyMinutes[d] = n;
                }
                u.Apps = rows.Where(x => !string.IsNullOrWhiteSpace(x.Exe.Text)).Select(x => new AppRule { Exe = PolicyEngine.NormalizeExe(x.Exe.Text!), DailyMinutes = Num(x.Min, x.Exe.Text!) }).ToList();
                u.HomeworkMode = hw.IsChecked == true;
                u.HomeworkApps = (hwApps.Text ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).Select(PolicyEngine.NormalizeExe).ToList();
            }
            catch (UserError e) { _msg.Res(TextBlock.ForegroundProperty, "Danger"); _msg.Text = e.Message; return; }
            var keep = _edit; _edit = null;
            if (!await Do(new() { Cmd = "saveuser", User = u }, "נשמר")) _edit = keep;
        }
        bool sure = false; Button del = null!;
        del = Button("הפסקת הניהול של המשתמש", async () =>
        {
            if (!sure) { sure = true; del.Content = "בטוחים? לחיצה נוספת תמחק את ההגדרות והדוחות שלו"; return; }
            _edit = null; await Do(new() { Cmd = "removeuser", UserId = u.Id }, "הוסר. החשבון עצמו נשאר ב-Windows");
        }, Look.Danger);

        var res = Col(Row(Button("שמירה", Save, Look.Primary), Button("ביטול", () => Show(0))),
            Card(Text("פרטים", bold: true), Row(Field("שם לתצוגה", name), Field("סוג", role), Field("ערכת נושא", theme)), Row(enabled, net), Muted("חשבון Windows: " + u.WindowsUser)),
            Card(Text("זמנים", bold: true), grid, copy, Field("דקות בשבוע, בסך הכול", weekly)),
            Card(Text("תוכנות", bold: true), Muted("בלי מספר דקות התוכנה חסומה לגמרי."), apps, Button("הוספת תוכנה", () => AddApp("", ""))),
            Card(hw, hwApps),
            Card(Text("סיסמת הכניסה ל-Windows", bold: true), Row(pw, Button("החלפה", () => Do(new() { Cmd = "accountpassword", UserId = u.Id, NewPassword = pw.Text }, "הסיסמה הוחלפה")))),
            del);
        if (seen.Count > 0) ((StackPanel)((Border)res.Children[3]).Child!).Children.AddRange([Muted("תוכנות שהופעלו לאחרונה (לחיצה מוסיפה):"), Row(seen.Select(s => (Control)Button(s, () => AddApp(s, ""))).ToArray())]);
        return res;
    }

    // ---------- דוחות ----------
    Control Reports()
    {
        var col = Col(Muted("המידע נשמר 60 יום במחשב הזה בלבד."));
        var days = Enumerable.Range(0, 7).Select(i => DateTime.Today.AddDays(-i)).ToList();
        foreach (var u in _v.Users.Where(u => u.Role != Role.Parent))
        {
            var use = days.Select(d => PolicyEngine.Usage(_v.State, u.Id, PolicyEngine.DayKey(d))).ToList();
            var c = Card(Text(u.DisplayName, bold: true), Text($"היום {Dur(use[0].Minutes)}, ב-7 הימים האחרונים {Dur(use.Sum(x => x.Minutes))}"));
            var p = (StackPanel)c.Child!;
            foreach (var a in use.SelectMany(x => x.Apps).GroupBy(x => x.Key, StringComparer.OrdinalIgnoreCase).Select(g => (g.Key, Sum: g.Sum(x => x.Value))).OrderByDescending(x => x.Sum).Take(12))
                p.Children.Add(Row(Text(Path.GetFileNameWithoutExtension(a.Key)), Muted(Dur(a.Sum))));
            col.Children.Add(c);
        }
        var log = Card(Text("יומן", bold: true));
        foreach (var a in _v.State.Audit.AsEnumerable().Reverse().Take(80))
            ((StackPanel)log.Child!).Children.Add(Text($"{a.At.ToLocalTime():dd/MM HH:mm}  {a.User}: {a.Text}", "Muted", "SmallSize"));
        col.Children.Add(log);
        return col;
    }

    // ---------- הגדרות כלליות ----------
    Control Settings()
    {
        var warn = Input("5, 1", text: string.Join(", ", _v.WarnMinutes)); var p1 = Input("לפחות 6 תווים", password: true); var p2 = Input("שוב", password: true);
        return Col(Card(Text("אזהרות לפני סיום הזמן", bold: true), Muted("כמה דקות לפני הסוף תקפוץ הודעה. אפשר כמה מספרים, עם פסיק ביניהם."), warn,
                Button("שמירה", async () =>
                {
                    var parts = (warn.Text ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Any(x => !int.TryParse(x, out var n) || n is < 1 or > 120)) { _msg.Res(TextBlock.ForegroundProperty, "Danger"); _msg.Text = "צריך לכתוב מספרים בין 1 ל-120"; return; }
                    await Do(new() { Cmd = "warn", Warn = parts.Select(int.Parse).ToList() }, "נשמר");
                }, Look.Primary)),
            Card(Text("החלפת סיסמת ההורים", bold: true), Row(p1, p2),
                Button("החלפה", async () =>
                {
                    if (p1.Text != p2.Text) { _msg.Res(TextBlock.ForegroundProperty, "Danger"); _msg.Text = "הסיסמאות לא זהות"; return; }
                    var n = p1.Text ?? "";
                    if (await Do(new() { Cmd = "parentpassword", NewPassword = n }, "הסיסמה הוחלפה")) _pw = n;
                }, Look.Primary)));
    }
}
