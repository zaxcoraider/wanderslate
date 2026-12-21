#!/bin/sh
# Spending report: what the app counted in the last 30 days (by kind) against its caps, per environment,
# and what AWS actually billed this month (before credits). Read-only.
# Usage: npm run usage            (needs the local container runtime, like `db query`)
set -e
export AWS_PROFILE=wanderslate AWS_AMPLIFY_CONTAINER_RUNTIME=${AWS_AMPLIFY_CONTAINER_RUNTIME:-finch}
for env in production preview; do
  echo "== $env: last 30 days (AI cap \$5, illustration cap \$15)"
  aws amplifygen3 db query --env "$env" "select kind, count(*) calls, round(sum(cost_estimate)::numeric, 3) usd, count(distinct user_id) travellers from usage_events where created_at > now() - interval '30 days' and not pending group by 1 union all select 'AI total (counts to cap)', null, round(coalesce(sum(cost_estimate),0)::numeric, 3), null from usage_events where created_at > now() - interval '30 days' and kind in ('story','note','assemble','voice') union all select 'illustrations (counts to cap)', null, round(coalesce(sum(cost),0)::numeric, 3), null from art_assets where updated_at > now() - interval '30 days' order by 1" | tail -n +1
done
start=$(date -u +%Y-%m-01); end=$(date -u -v+1d +%Y-%m-%d 2>/dev/null || date -u -d tomorrow +%Y-%m-%d)
echo "== AWS bill, $start to today, before credits (Bedrock, Location, Polly, S3)"
aws ce get-cost-and-usage --region us-east-1 --time-period Start=$start,End=$end --granularity MONTHLY --metrics UnblendedCost \
  --filter '{"And":[{"Dimensions":{"Key":"RECORD_TYPE","Values":["Usage"]}},{"Dimensions":{"Key":"SERVICE","Values":["Amazon Bedrock","Amazon Location Service","Amazon Polly","Amazon Simple Storage Service"]}}]}' \
  --group-by Type=DIMENSION,Key=SERVICE --query "ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]" --output text
echo "(Illustrations are billed by the image service, not AWS. Local tests and scripts also use Bedrock but are not counted by the app.)"
