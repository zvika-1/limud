// מפעיל את המסכים האמיתיים בלי תצוגה, לוחץ על כפתורים ומצלם. שימוש: App.Check <תיקיית פלט>
using Avalonia;
using Avalonia.Controls;
using Avalonia.Headless;
using Avalonia.Interactivity;
using Avalonia.Threading;
using Avalonia.VisualTree;
using FamilyGuard.App;
using FamilyGuard.Core;

var dir = args.Length > 0 ? args[0] : "shots"; Directory.CreateDirectory(dir);
AppBuilder.Configure<GuardApp>().UseSkia().UseHeadless(new() { UseHeadlessDrawing = false }).SetupWithoutStarting();

void Pump() { for (int i = 0; i < 5; i++) { Dispatcher.UIThread.RunJobs(); AvaloniaHeadlessPlatform.ForceRenderTimerTick(); } }
void Shot(Window w, string n) { Pump(); w.CaptureRenderedFrame()!.Save(Path.Combine(dir, n + ".png")); Console.WriteLine("shot " + n); }
IEnumerable<T> All<T>(Window w) where T : Visual { Pump(); return w.GetVisualDescendants().OfType<T>(); }
void Click(Window w, string text)
{
    var b = All<Button>(w).FirstOrDefault(b => b.Content is string s && s.Contains(text)) ?? throw new Exception($"אין כפתור '{text}'");
    if (!b.IsEffectivelyEnabled) throw new Exception($"הכפתור '{text}' כבוי");
    b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent)); Pump();
}
void Type(Window w, params string[] t) { var b = All<TextBox>(w).ToList(); for (int i = 0; i < t.Length; i++) b[i].Text = t[i]; Pump(); }
void Expect(bool ok, string what) { Console.WriteLine((ok ? "ok   " : "FAIL ") + what); if (!ok) Environment.ExitCode = 1; }
bool Has(Window w, string t) => All<TextBlock>(w).Any(x => x.IsEffectivelyVisible && (x.Text ?? "").Contains(t));

// הגדרה ראשונה
var c0 = new DemoClient("Aba", true, false); var k0 = new Controller(c0); var w = new MainWindow(k0); w.Show();
w.OnStatus(c0.Send(new() { Cmd = "status" }).Result);
Type(w, "secret1", "other11"); Click(w, "המשך"); Expect(Has(w, "לא זהות"), "סיסמאות שונות נדחות");
Shot(w, "1-setup");
Type(w, "secret1", "secret1"); Click(w, "המשך"); Expect(Has(w, "קוד השחזור"), "קוד שחזור מוצג");
Shot(w, "2-code");
All<CheckBox>(w).First().IsChecked = true; Click(w, "סיום"); Expect(Has(w, "משתמש חדש"), "מסך ההורים נפתח");
Click(w, "Dan"); Expect(c0.Family.ByWindowsUser("dan") is not null, "חשבון קיים נוסף"); w.Close();

// ילד, בכל ערכות הנושא
var c = new DemoClient(); var k = new Controller(c);
foreach (var t in Themes.All)
{
    Themes.Apply(t.Id); c.Family.ByWindowsUser("dan")!.Theme = t.Id;
    var ch = new MainWindow(k) { Height = 820 }; ch.Show(); ch.OnStatus(c.Send(new() { Cmd = "status" }).Result);
    Shot(ch, "child-" + t.Id);
    if (t.Id == "clean") { Click(ch, "שליחת בקשה"); Expect(c.Family.State.Requests.Any(r => r.UserName == "דן"), "בקשה נשלחה"); }
    ch.Close();
}
Themes.Apply("clean");

// הורים
var p = new MainWindow(k) { Width = 940, Height = 1500 }; p.Show(); p.ShowLogin();
Type(p, "wrong"); Click(p, "כניסה"); Expect(Has(p, "שגויה"), "סיסמה שגויה נדחית");
Shot(p, "3-login");
Type(p, "123456"); Click(p, "כניסה"); Expect(Has(p, "לכל המשפחה"), "כניסת הורה");
Shot(p, "4-family");
Click(p, "30 דקות"); Expect(c.Family.State.Requests.Count == 1 && c.Family.State.Grants.Count == 1, "אישור בקשה");
Click(p, "נעילה עכשיו"); Expect(c.Family.State.Locks.Count == 1, "נעילה"); Click(p, "ביטול"); Expect(c.Family.State.Locks.Count == 0, "ביטול נעילה");
Click(p, "הגדרות"); Shot(p, "5-settings");
Click(p, "דוחות"); Shot(p, "6-reports");
Click(p, "המשפחה");
var set = All<Button>(p).Where(b => b.Content is "הגדרות").Skip(1).First(); set.RaiseEvent(new RoutedEventArgs(Button.ClickEvent)); Pump();
Shot(p, "7-user");
var hb = All<TextBox>(p).First(x => (x.Watermark ?? "").StartsWith("15:00"));
hb.Text = "18-15"; Click(p, "שמירה"); Expect(Has(p, "שעת הסיום"), "שעות שגויות נדחות");
hb.Text = "15-18"; Click(p, "העתקת יום ראשון"); Click(p, "שמירה");
Expect(c.Family.ByWindowsUser("dan")!.Hours[4][0] == new TimeRange(900, 1080), "שעות נשמרו"); p.Close();

Themes.Apply("space");
var bl = new BlockWindow(k, "הזמן היומי נגמר") { Width = 1000, Height = 640 }; bl.Show(); Shot(bl, "8-block");
var before = c.Family.State.Grants.Count(g => g.Kind == GrantKind.Time);
Type(bl, "123456"); Click(bl, "עוד 15"); Expect(c.Family.State.Grants.Count(g => g.Kind == GrantKind.Time) == before + 1, "הארכה מהחלון החוסם"); bl.Close();
var to = new ToastWindow("נשארו 5 דקות. כדאי לשמור את העבודה"); to.Show(); Shot(to, "9-toast");
Environment.Exit(Environment.ExitCode);
