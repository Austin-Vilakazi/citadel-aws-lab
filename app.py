"""Allowlisted read-only endpoints for local and ECS use."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from demo import run


def history(client, table):
    response = client.query(TableName=table, KeyConditionExpression='#s = :v',
                            ExpressionAttributeNames={'#s':'scope'},
                            ExpressionAttributeValues={':v':{'S':'assets'}},
                            ScanIndexForward=False, Limit=30, ConsistentRead=True)
    return {'source':'AWS', 'steps':[
        dict(at=r['scan']['S'].split('#')[0], status=r['status']['S'],
             changed_controls=json.loads(r['controls']['S'])) for r in reversed(response['Items'])]}


def data():
    if os.getenv('HISTORY'):
        import boto3
        return history(boto3.client('dynamodb'), os.environ['HISTORY'])
    return run()


def page(payload):
    template = Path(__file__).with_name('dashboard.html').read_text(encoding='utf8')
    return template.replace('/*DATA*/null', json.dumps(payload).replace('<', r'\u003c')).encode()


class Web(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ('/', '/health', '/scans'):
            return self.send_error(404)
        try:
            body = b'{"ok":true}' if self.path == '/health' else (
                page(data()) if self.path == '/' else json.dumps(data()).encode())
        except Exception:
            return self.send_error(503, 'History unavailable')
        self.send_response(200)
        self.send_header('Content-Type', ('text/html' if self.path == '/' else 'application/json')+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    ThreadingHTTPServer((os.getenv('BIND','127.0.0.1'),8080),Web).serve_forever()
