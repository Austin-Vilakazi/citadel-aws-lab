"""Check one Terraform-managed bucket. Event payloads never choose the target."""
import json
import os

FLAGS = ('BlockPublicAcls', 'IgnorePublicAcls', 'BlockPublicPolicy', 'RestrictPublicBuckets')
BASELINE = dict.fromkeys(FLAGS, True)


def read(client, bucket):
    try:
        response = client.get_public_access_block(Bucket=bucket)
    except client.exceptions.ClientError as error:
        if error.response['Error']['Code'] != 'NoSuchPublicAccessBlockConfiguration':
            raise
        return {}
    return response['PublicAccessBlockConfiguration']


def check(client, bucket, repair=False):
    current = read(client, bucket)
    missing = [key for key in FLAGS if current.get(key) is not True]
    status = 'DRIFT' if missing else 'COMPLIANT'
    if missing and repair:
        client.put_public_access_block(Bucket=bucket, PublicAccessBlockConfiguration=BASELINE.copy())
        if read(client, bucket) != BASELINE:
            raise RuntimeError('Baseline failed verification')
        status = 'RESTORED'
    return {'status': status, 'changed_controls': missing}


def handler(event, context):
    import boto3
    result = check(boto3.client('s3'), os.environ['TARGET'], os.getenv('REPAIR') == 'true')
    print(json.dumps(result))
    if os.getenv("HISTORY"):
        persist(boto3.client("dynamodb"), os.environ["HISTORY"], result, context.aws_request_id)
    return result


def persist(client, table, result, request_id):
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    client.put_item(TableName=table, Item={
        'scope': {'S': 'assets'},
        'scan': {'S': now.isoformat() + '#' + request_id},
        'status': {'S': result['status']},
        'controls': {'S': json.dumps(result['changed_controls'])},
        'expires': {'N': str(int(now.timestamp()) + 604800)}
    })
