// End-to-end diary check: script → photos → assemble → share link on/off, through the app's own routes.
// Creates one throwaway user and leaves the diaries shared so you can look at them; run with --cleanup <email> to remove.
// Run: APP_URL=http://localhost:3000 AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... \
//      CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" node scripts/check-diary.mjs <photo dir with p0.jpg…>
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const [photoDir] = process.argv.slice(2)
const app = process.env.APP_URL
const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const password = process.env.CHECK_LOGIN_PASSWORD
const email = `check-diary-${Date.now()}@example.com`
console.log('test user:', email)

const photos = readdirSync(photoDir).filter((f) => /^p\d+\.jpg$/.test(f)).map((f) => readFileSync(join(photoDir, f)))
const db = createClientFromEnv()
if ((await db.auth.signUp.email({ email, password, name: 'diary' })).error) throw new Error('sign up failed')
if ((await db.auth.signIn.email({ email, password })).error) throw new Error('sign in failed')
const cookie = await sessionCookie()

const STOPS = [
  ['India Gate', 28.6129, 77.2295, 'The tip-off', 'You get a message: meet at the arch.', 'Who sent this?'],
  ['Rajpath lawns', 28.6143, 77.2192, 'Being watched', 'Someone follows at a distance.', "Don't turn around."],
  ['National Gallery of Modern Art', 28.6105, 77.2343, 'The witness', 'A guard remembers a stranger.', 'And then the lights went out?'],
  ['Purana Qila', 28.6096, 77.2437, 'The reveal', 'The answer was in the old fort.', 'Of course.'],
]
const results = []
for (const style of ['adventure', 'heist', 'romance', 'mystery', 'comedy', 'scifi']) {
  const diary = (await db.from('diaries').insert({ title: `Delhi ${style}`, place_name: 'New Delhi', style, scene_count: 4 }).select('id').single()).data
  const scenes = (await db.from('scenes').insert(STOPS.map(([n, lat, lng, t, beat, line], i) => ({ diary_id: diary.id, order_index: i, landmark_name: n, landmark_lat: lat, landmark_lng: lng, scene_title: t, story_beat: beat, dialogue: line }))).select('id, order_index')).data
  scenes.sort((a, b) => a.order_index - b.order_index)
  // Shoot 3 of 4 scenes (the last stays empty), keep the first two takes.
  for (const [i, s] of scenes.slice(0, 3).entries()) {
    const body = photos[(i + style.length) % photos.length]
    const link = await post('/api/photos/upload-url', { scene_id: s.id, content_type: 'image/jpeg', size: body.length, small_size: body.length })
    for (const u of [link.url, link.small_url]) await fetch(u, { method: 'PUT', body, headers: { 'content-type': 'image/jpeg' } })
    const saved = await post('/api/photos/confirm', { scene_id: s.id, key: link.key, width: 1024, height: 768 })
    if (i < 2) await post(`/api/scenes/${s.id}/approve`, { photo_id: saved.photo_id })
  }
  const asm = await post(`/api/diaries/${diary.id}/assemble`, {})
  const book = await (await fetch(`${app}/api/diaries/${diary.id}/book`, { headers: { cookie } })).json()
  const scenePages = book.book?.pages.filter(p=>p.kind==='scene') ?? []
  if (scenePages.length!==4 || !scenePages[0].photo || !scenePages[1].photo || scenePages[2].photo || scenePages[3].photo) throw new Error("Only kept takes should be visible")
  const share = await post(`/api/diaries/${diary.id}/share`, { public: true })
  const page = share.ok ? await fetch(`${app}/d/${share.share.token}`) : { status: 0 }
  results.push({ style, assembled: asm.ok, pages: asm.pages, source: asm.source, bookPages: book.book?.pages.length, kinds: book.book?.pages.map((p) => p.kind[0]).join(''), shared: page.status, link: share.ok ? `${app}/d/${share.share.token}` : null, diary: diary.id, token: share.share?.token })
}
// Turning a link off must kill it; turning it on again makes a different token.
const r0 = results[0]
await post(`/api/diaries/${r0.diary}/share`, { public: false })
const dead = await (await fetch(`${app}/d/${r0.token}`)).text()
const again = await post(`/api/diaries/${r0.diary}/share`, { public: true })
const signedOut = await (await fetch(`${app}/api/diaries/${r0.diary}/book`)).json()
const ok = results.every((r) => r.assembled && r.shared === 200 && /^cm.*e$/.test(r.kinds) && (r.kinds.match(/s/g) ?? []).length === 4) && dead.includes("isn&#x27;t shared") && again.share.token !== r0.token && signedOut.code === 'signed_out'
r0.link = `${app}/d/${again.share.token}`
console.log(JSON.stringify(results.map((r) => ({ ...r, diary: undefined, token: undefined })), null, 1))
console.log({ oldLinkDead: dead.includes("isn&#x27;t shared"), newToken: again.share.token !== r0.token, signedOutBook: signedOut.code }, ok ? 'OK' : 'FAIL')

async function post(path, body) {
  const r = await fetch(app + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) })
  return r.json()
}
async function sessionCookie() {
  const r = await fetch(`${url}/auth/sign-in/email`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json', origin: new URL(url).origin }, body: JSON.stringify({ email, password }) })
  const line = r.headers.getSetCookie().find((l) => /session_token=[^;]+/.test(l))
  if (!line) throw new Error('no session cookie: ' + r.status)
  return line.split(';')[0]
}
