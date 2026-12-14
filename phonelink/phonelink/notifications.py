"""Parse `dumpsys notification --noredact` into simple records."""
from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Notification:
    key: str
    package: str
    title: str
    text: str


def parse_notifications(dump: str) -> list[Notification]:
    result = []
    for block in re.split(r"(?=NotificationRecord\()", dump):
        if not block.startswith("NotificationRecord"):
            continue
        pkg = re.search(r"pkg=(\S+)", block)
        key = re.search(r"key=(\S+)", block)
        title = re.search(r"android\.title=(?:String|SpannableString)? ?\(?([^\n]*?)\)?\s*$", block, re.M)
        text = re.search(r"android\.text=(?:String|SpannableString)? ?\(?([^\n]*?)\)?\s*$", block, re.M)
        if not pkg:
            continue
        result.append(Notification(
            key.group(1) if key else pkg.group(1) + str(hash(block)),
            pkg.group(1),
            title.group(1).strip() if title else "",
            text.group(1).strip() if text else "",
        ))
    return result


def new_notifications(seen: set[str], current: list[Notification]) -> list[Notification]:
    fresh = [n for n in current if n.key not in seen]
    seen.update(n.key for n in current)
    return fresh
