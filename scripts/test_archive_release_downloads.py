"""Exercise the daily archive offline with a synthetic Releases response."""
import csv
import os
import runpy
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().with_name("archive-release-downloads.py")


def release(asset_id, **changes):
    return {
        "draft": False,
        "published_at": "2026-10-01T00:00:00Z",
        "tag_name": "v1.0",
        "assets": [{"id": asset_id, "name": "StoryForge-test.zip", "download_count": 2}],
        **changes,
    }


class ArchiveReleases(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(folder.name)
        with patch.dict(os.environ, {"REPO": "example/test", "GH_TOKEN": "synthetic"}):
            self.main = runpy.run_path(str(SCRIPT.resolve()))["main"]
        self.archive = self.main.__globals__["PATH"]

    def sync(self, *releases):
        with patch.dict(self.main.__globals__, {"fetch_json": lambda url: releases}):
            self.main()
        with self.archive.open(newline="") as f:
            return list(csv.DictReader(f))

    def test_only_published_assets_including_public_prereleases(self):
        rows = self.sync(release(1), release(2, draft=True), release(3, published_at=None),
                         release(4, draft=True, published_at=None), release(5, prerelease=True))
        self.assertEqual([r["asset_id"] for r in rows], ["1", "5"])

    def test_missing_visibility_is_not_proof_of_publication(self):
        a = release(1)
        b = release(2)
        del a["draft"]
        del b["published_at"]
        self.assertEqual(self.sync(a, b), [])

    def test_publication_on_same_day_is_counted_once_and_preserves_existing_rows(self):
        first = self.sync(release(1), release(2, draft=True, published_at=None))
        self.assertEqual(len(first), 1)
        published = self.sync(release(2))
        self.assertEqual(published, self.sync(release(2)))
        self.assertEqual(len(published), 2)
        self.assertEqual(published[0], first[0])
        self.assertEqual(self.sync(), published)


if __name__ == "__main__":
    unittest.main()
