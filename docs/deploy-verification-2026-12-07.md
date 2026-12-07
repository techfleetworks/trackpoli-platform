# Deploy pipeline verification note (2026-12-07)

A short, dated note recording a verification pass over TrackPoli's GitHub-driven
deployment path. This is a documentation-only record; it changes no application
code, schema, configuration, or deploy behaviour.

## What was verified

- Deployment for TrackPoli is driven by **GitHub Actions**: a push/merge to `main`
  runs `.github/workflows/deploy-production.yml`, and the workflow also exposes a
  manual `workflow_dispatch` trigger.
- The `production` and `staging` deployment environments exist in GitHub, and a
  maintainer can trigger the production deploy workflow.
- Every production deploy is recorded under the repository's GitHub Deployments
  history, giving a per-run audit trail.

## Scope and limits

- This note asserts only the **GitHub deployment mechanism** is in place and
  reachable. It makes no claim about the health of any downstream hosting target
  or post-deploy verification step, which are tracked separately.
- Evidence state: `observed` (from the repository's workflow definitions and the
  GitHub Deployments/Actions history). Limitation: a point-in-time note; verify
  against the live workflows and run history before relying on it.

This file is a temporary verification marker and can be removed once its purpose
is served.
