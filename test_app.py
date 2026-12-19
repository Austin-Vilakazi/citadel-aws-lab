import json
import os
import threading
import unittest
from unittest.mock import Mock, patch
from urllib.request import urlopen
from urllib.error import HTTPError
from app import Web, ThreadingHTTPServer, history, page
from guard import persist


class AppTests(unittest.TestCase):
    def test_round_trip(self):
        client = Mock()
        result = dict(status='DRIFT',changed_controls=['BlockPublicPolicy'])
        persist(client, 'table', result, 'internal')
        row = client.put_item.call_args.kwargs['Item']
        client.query.return_value = {'Items':[row]}
        data = history(client,'table')
        self.assertNotIn('internal', json.dumps(data))
        self.assertEqual(data['steps'][0]['changed_controls'], result['changed_controls'])
        self.assertEqual(data['source'],'AWS')

    def test_escape(self):
        self.assertNotIn(b'</script><img',page({'a':'</script><img'}))

    def test_http(self):
        with patch.dict(os.environ,{'HISTORY':''}), ThreadingHTTPServer(('127.0.0.1',0),Web) as http:
            t=threading.Thread(target=http.serve_forever,daemon=True)
            t.start()
            base='http://127.0.0.1:'+str(http.server_port)
            try:
                with urlopen(base+'/health') as r:
                    self.assertTrue(json.load(r)['ok'])
                with urlopen(base+'/scans') as r:
                    self.assertEqual(json.load(r)['writes'],1)
                with urlopen(base+'/') as r:
                    self.assertIn(b'LOCAL SIMULATION',r.read())
                with self.assertRaises(HTTPError) as e:
                    urlopen(base+'/guard.py')
                self.assertEqual(e.exception.code,404)
                with patch('app.data',side_effect=RuntimeError):
                    with self.assertRaises(HTTPError) as e:
                        urlopen(base+'/')
                    self.assertEqual(e.exception.code,503)
            finally:
                http.shutdown()
                t.join()
