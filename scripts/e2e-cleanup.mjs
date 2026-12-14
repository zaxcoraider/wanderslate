// Deletes the throwaway users the e2e tests made, plus their photos in S3 (photos/<userId>/).
// Their database rows go with the user (on delete cascade). Two kinds: old e2e-<project>-<time>@example.com
// sign-ups, and the guest passes listed in test-results/e2e-guests.txt (never other guests: they are real visitors).
// Usage: npm run e2e:cleanup                     (local stack)
//        npm run e2e:cleanup -- --env preview     (cloud preview; production is refused)
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'

const envIdx = process.argv.indexOf('--env')
const env = envIdx > 0 ? process.argv[envIdx + 1] : null
if (env && env !== 'preview') throw new Error('only the local stack or --env preview')
const profile = process.env.AWS_PROFILE ?? 'wanderslate'
const bucket = process.env.BUCKET_NAME
if (!bucket) throw new Error('BUCKET_NAME missing (run through npm so .env.local is loaded)')

const run = (args) => execFileSync('aws', args, { encoding: 'utf8' })
const userCmd = (sub, ...rest) =>
  env
    ? ['amplifygen3', 'backend', 'user', sub, '--env', env, '--profile', profile, ...rest]
    : ['amplifygen3', 'local', 'backend', 'user', sub, ...rest]

const users = JSON.parse(run(userCmd('list', '--output', 'json'))).Items ?? []
const LIST = 'test-results/e2e-guests.txt'
const testGuests = new Set(existsSync(LIST) ? readFileSync(LIST, 'utf8').split('\n').filter(Boolean) : [])
const e2e = users.filter((u) => /^e2e-[a-z]+-\d+@example\.com$/.test(u.Email) || testGuests.has(u.Email))
for (const u of e2e) {
  run(['s3', 'rm', `s3://${bucket}/photos/${u.Id}/`, '--recursive', '--profile', profile])
  run(userCmd('delete', '--email', u.Email, '--yes'))
  console.log('removed', u.Email)
}
console.log(`removed ${e2e.length} e2e user(s) and their photos${env ? ` (${env})` : ''}`)
if (existsSync(LIST)) rmSync(LIST)
