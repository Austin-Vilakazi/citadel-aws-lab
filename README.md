# Citadel · S3 configuration drift and recovery

[Try the 3D replay](https://austin-vilakazi.pages.dev/citadel) · [Inspect the Python check](guard.py) · [Review the IAM policy](infra/main.tf) · [Read the runbook](OPERATIONS.md)

What happens if an S3 repair succeeds but the audit record never reaches DynamoDB?

I built Citadel to test how a monitor should handle that gap. It checks four S3 Block Public Access settings on one bucket. Repair is off by default. When enabled, the function writes the baseline, reads all four values back and fails if any value is wrong.

[![Desktop simulation showing BlockPublicPolicy switched off during the second scan](docs/replay.jpg)](https://austin-vilakazi.pages.dev/citadel)

Choose **Replay incident**, then **Amazon S3**. The browser replays a [local Python run](docs/replay.json). It has no connection to an AWS account.

| Scan | Observation | S3 configuration writes |
|---|---|---:|
| 1 | All four settings enabled | 0 |
| 2 | BlockPublicPolicy disabled in the fixture, repair off | 0 |
| 3 | Repair enabled, all four values verified | 1 |
| 4 | Same baseline, no further change | 0 |

Turning off one guardrail does not establish that data became public. The lab tests configuration drift. It does not evaluate every policy that affects access.

## When history fails

In the [retry test](test_retries.py), the first call restores S3 and then fails to save the result. The second call sees a compliant bucket. Across both calls there is **one S3 write**, but the only successful history entry says COMPLIANT. A reviewer looking only at the table could miss the repair.

The handler logs its result before attempting persistence. In a deployment I would reconcile logs with the table using a stable incident ID and track failed history writes separately. Concurrent invocations remain a separate risk.

## Reproduce the result

Run these from the repository root with Python 3.12 or 3.13. The first three commands use the standard library only.

```sh
python demo.py
python -m unittest -v test_guard test_app test_retries
python report.py
```

Open the generated [Citadel.html](Citadel.html) offline. For the full suite, including the emulated S3 and DynamoDB tests, use a virtual environment.

```sh
python -m pip install -r requirements-test.txt
python -m unittest -v
```

[14 local test results](docs/tests.txt) cover the control logic, HTTP interface, emulated backup restore and failure handling. These tests do not establish live IAM behaviour or recovery time.

## Infrastructure design

![EventBridge invokes Guard to check S3 and record results in DynamoDB and CloudWatch](docs/architecture.svg)

[Terraform](infra/) defines the hourly schedule, Lambda role, bucket, history table and monitoring. The optional web module serves a read-only view through an application load balancer. The public replay runs independently of that module.

To check the infrastructure locally with Terraform 1.10.5 and the locked AWS provider, run the following. The four [mock plans](infra/guard.tftest.hcl) cover default permissions, explicit repair, disabled web infrastructure and rejection of an unrestricted viewer CIDR.

```sh
python build.py
terraform -chdir=infra fmt -check
terraform -chdir=infra init -backend=false -lockfile=readonly
terraform -chdir=infra validate
terraform -chdir=infra test
```

To rebuild the Three.js viewer after editing [ui](ui/), run `npm ci --ignore-scripts`, `npm run build` and `python report.py` in order. The [manual workflow](.github/workflows/check.yml) compares rebuilt files, runs tests and probes the Docker container. It never applies Terraform. Deploying these resources can incur charges.

## Decisions

- The event cannot choose the target. A dedicated Lambda role permits reading the bucket configuration. The repair switch changes both code behaviour and IAM. It never grants object reads.
- A scan checks configuration, not effective data exposure. Account, organisation and policy controls also matter. An hourly scan can miss brief changes. A failed read raises an error and cannot trigger repair.
- One DynamoDB partition is appropriate for a single hourly monitor. History expires after seven days with asynchronous TTL deletion. Concurrent retries may produce additional entries. Point-in-time recovery is configured.
- The optional web module uses two routed subnets, a TLS listener restricted to one IPv4 address, and two to four tasks. Tasks use public IPs for outbound HTTPS without NAT gateways. Only the load balancer security group can reach port 8080. This trades private egress isolation for simplicity. There is no user authentication. Keep the service restricted to a sandbox.
- This is a demonstration HTTP server. Before production use, add identity-based access, private networking, request limits, state locking, notification routing and appropriate retention. Dashboard refresh is manual.

See [Operations](OPERATIONS.md) for incident response, recovery, costs and teardown.

## The 3D replay

Open Citadel.html in a current browser. All models, controls, code and simulated scan data travel with the file. No network or sign-in is needed. WebGL 2 renders the full scene. A simple node view is available without it.

Select Replay incident, pause at the changed setting and inspect Amazon S3. Continue to see the verified repair. Select any service label or model for its role in the system. Drag to orbit and use the reset control to return to the original view. Sound is opt-in. Motion preferences suppress moving packets.

The simulated sequence is generated by demo.py using the Guard logic. In AWS mode the server shows the most recent recorded scan and the service detail view lists the available history. The CloudWatch trace is an illustration, not live telemetry.

To rebuild the offline file from source, run npm ci, npm run build and python report.py. The source is in ui/. Three.js is bundled under its MIT licence. The matte, orthographic scene and direct service interaction are deliberate. Avoid generic grids of status cards and document-style framing.


## Attribution

The bundled viewer includes Three.js r171 under its [MIT licence](docs/three-LICENSE.txt). The original notice is also embedded in both generated HTML files.
