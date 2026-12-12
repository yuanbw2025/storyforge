"""Activate Chromium's real Linux chooser and permission controls under Xvfb."""

import json
import os
from pathlib import Path
import subprocess
import sys
from time import monotonic, sleep

import pyatspi


PICKER_TITLE = "^Select where this site can save changes$"


def xdotool(*args, check=True):
    return subprocess.run(["xdotool", *args], check=check, capture_output=True, text=True)


def choose_folder(target: str):
    folder = Path(target).resolve(strict=True)
    deadline = monotonic() + 15
    while monotonic() < deadline:
        found = xdotool("search", "--onlyvisible", "--name", PICKER_TITLE, check=False).stdout.split()
        if len(found) == 1:
            window, = found
            xdotool("windowactivate", "--sync", window)
            xdotool("key", "--clearmodifiers", "ctrl+l")
            sleep(0.25)
            xdotool("type", "--clearmodifiers", "--delay", "2", str(folder))
            sleep(0.25)
            xdotool("key", "--clearmodifiers", "Return")
            # The first Return can navigate to the typed directory. GTK's
            # chooser still needs its Select action when it stays open.
            sleep(0.6)
            if window in xdotool("search", "--onlyvisible", "--name", PICKER_TITLE, check=False).stdout.split():
                action = choose_permission(["Select", "Open"], 1)
                if not action and window in xdotool("search", "--onlyvisible", "--name", PICKER_TITLE, check=False).stdout.split():
                    xdotool("key", "--clearmodifiers", "Return")
            return {"title": PICKER_TITLE[1:-1], "folder": folder.name}
        sleep(0.15)
    raise RuntimeError("The native folder chooser did not appear.")


def normalize(label: str) -> str:
    return label.strip().casefold().replace("’", "'")


def find_permission_button(node, labels, seen, in_dialog=False):
    try:
        role = node.getRoleName()
        if role in {"document web", "document frame"}:
            return None
        in_dialog = in_dialog or role in {"dialog", "alert", "alert dialog", "file chooser"}
        if in_dialog and role == "push button" and node.getState().contains(pyatspi.STATE_SHOWING):
            label = node.name
            seen.add(label)
            if normalize(label) in labels:
                return node, label
        for child in node:
            found = find_permission_button(child, labels, seen, in_dialog)
            if found:
                return found
    except (LookupError, NotImplementedError, RuntimeError):
        # Chromium may remove a native popup from AT-SPI while traversing it.
        return None
    return None


def choose_permission(labels, seconds: float):
    deadline = monotonic() + seconds
    seen = set()
    candidates = {normalize(label) for label in labels}
    while monotonic() < deadline:
        desktop = pyatspi.Registry.getDesktop(0)
        for application in desktop:
            if "chrom" not in normalize(application.name):
                continue
            found = find_permission_button(application, candidates, seen)
            if found:
                button, label = found
                if not button.queryAction().doAction(0):
                    raise RuntimeError(f"Could not activate the native permission button {label!r}.")
                return {"button": label}
        sleep(0.15)
    if seconds > 1:
        raise RuntimeError(f"Native permission button missing. Visible button labels: {sorted(seen)}")
    return None


if __name__ == "__main__":
    if not os.environ.get("DISPLAY", "").startswith(":"):
        raise RuntimeError("This probe requires the isolated Xvfb display.")
    command, *args = sys.argv[1:]
    result = choose_folder(args[0]) if command == "folder" else choose_permission(args[1:], float(args[0]))
    print(json.dumps(result))
