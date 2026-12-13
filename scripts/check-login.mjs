// Checks sign-up, sign-in and owner-only access (RLS) on the diaries table.
// Creates two throwaway users each run: use only on the local stack or preview, then delete them.
// Run: AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" node scripts/check-login.mjs
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const password = process.env.CHECK_LOGIN_PASSWORD // throwaway, never committed
async function user(tag) {
  const backend = createClientFromEnv()
  const email = `check-${tag}-${Date.now()}@example.com`
  console.log('test user:', email)
  for (const r of [await backend.auth.signUp.email({ email, password, name: tag }), await backend.auth.signIn.email({ email, password })])
    if (r.error) throw new Error(r.error.message)
  return backend
}
const a = await user('a'), b = await user('b')
const ins = await a.from('diaries').insert({ title: 'check', place_name: 'Test', style: 'heist' }).select('id')
if (ins.error) throw new Error(`${ins.error.code} ${ins.error.message}`)
const id = ins.data[0].id
try {
  const own = (await a.from('diaries').select('id')).data?.length
  const other = (await b.from('diaries').select('id')).data?.length
  const anon = (await createClientFromEnv().from('diaries').select('id')).data?.length ?? 0
  // b must not be able to change a's diary, and a must not be able to make it public
  await b.from('diaries').update({ title: 'hacked' }).eq('id', id)
  const title = (await a.from('diaries').select('title').eq('id', id).single()).data?.title
  const share = await a.from('diaries').update({ is_public: true }).eq('id', id)
  const ok = own === 1 && other === 0 && anon === 0 && title === 'check' && !!share.error
  console.log({ own, other, anon, title, shareBlocked: !!share.error }, ok ? 'OK' : 'FAIL')
  process.exitCode = ok ? 0 : 1
} finally {
  await a.from('diaries').delete().eq('id', id)
}
