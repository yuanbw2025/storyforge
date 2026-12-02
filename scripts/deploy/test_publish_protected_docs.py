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

    def activation(self, fail):
        previous, candidate = self.root / 'old', self.root / 'new'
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


if __name__ == '__main__':
    unittest.main()
