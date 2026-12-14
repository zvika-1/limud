"""PySide6 main window (RTL Hebrew UI)."""
from __future__ import annotations

import sys
import tempfile
from pathlib import Path

from PySide6.QtCore import Qt, QTimer
from PySide6.QtWidgets import (QApplication, QComboBox, QFileDialog, QFormLayout, QHBoxLayout,
                               QLabel, QLineEdit, QListWidget, QListWidgetItem, QMainWindow,
                               QMessageBox, QPlainTextEdit, QPushButton, QSystemTrayIcon,
                               QTabWidget, QVBoxLayout, QWidget)

from . import files, phone
from .adb import Adb, AdbError, find_tool
from .mirror import MirrorSession, build_command
from .notifications import new_notifications, parse_notifications


class MainWindow(QMainWindow):
    def __init__(self, adb_path: str, scrcpy_path: str | None):
        super().__init__()
        self.setWindowTitle("PhoneLink")
        self.setLayoutDirection(Qt.RightToLeft)
        self.resize(900, 620)
        self.adb = Adb(adb_path)
        self.scrcpy_path = scrcpy_path
        self.mirror: MirrorSession | None = None
        self.seen: set[str] = set()
        self.cwd = files.ROOT
        self.tray = QSystemTrayIcon(self)
        self.tray.setIcon(self.style().standardIcon(self.style().StandardPixmap.SP_ComputerIcon))
        self.tray.show()

        root = QWidget()
        lay = QVBoxLayout(root)
        top = QHBoxLayout()
        self.device_box = QComboBox()
        refresh = QPushButton("רענן מכשירים")
        refresh.clicked.connect(self.refresh_devices)
        self.device_box.currentIndexChanged.connect(self._device_changed)
        top.addWidget(QLabel("מכשיר:"))
        top.addWidget(self.device_box, 1)
        top.addWidget(refresh)
        lay.addLayout(top)

        tabs = QTabWidget()
        tabs.addTab(self._tab_connect(), "חיבור")
        tabs.addTab(self._tab_mirror(), "שיקוף ושליטה")
        tabs.addTab(self._tab_notifications(), "התראות")
        tabs.addTab(self._tab_phone(), "שיחות והודעות")
        tabs.addTab(self._tab_files(), "קבצים וגלריה")
        lay.addWidget(tabs)
        self.status = QLabel("")
        lay.addWidget(self.status)
        self.setCentralWidget(root)

        self.timer = QTimer(self, interval=4000)
        self.timer.timeout.connect(self.poll_notifications)
        self.timer.start()
        self.refresh_devices()

    # ---------- helpers ----------
    def _guard(self, fn):
        def wrapper(*a):
            try:
                return fn()
            except (AdbError, ValueError, OSError) as e:
                self.status.setText(str(e))
                QMessageBox.warning(self, "שגיאה", str(e))
        return wrapper

    def _btn(self, text, fn):
        b = QPushButton(text)
        b.clicked.connect(self._guard(fn))
        return b

    # ---------- tabs ----------
    def _tab_connect(self):
        w = QWidget()
        f = QFormLayout(w)
        f.addRow(QLabel(
            "USB: הפעל 'ניפוי באגים ב-USB' בפלאפון וחבר כבל.\n"
            "אלחוטי: הפעל 'ניפוי באגים אלחוטי' (אנדרואיד 11+) באותה רשת Wi-Fi.\n"
            "הערה: בלוטות' לבדו לא יכול לשאת שיקוף מסך; אפשר להשתמש ב-Hotspot של "
            "הפלאפון או ב-Wi-Fi."))
        self.pair_addr = QLineEdit(); self.pair_addr.setPlaceholderText("192.168.1.5:37000")
        self.pair_code = QLineEdit(); self.pair_code.setPlaceholderText("קוד 6 ספרות")
        self.conn_addr = QLineEdit(); self.conn_addr.setPlaceholderText("192.168.1.5:5555")
        f.addRow("כתובת צימוד:", self.pair_addr)
        f.addRow("קוד צימוד:", self.pair_code)
        f.addRow(self._btn("צמד", lambda: self._say(self.adb.pair(
            self.pair_addr.text().strip(), self.pair_code.text().strip()))))
        f.addRow("כתובת חיבור:", self.conn_addr)
        f.addRow(self._btn("התחבר", self._connect))
        f.addRow(self._btn("העבר מכשיר USB למצב אלחוטי", self._tcpip))
        return w

    def _tab_mirror(self):
        w = QWidget(); l = QVBoxLayout(w)
        l.addWidget(QLabel("שיקוף ושליטה בעכבר ובמקלדת (באמצעות scrcpy)."))
        l.addWidget(self._btn("התחל שיקוף", self._start_mirror))
        l.addWidget(self._btn("עצור שיקוף", self._stop_mirror))
        row = QHBoxLayout()
        for label, key in [("חזרה", "KEYCODE_BACK"), ("בית", "KEYCODE_HOME"),
                           ("אחרונים", "KEYCODE_APP_SWITCH"), ("הפעל/כבה מסך", "KEYCODE_POWER")]:
            row.addWidget(self._btn(label, lambda k=key: self.adb.key(k)))
        l.addLayout(row)
        l.addStretch()
        return w

    def _tab_notifications(self):
        w = QWidget(); l = QVBoxLayout(w)
        self.notif_list = QListWidget()
        l.addWidget(self.notif_list)
        return w

    def _tab_phone(self):
        w = QWidget(); l = QVBoxLayout(w)
        self.number = QLineEdit(); self.number.setPlaceholderText("מספר טלפון")
        self.body = QPlainTextEdit(); self.body.setPlaceholderText("תוכן ההודעה")
        row = QHBoxLayout()
        row.addWidget(self._btn("חייג", lambda: phone.dial(self.adb, self.number.text())))
        row.addWidget(self._btn("ענה", lambda: phone.answer(self.adb)))
        row.addWidget(self._btn("נתק", lambda: phone.hangup(self.adb)))
        row.addWidget(self._btn("הכן SMS", lambda: phone.compose_sms(
            self.adb, self.number.text(), self.body.toPlainText())))
        l.addWidget(self.number); l.addLayout(row); l.addWidget(self.body)
        self.sms_list = QListWidget()
        l.addWidget(self._btn("טען הודעות נכנסות", self._load_sms))
        l.addWidget(self.sms_list)
        return w

    def _tab_files(self):
        w = QWidget(); l = QVBoxLayout(w)
        self.path_label = QLabel(self.cwd)
        self.file_list = QListWidget()
        self.file_list.itemDoubleClicked.connect(self._open_item)
        row = QHBoxLayout()
        row.addWidget(self._btn("למעלה", self._up))
        row.addWidget(self._btn("גלריה (DCIM)", lambda: self._cd(files.ROOT + "/DCIM/Camera")))
        row.addWidget(self._btn("הורד נבחר", self._download))
        row.addWidget(self._btn("העלה קובץ", self._upload))
        l.addWidget(self.path_label); l.addWidget(self.file_list); l.addLayout(row)
        return w

    # ---------- actions ----------
    def _say(self, s):
        self.status.setText(str(s).strip())

    def refresh_devices(self):
        try:
            devs = self.adb.devices()
        except OSError as e:
            self._say(f"adb לא נמצא: {e}")
            return
        self.device_box.blockSignals(True)
        self.device_box.clear()
        for d in devs:
            self.device_box.addItem(d.label + ("" if d.state == "device" else f" [{d.state}]"), d.serial)
        self.device_box.blockSignals(False)
        self._device_changed()
        self._say(f"נמצאו {len(devs)} מכשירים")

    def _device_changed(self):
        self.adb.serial = self.device_box.currentData()
        self.seen.clear()

    def _connect(self):
        self._say(self.adb.connect(self.conn_addr.text().strip()))
        self.refresh_devices()

    def _tcpip(self):
        ip = self.adb.device_ip()
        self.adb.enable_tcpip()
        if ip:
            self.conn_addr.setText(f"{ip}:5555")
        self._say(f"אפשר לנתק את הכבל ולהתחבר ל-{ip}:5555")

    def _start_mirror(self):
        if not self.scrcpy_path:
            raise OSError("scrcpy לא נמצא. הורד מ-github.com/Genymobile/scrcpy ושים בתיקיית tools")
        self.mirror = MirrorSession(build_command(self.scrcpy_path, self.adb.serial))
        self.mirror.start()

    def _stop_mirror(self):
        if self.mirror:
            self.mirror.stop()

    def poll_notifications(self):
        if not self.adb.serial:
            return
        try:
            dump = self.adb.shell("dumpsys notification --noredact")
        except (AdbError, OSError):
            return
        for n in new_notifications(self.seen, parse_notifications(dump)):
            if n.package in ("android", "com.android.systemui"):
                continue
            self.notif_list.insertItem(0, f"{n.package}: {n.title} — {n.text}")
            self.tray.showMessage(n.title or n.package, n.text)

    def _load_sms(self):
        self.sms_list.clear()
        for m in phone.read_sms(self.adb):
            self.sms_list.addItem(f"{m['address']}: {m['body']}")

    def _cd(self, path):
        entries = files.list_dir(self.adb, path)
        self.cwd = path
        self.path_label.setText(path)
        self.file_list.clear()
        for e in entries:
            it = QListWidgetItem(("📁 " if e.is_dir else "📄 ") + e.name)
            it.setData(Qt.UserRole, e)
            self.file_list.addItem(it)

    def _up(self):
        parent = str(Path(self.cwd).parent).replace("\\", "/")
        self._cd(parent)

    def _open_item(self, item):
        e = item.data(Qt.UserRole)
        if e.is_dir:
            self._guard(lambda: self._cd(e.path))()

    def _download(self):
        item = self.file_list.currentItem()
        if not item:
            return
        e = item.data(Qt.UserRole)
        dest = QFileDialog.getExistingDirectory(self, "לאן להוריד?")
        if dest:
            self._say(files.download(self.adb, e.path, dest))

    def _upload(self):
        local, _ = QFileDialog.getOpenFileName(self, "בחר קובץ להעלאה")
        if local:
            self._say(files.upload(self.adb, local, self.cwd))
            self._cd(self.cwd)


def main() -> int:
    app = QApplication(sys.argv)
    adb_path = find_tool("adb")
    if not adb_path:
        QMessageBox.critical(None, "PhoneLink",
                             "adb לא נמצא. התקן Android platform-tools או שים אותו בתיקיית tools.")
        return 1
    win = MainWindow(adb_path, find_tool("scrcpy"))
    win.show()
    return app.exec()
