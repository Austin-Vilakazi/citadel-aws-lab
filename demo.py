"""Exercise the same check as Lambda against a disposable in-memory fixture."""
import json
from guard import BASELINE, check


class Bucket:
    def __init__(self):
        self.state = BASELINE.copy()
        self.writes = 0

    def get_public_access_block(self, Bucket):
        return {'PublicAccessBlockConfiguration': self.state.copy()}

    def put_public_access_block(self, Bucket, PublicAccessBlockConfiguration):
        self.writes += 1
        self.state = PublicAccessBlockConfiguration.copy()


def run():
    s3 = Bucket()
    results = [check(s3, 'fixture')]
    s3.state['BlockPublicPolicy'] = False
    results.extend([check(s3, 'fixture'), check(s3, 'fixture', True), check(s3, 'fixture', True)])
    return dict(source='LOCAL SIMULATION', steps=results, writes=s3.writes)


if __name__ == '__main__':
    print(json.dumps(run(), indent=2))
