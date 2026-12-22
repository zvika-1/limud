using Avalonia.Threading;
using FamilyGuard.Core;
namespace FamilyGuard.App;

/// <summary>שואל את השירות כל 3 שניות ומעדכן את החלונות.</summary>
public class Controller(IClient client)
{
    public IClient Client { get; } = client;
    MainWindow? _main;
    BlockWindow? _block;

    public void Start(bool show)
    {
        if (show) ShowMain();
        DispatcherTimer.Run(() => { _ = Poll(); return true; }, TimeSpan.FromSeconds(3));
        _ = Poll();
        if (Program.ShowSignal is { } s)
            new Thread(() => { while (true) { s.WaitOne(); Dispatcher.UIThread.Post(ShowMain); } }) { IsBackground = true }.Start();
    }

    public void ShowMain()
    {
        if (_main is null) { _main = new(this); _main.Closed += (_, _) => _main = null; }
        _main.Show(); _main.Activate();
    }

    bool _busy;
    public async Task Poll()
    {
        if (_busy) return;
        _busy = true;
        try
        {
            var r = await Client.Send(new() { Cmd = "status" });
            _main?.OnStatus(r);
            if (r.Status is not { } st) return;
            if (st.Theme != Themes.Current.Id) Themes.Apply(st.Theme);
            foreach (var n in st.Notices) new ToastWindow(n).Show();
            if (st.BlockedReason is { } why)
            {
                if (_block is null) { _block = new(this, why); _block.Closed += (_, _) => _block = null; _block.Show(); }
            }
            else _block?.Close();
        }
        finally { _busy = false; }
    }
}
