# Proof: built with the AWS Agent Toolkit and its Amplify skill

Wanderslate was created, developed and deployed with the `aws-amplify` skill from the AWS Agent Toolkit. These are the real command logs, kept as the work happened.

## Start here

| Step | Log |
|---|---|
| 1. The Amplify skill is installed with `aws agent-toolkit add-skill` | [Claude Code](2026-12-12-skill-installed.log), [Kiro](2026-12-12-skill-installed-kiro.log) |
| 2. The Amplify Gen 3 app is created | [create](2026-12-13-create.log), [local setup](2026-12-13-local-init.log) |
| 3. Amazon Bedrock and Amazon S3 are connected | [Bedrock](2026-12-13-integration-bedrock.log), [S3](2026-12-13-integration-s3.log), [S3 production](2026-12-13-integration-s3-production.log) |
| 4. First preview and production deploys | [preview](2026-12-13-deploy-preview.log), [production](2026-12-13-deploy-production.log) |
| 5. Database security checks | [preview](2026-12-13-db-lint-preview.log), [production](2026-12-14-db-lint-production.log) |
| 6. Email accounts: settings, migration and deploy | [preview](2026-12-22-deploy-preview-accounts.log), [production](2026-12-22-deploy-production-accounts.log) |

Every other file is one deploy: `<date>-deploy-<environment>-<what changed>.log`.

## In the code

- `amplify.jsonc` is the Gen 3 app, backend and sign-in configuration.
- `migrations/` has the SQL migrations, with grants, row-level security and policies in the same file as each table.
- Commits made through the skill say `via aws-amplify skill`. List them with `git log --oneline --grep="aws-amplify skill"`.
