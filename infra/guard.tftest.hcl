mock_provider "aws" {}
run "default_read_only" {
  command = plan
  assert {
    condition     = length(local.actions) == 1 && local.actions[0] == "s3:GetBucketPublicAccessBlock" && aws_lambda_function.guard.environment[0].variables["REPAIR"] == "false"
    error_message = "Unexpected mutation access"
  }
  assert {
    condition     = alltrue([aws_s3_bucket_public_access_block.assets.block_public_acls, aws_s3_bucket_public_access_block.assets.ignore_public_acls, aws_s3_bucket_public_access_block.assets.block_public_policy, aws_s3_bucket_public_access_block.assets.restrict_public_buckets])
    error_message = "Incomplete baseline"
  }
}
run "explicit_repair" {
  command = plan
  variables { repair = true }
  assert {
    condition     = contains(local.actions, "s3:PutBucketPublicAccessBlock") && aws_lambda_function.guard.environment[0].variables["REPAIR"] == "true"
    error_message = "Repair permission and runtime must agree"
  }
}
run "web_disabled" {
  command = plan
  assert {
    condition     = length(module.web) == 0
    error_message = "The dashboard requires explicit opt-in"
  }
}
run "reject_public_access" {
  command = plan
  variables {
    dashboard = { viewer = "0.0.0.0/0", image = "registry/repo@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", certificate = "arn:aws:acm:us-east-1:123456789012:certificate/example" }
  }
  expect_failures = [var.dashboard]
}
