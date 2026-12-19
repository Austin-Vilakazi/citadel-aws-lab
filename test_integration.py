"""No AWS credentials or network required once dependencies are installed."""
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import boto3
from moto import mock_aws

from guard import BASELINE, handler
from app import data


@mock_aws
@patch.dict(os.environ, {'AWS_DEFAULT_REGION':'us-east-1','TARGET':'citadel-local-test',
                          'HISTORY':'history','REPAIR':'false'})
class Integration(unittest.TestCase):
    def setUp(self):
        self.s3 = boto3.client('s3',region_name='us-east-1')
        self.bucket = 'citadel-local-test'
        self.s3.create_bucket(Bucket=self.bucket)
        self.db = boto3.client('dynamodb',region_name='us-east-1')
        self.db.create_table(TableName='history', BillingMode='PAY_PER_REQUEST',
            KeySchema=[{'AttributeName':'scope','KeyType':'HASH'},{'AttributeName':'scan','KeyType':'RANGE'}],
            AttributeDefinitions=[{'AttributeName':k,'AttributeType':'S'} for k in ('scope','scan')])

    def test_pipeline(self):
        for i in range(4):
            if i < 2:
                self.s3.put_public_access_block(Bucket=self.bucket,
                    PublicAccessBlockConfiguration=dict(BASELINE,BlockPublicPolicy=i==0))
            if i==2:
                os.environ['REPAIR']='true'
            handler({}, SimpleNamespace(aws_request_id=str(i)))
        self.assertEqual([r['status'] for r in data()['steps']],['COMPLIANT','DRIFT','RESTORED','COMPLIANT'])
        self.assertEqual(self.s3.get_public_access_block(Bucket=self.bucket)['PublicAccessBlockConfiguration'],BASELINE)

    def test_recovery(self):
        handler({}, SimpleNamespace(aws_request_id='original'))
        saved = data()
        backup = self.db.create_backup(TableName='history', BackupName='rehearsal')['BackupDetails']['BackupArn']
        handler({}, SimpleNamespace(aws_request_id='after'))
        self.db.restore_table_from_backup(TargetTableName='recovered', BackupArn=backup)
        with patch.dict(os.environ, {'HISTORY':'recovered'}):
            self.assertEqual(data(), saved)
        self.assertEqual(len(data()['steps']),2)
