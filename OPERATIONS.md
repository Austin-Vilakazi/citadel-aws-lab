# Sandbox runbook

## No-spend mode

Use Citadel.html, local Python, or mocked Terraform tests. Even the base AWS stack can incur charges. No deployment is required for the demo. A cost alert does not stop spending.

## Before an authorised deployment

Use a dedicated sandbox and confirm the account and region. Avoid name collisions. Build guard.zip with python build.py, then run all checks from README. Review a Terraform plan in infra. Keep state private and backed up. The default plan still creates AWS resources. Never apply as part of CI. Keep repair false initially.

The optional dashboard needs an existing matching ACM certificate in the same region, an approved viewer IPv4 /32, and an accessible linux/amd64 container image by digest. Build the Dockerfile from the root and use an approved registry. Map the certificate hostname to dashboard_dns after provisioning. The load balancer, public IPv4 addresses and running tasks have ongoing costs. Other chargeable items include logs, metrics, alarms, storage, recovery, requests, registry and data transfer. No budget or hard spending cap is provisioned.

## Investigate

1. Inspect citadel-storage-drift, citadel-scan-errors and /aws/lambda/citadel-guard. Confirm scan freshness. Alarms have no notification subscriptions. A quiet alarm is not proof of recent execution.
2. Determine which controls changed. Review authorised changes, bucket policy, account controls and relevant audit events. Do not disable real security settings to stage a demo.
3. Reproduce with python demo.py. If remediation is approved, review the Terraform repair change. After verification return to read-only. Reconcile history with logs if DynamoDB failed after a write.
4. For a dashboard 503, check table name and Query permission. Health checks are process-only. Never fall back to fabricated results.

## Recovery

Run python -m unittest test_integration.Integration.test_recovery for the emulated backup drill. For a live incident restore the desired time into a new table, verify keys, TTL, access settings and sample records before changing readers. Preserve the source until validation. The local drill uses an on-demand backup, not a live point-in-time restore.

## Teardown

From the original infra directory and account review terraform plan -destroy. Confirm which objects, logs and history must be retained. Only after approval run terraform destroy and verify state and the console. The bucket refuses forced deletion. Never purge unrelated data. External images, DNS, backups, certificates and restored tables require separate review.

## Missing history after repair

A failed table write can leave a verified repair visible only in logs. The drift filter counts DRIFT, so an immediate RESTORED result will not increment that metric. Compare the Lambda request ID in logs with the suffix of each table sort key. A later compliant scan cannot establish who repaired the setting. Check the actual bucket configuration and preserve the original log before drawing conclusions.
