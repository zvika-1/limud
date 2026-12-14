import subprocess

from phonelink import files, mirror, phone
from phonelink.adb import Adb, parse_devices
from phonelink.notifications import new_notifications, parse_notifications


def fake(stdout="", rc=0):
    calls = []

    def run(args):
        calls.append(args)
        return subprocess.CompletedProcess(args, rc, stdout, "")
    return run, calls


def test_parse_devices():
    out = "List of devices attached\nABC123 device usb:1 product:x model:Pixel_7 device:y\n192.168.1.5:5555 device model:SM_G\n\n"
    d = parse_devices(out)
    assert d[0].model == "Pixel 7" and not d[0].is_wireless
    assert d[1].is_wireless and "Wi-Fi" in d[1].label


def test_serial_is_passed():
    run, calls = fake()
    Adb("adb", "ABC", run).key("KEYCODE_HOME")
    assert calls[0][:3] == ["adb", "-s", "ABC"]


def test_dial_rejects_garbage_and_quotes():
    run, calls = fake()
    a = Adb("adb", None, run)
    phone.dial(a, "050-123 4567")
    assert "tel:0501234567" in calls[0][-1]
    try:
        phone.dial(a, "abc")
        assert False
    except ValueError:
        pass


def test_parse_ls():
    out = ("drwxrwx--x 2 u0_a1 media_rw 4096 2024-01-01 10:00 DCIM\n"
           "-rw-rw---- 1 u0_a1 media_rw 1234 2024-01-01 10:00 a b.jpg\n")
    e = files.parse_ls(out, "/sdcard")
    assert e[0].is_dir and e[1].name == "a b.jpg" and e[1].path == "/sdcard/a b.jpg"


def test_notifications_dedupe():
    dump = ("NotificationRecord(0x1: pkg=com.whatsapp key=0|com.whatsapp|1)\n"
            "  android.title=String (Dana)\n  android.text=String (hi)\n")
    n = parse_notifications(dump)
    assert n and n[0].package == "com.whatsapp"
    seen = set()
    assert new_notifications(seen, n) and not new_notifications(seen, n)


def test_mirror_cmd():
    c = mirror.build_command("scrcpy", "S1", audio=False)
    assert c[:3] == ["scrcpy", "-s", "S1"] and "--no-audio" in c
