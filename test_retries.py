"""Exercise failure boundaries with local clients. No credentials required."""
import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from demo import Bucket
from guard import BASELINE, check, handler
from test_guard import Error


class FailureTests(unittest.TestCase):
    def setUp(self):
        self.bucket = Bucket()
        self.bucket.exceptions = SimpleNamespace(ClientError=Error)
        self.bucket.state['BlockPublicPolicy'] = False

    def test_denied_write_does_not_report_restored(self):
        self.bucket.put_public_access_block = Mock(side_effect=Error('AccessDenied'))
        with self.assertRaises(Error):
            check(self.bucket, 'fixture', repair=True)
        self.assertFalse(self.bucket.state['BlockPublicPolicy'])

    def test_verification_checks_every_flag(self):
        initial = self.bucket.state.copy()
        after = dict(BASELINE, IgnorePublicAcls=False)
        self.bucket.get_public_access_block = Mock(side_effect=[
            {'PublicAccessBlockConfiguration': state} for state in (initial, after)
        ])
        with self.assertRaisesRegex(RuntimeError, 'verification'):
            check(self.bucket, 'fixture', repair=True)
        self.assertEqual(self.bucket.writes, 1)

    def test_retry_after_history_failure_does_not_repeat_repair(self):
        history = Mock()
        history.put_item.side_effect = [Error('ServiceUnavailable'), {}]
        services = {'s3': self.bucket, 'dynamodb': history}
        sdk = Mock()
        sdk.client.side_effect = services.__getitem__
        env = {'TARGET': 'fixture', 'REPAIR': 'true', 'HISTORY': 'history'}
        with patch.dict('sys.modules', boto3=sdk), patch.dict(os.environ, env, clear=True):
            with self.assertRaises(Error):
                handler({}, SimpleNamespace(aws_request_id='first'))
            self.assertEqual(self.bucket.state, BASELINE)
            result = handler({}, SimpleNamespace(aws_request_id='retry'))
        self.assertEqual(result['status'], 'COMPLIANT')
        self.assertEqual(self.bucket.writes, 1)
        attempts = [call.kwargs['Item']['status']['S'] for call in history.put_item.call_args_list]
        self.assertEqual(attempts, ['RESTORED', 'COMPLIANT'])
