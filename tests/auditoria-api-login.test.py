import sys
sys.dont_write_bytecode = True
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('audit_login', Path(__file__).resolve().parents[1] / 'scripts/auditoria-api-login.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class LocalApiLogin(unittest.TestCase):
    def test_loopback_server_is_accepted(self):
        self.assertEqual(module.local_url('http://localhost:3000/'), 'http://localhost:3000')

    def test_remote_and_credentials_in_url_are_rejected(self):
        for url in ['https://example.com', 'http://localhost:5432', 'http://user:secret@localhost:3000', 'http://localhost:3000/path', 'http://localhost:3000?token=x']:
            with self.subTest(url=url), self.assertRaises(ValueError):
                module.local_url(url)

    def test_existing_cookie_cannot_be_overwritten(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'cookie'
            path.write_text('previous session')
            with self.assertRaises(ValueError):
                module.cookie_path(str(path))
            self.assertEqual(path.read_text(), 'previous session')

    def test_localhost_cookie_file_is_compatible_with_curl(self):
        import http.cookiejar
        jar = http.cookiejar.MozillaCookieJar()
        jar.set_cookie(http.cookiejar.Cookie(0, 'fechou-session', 'test-only', None, False, 'localhost.local', False, False, '/', True, False, None, True, None, None, {}))
        module.normalize_host_cookies(jar, 'http://localhost:3000')
        self.assertEqual(next(iter(jar)).domain, 'localhost')

    def test_cookie_cannot_be_written_to_repository(self):
        with self.assertRaises(ValueError):
            module.cookie_path(str(Path(__file__).resolve().parents[1] / 'cookie-do-not-create'))


if __name__ == '__main__':
    unittest.main()
