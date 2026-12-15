"""Activate Chromium's real Linux chooser and permission controls under Xvfb."""

import csv
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic, sleep

from PIL import Image, ImageFilter

PICKER_TITLE = "^Select where this site can save changes$"
PERMISSION_HEADINGS = (
    "allow this site to edit files",
    "allow this site to view files",
    "allow this site to access files",
    "files from the last time you visited this site",
)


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
            xdotool("key", "--clearmodifiers", "ctrl+a")
            xdotool("type", "--clearmodifiers", "--delay", "2", str(folder))
            sleep(0.25)
            # Pressing Return in GTK's location entry completes the path.
            # Click the actual Open button in the identified chooser window.
            geometry = dict(line.split("=", 1) for line in xdotool("getwindowgeometry", "--shell", window).stdout.splitlines() if "=" in line)
            xdotool("mousemove", "--window", window, str(int(geometry["WIDTH"]) - 46), str(int(geometry["HEIGHT"]) - 23))
            xdotool("click", "1")
            return {"title": PICKER_TITLE[1:-1], "folder": folder.name}
        sleep(0.15)
    raise RuntimeError("The native folder chooser did not appear.")


def normalize(label: str) -> str:
    return label.strip().casefold().replace("’", "'")


def permission_labels(scratch: Path):
    screenshot = scratch / "screen.png"
    subprocess.run(["scrot", "--overwrite", str(screenshot)], check=True, capture_output=True, timeout=4)
    # Chromium dims the workspace behind a light native permission card.
    # OCR just that card at double resolution, and translate back to X pixels.
    with Image.open(screenshot) as screen:
        top = 100
        upper_screen = screen.convert("L").crop((0, top, screen.width, 540))
        components = upper_screen.point(lambda light: 255 if light >= 245 else 0).filter(ImageFilter.MinFilter(15))
        if not (bounds := components.getbbox()):
            return None, []
        left, offset, right, bottom = bounds
        left, offset = max(0, left - 7), max(0, offset - 7)
        right, bottom = min(screen.width, right + 7), min(upper_screen.height, bottom + 7)
        card = screen.crop((left, top + offset, right, top + bottom))
        crop = scratch / "card.png"
        card.resize((card.width * 2, card.height * 2), Image.Resampling.BICUBIC).save(crop)
    result = subprocess.run(["tesseract", str(crop), "stdout", "--psm", "11", "tsv"],
                            check=True, capture_output=True, text=True, timeout=8)
    lines = {}
    for word in csv.DictReader(result.stdout.splitlines(), delimiter="\t"):
        if word["level"] == "5" and word["text"].strip():
            key = (word["block_num"], word["par_num"], word["line_num"])
            word["left"] = left + int(word["left"]) // 2
            word["top"] = top + offset + int(word["top"]) // 2
            word["width"] = int(word["width"]) // 2
            word["height"] = int(word["height"]) // 2
            lines.setdefault(key, []).append(word)
    groups = []
    for words in lines.values():
        group = []
        previous_right = 0
        for word in words:
            if group and int(word["left"]) - previous_right > 18:
                groups.append(group)
                group = []
            group.append(word)
            previous_right = int(word["left"]) + int(word["width"])
        if group:
            groups.append(group)
    return (left, top + offset, right, top + bottom), groups


def standard_permission_button(heading, card, labels):
    if heading == PERMISSION_HEADINGS[-1]:
        return None
    left, top, right, bottom = card
    if not (435 <= right - left <= 460 and 150 <= bottom - top <= 220):
        return None
    # The labeled two-button Chromium tab modal uses a fixed width. Its blue
    # action can be skipped by OCR even when the directory and heading match.
    for label in labels:
        if normalize(label) == "allow":
            return label, right - 76, bottom - 39
        if normalize(label) == "don't allow":
            return label, right - 196, bottom - 39
    return None


def choose_permission(labels, seconds: float):
    deadline = monotonic() + seconds
    caption = ""
    card = None
    with TemporaryDirectory(prefix="storyforge-chromium-prompt-") as scratch:
        while monotonic() < deadline:
            card, groups = permission_labels(Path(scratch))
            text = [" ".join(word["text"] for word in group) for group in groups]
            caption = normalize(" ".join(text))
            heading = next((part for part in PERMISSION_HEADINGS if part in caption), None)
            if heading and "original" in caption and "project folder" in caption:
                for label in labels:
                    for words, found in zip(groups, text):
                        if normalize(found) != normalize(label):
                            continue
                        left, first = int(words[0]["left"]), words[0]
                        right = int(words[-1]["left"]) + int(words[-1]["width"])
                        y = int(first["top"]) + int(first["height"]) // 2
                        xdotool("mousemove", str((left + right) // 2), str(y), "click", "1")
                        return {"button": found, "heading": heading}
                if card and (button := standard_permission_button(heading, card, labels)):
                    label, x, y = button
                    xdotool("mousemove", str(x), str(y), "click", "1")
                    return {"button": label, "heading": heading, "control": "verified-tab-modal"}
            sleep(0.2)
    if seconds > 1:
        raise RuntimeError(f"Native permission button missing in {card!r}. Card text: {caption[:480]!r}")
    return None


if __name__ == "__main__":
    if not os.environ.get("DISPLAY", "").startswith(":"):
        raise RuntimeError("This probe requires the isolated Xvfb display.")
    command, *args = sys.argv[1:]
    result = choose_folder(args[0]) if command == "folder" else choose_permission(args[1:], float(args[0]))
    print(json.dumps(result))
