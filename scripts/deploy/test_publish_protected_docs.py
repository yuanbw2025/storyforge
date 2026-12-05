import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('publisher', Path(__file__).with_name('publish-protected-docs.py'))
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)


class ProtectedDocsPublication(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.source = self.root / 'source'
        self.source.mkdir()
        self.write('index.html', 'zh')
        self.write('en/index.html', 'en')

    def write(self, name, text):
        p = self.source / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_bilingual_aliases_new_pages_and_protected_search_assets(self):
        self.write('guides/tutorials.html', 'new tutorial')
        self.write('assets/search.pf_fragment', 'protected search text')
        self.write('assets/code.js.map', 'not served')
        routes, hashes = publisher.build_content(self.source, self.root / 'output')
        self.assertEqual(routes['/'], 'index.html')
        self.assertEqual(routes['/en'], 'en/index.html')
        self.assertEqual(routes['/guides/tutorials'], 'guides/tutorials.html')
        self.assertEqual(routes['/guides/tutorials.html'], 'guides/tutorials.html')
        self.assertIn('/assets/search.pf_fragment', routes)
        self.assertNotIn('assets/code.js.map', hashes)
        self.assertEqual((self.root / 'output/guides/tutorials.html').read_text(), 'new tutorial')

    def test_symlinks_are_not_published(self):
        (self.source / 'linked.html').symlink_to(self.source / 'index.html')
        with self.assertRaisesRegex(ValueError, 'Symlink'):
            publisher.build_content(self.source, self.root / 'output')

    def test_reserved_account_and_unclassified_files_are_rejected(self):
        for name in ['account/guard.js', 'secret.env', 'ambiguous%2f.html']:
            with self.subTest(name=name):
                self.write(name, 'not content')
                with self.assertRaises(ValueError):
                    publisher.build_content(self.source, self.root / 'output')
                (self.source / name).unlink()

    def test_missing_translation_is_not_activated(self):
        (self.source / 'en/index.html').unlink()
        with self.assertRaisesRegex(ValueError, 'bilingual'):
            publisher.build_content(self.source, self.root / 'output')

    def test_conflicting_routes_fail_before_activation(self):
        self.write('guides/a.html', 'one')
        self.write('guides/a/index.html', 'two')
        with self.assertRaisesRegex(ValueError, 'Conflicting'):
            publisher.build_content(self.source, self.root / 'output')

    def test_both_managed_snapshot_layouts_are_accepted(self):
        base = self.root / 'managed'
        base.mkdir()
        (base / 'releases').mkdir()
        pointer = base / 'docs-current'
        for target in (base / 'docs-old', base / 'releases' / 'docs-new'):
            target.mkdir(mode=0o750)
            pointer.symlink_to(target)
            self.assertEqual(publisher.current_release(base, pointer), target)
            pointer.unlink()

    def test_outside_and_deeper_snapshot_targets_are_rejected(self):
        base = self.root / 'managed'
        base.mkdir()
        pointer = base / 'docs-current'
        for target in (self.root / 'outside', base / 'releases' / 'extra' / 'docs-new'):
            target.mkdir(parents=True)
            pointer.symlink_to(target)
            with self.assertRaisesRegex(ValueError, 'layout'):
                publisher.current_release(base, pointer)
            pointer.unlink()

    def test_release_container_cannot_escape_through_symlink(self):
        base = self.root / 'managed'
        base.mkdir()
        outside = self.root / 'outside'
        outside.mkdir()
        target = outside / 'docs-new'
        target.mkdir()
        (base / 'releases').symlink_to(outside)
        pointer = base / 'docs-current'
        pointer.symlink_to(base / 'releases' / 'docs-new')
        with self.assertRaisesRegex(ValueError, 'layout'):
            publisher.current_release(base, pointer)

    def test_writable_or_foreign_owned_snapshot_is_rejected(self):
        from unittest.mock import patch
        base = self.root / 'managed'
        base.mkdir()
        target = base / 'docs-new'
        target.mkdir()
        pointer = base / 'docs-current'
        pointer.symlink_to(target)
        for directory in (base, target):
            directory.chmod(0o775)
            with self.assertRaisesRegex(ValueError, 'Unsafe'):
                publisher.current_release(base, pointer)
            directory.chmod(0o755)
        with patch.object(publisher.os, 'geteuid', return_value=target.stat().st_uid + 1):
            with self.assertRaisesRegex(ValueError, 'Unsafe'):
                publisher.current_release(base, pointer)

    def test_regular_pointer_or_non_directory_target_is_rejected(self):
        base = self.root / 'managed'
        base.mkdir()
        pointer = base / 'docs-current'
        pointer.mkdir()
        with self.assertRaisesRegex(ValueError, 'layout'):
            publisher.current_release(base, pointer)
        pointer.rmdir()
        target = base / 'docs-file'
        target.write_text('not a release')
        pointer.symlink_to(target)
        with self.assertRaisesRegex(ValueError, 'Unsafe'):
            publisher.current_release(base, pointer)

    def activation(self, fail, nested=False):
        parent = self.root / 'releases' if nested else self.root
        parent.mkdir(exist_ok=True)
        previous, candidate = parent / 'old', self.root / 'new'
        previous.mkdir(); candidate.mkdir()
        pointer = self.root / 'current'; pointer.symlink_to(previous)
        restarts = []
        def verify(release):
            self.assertEqual(pointer.resolve(), release)
            if release == candidate and fail:
                raise RuntimeError('startup or gate check failed')
        action = lambda: restarts.append(pointer.resolve())
        if fail:
            with self.assertRaisesRegex(RuntimeError, 'gate check'):
                publisher.activate(pointer, candidate, action, verify)
            self.assertEqual(pointer.resolve(), previous)
            self.assertEqual(restarts, [candidate, previous])
        else:
            publisher.activate(pointer, candidate, action, verify)
            self.assertEqual(pointer.resolve(), candidate)
            self.assertEqual(restarts, [candidate])
        self.assertTrue(previous.exists())

    def test_success_preserves_previous_snapshot(self):
        self.activation(False)

    def test_failed_start_or_check_rolls_back(self):
        self.activation(True)

    def test_failed_publication_restores_nested_previous_snapshot(self):
        self.activation(True, nested=True)


if __name__ == '__main__':
    unittest.main()
