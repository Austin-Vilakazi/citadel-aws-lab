import unittest
from unittest.mock import Mock, patch
import types
from demo import Bucket, run
from guard import handler, check, FLAGS


class Error(Exception):
    def __init__(self, code):
        self.response = {'Error': {'Code': code}}


class Tests(unittest.TestCase):
    def setUp(self):
        self.s = Bucket()
        self.s.exceptions = types.SimpleNamespace(ClientError=Error)

    def test_sequence(self):
        result = run()
        self.assertEqual([x['status'] for x in result['steps']], ['COMPLIANT','DRIFT','RESTORED','COMPLIANT'])
        self.assertEqual(result['writes'], 1)

    def test_each_flag(self):
        for flag in FLAGS:
            s = Bucket()
            s.state[flag] = False
            self.assertEqual(check(s,'x')['changed_controls'], [flag])
            self.assertEqual(s.writes, 0)

    def test_missing_config(self):
        self.s.get_public_access_block = Mock(side_effect=Error('NoSuchPublicAccessBlockConfiguration'))
        self.assertEqual(check(self.s,'x')['changed_controls'], list(FLAGS))

    def test_denied(self):
        self.s.get_public_access_block = Mock(side_effect=Error('AccessDenied'))
        with self.assertRaises(Error):
            check(self.s,'x',True)
        self.assertEqual(self.s.writes, 0)

    def test_verification(self):
        self.s.state = {}
        self.s.put_public_access_block = Mock()
        with self.assertRaises(RuntimeError):
            check(self.s,'x',True)

    def test_target(self):
        sdk = Mock()
        sdk.client.return_value = self.s
        self.s.state = {}
        self.s.get_public_access_block = Mock(wraps=self.s.get_public_access_block)
        with patch.dict('sys.modules', boto3=sdk), patch.dict('os.environ', {'TARGET':'fixed'}, clear=True):
            handler({'bucket':'other','REPAIR':'true'}, None)
        self.s.get_public_access_block.assert_called_once_with(Bucket='fixed')
        self.assertEqual(self.s.writes, 0)
