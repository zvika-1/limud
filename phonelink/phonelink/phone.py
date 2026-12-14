"""Calls and SMS through Android intents."""
from __future__ import annotations

import re
import shlex

from .adb import Adb


def _clean_number(number: str) -> str:
    n = re.sub(r"[^\d+*#]", "", number)
    if not n:
        raise ValueError("invalid phone number")
    return n


def dial(adb: Adb, number: str) -> None:
    n = _clean_number(number)
    adb.shell(f"am start -a android.intent.action.CALL -d tel:{shlex.quote(n)}")


def hangup(adb: Adb) -> None:
    adb.key("KEYCODE_ENDCALL")


def answer(adb: Adb) -> None:
    adb.key("KEYCODE_CALL")


def compose_sms(adb: Adb, number: str, body: str) -> None:
    """Opens the SMS app with the message prefilled, then presses send."""
    n = _clean_number(number)
    adb.shell(
        "am start -a android.intent.action.SENDTO -d "
        f"sms:{shlex.quote(n)} --es sms_body {shlex.quote(body)} --ez exit_on_sent true"
    )


def read_sms(adb: Adb, limit: int = 30) -> list[dict]:
    out = adb.shell(
        "content query --uri content://sms/inbox --projection address:date:body "
        "--sort 'date DESC'"
    )
    rows = []
    for line in out.splitlines():
        m = re.match(r"Row: \d+ address=(.*?), date=(\d+), body=(.*)", line)
        if m:
            rows.append({"address": m.group(1), "date": int(m.group(2)), "body": m.group(3)})
        if len(rows) >= limit:
            break
    return rows
