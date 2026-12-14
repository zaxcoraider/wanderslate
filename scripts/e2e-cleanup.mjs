// Deletes the throwaway users the e2e trip test made on the LOCAL stack (emails e2e-<project>-<time>@example.com),
// plus their photos in S3 (photos/<userId>/). Their database rows go with the user (on delete cascade).
// Usage: npm run e2e:cleanup
import { execFileSync } from 'node:child_process'

const run = (args) => execFileSync('aws', args, { encoding: 'utf8' })
const bucket = process.env.BUCKET_NAME
if (!bucket) throw new Error('BUCKET_NAME missing (run through npm so .env.local is loaded)')

const users = JSON.parse(run(['amplifygen3', 'local', 'backend', 'user', 'list', '--output', 'json'])).Items ?? []
const e2e = users.filter((u) => /^e2e-[a-z]+-\d+@example\.com$/.test(u.Email))
for (const u of e2e) {
  run(['s3', 'rm', `s3://${bucket}/photos/${u.Id}/`, '--recursive', '--profile', process.env.AWS_PROFILE ?? 'wanderslate'])
  run(['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', u.Email, '--yes'])
  console.log('removed', u.Email)
}
console.log(`removed ${e2e.length} e2e user(s) and their photos`)
