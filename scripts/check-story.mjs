// End-to-end check of place search → diary → streamed script → route map, through the app's API.
// Creates one throwaway user (delete it afterwards). Local stack or preview only.
// Run: APP_URL=... AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_LOGIN_PASSWORD=... node scripts/check-story.mjs "Colaba, Mumbai" heist 5
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const [query = 'Colaba, Mumbai', style = 'heist', count = '5'] = process.argv.slice(2)
const app = process.env.APP_URL, url = process.env.AMPLIFY_BACKEND_URL, key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const password = process.env.CHECK_LOGIN_PASSWORD
const email = `check-story-${Date.now()}@example.com`
console.log('test user:', email)

const db = createClientFromEnv()
for (const r of [await db.auth.signUp.email({ email, password, name: 'story' }), await db.auth.signIn.email({ email, password })]) if (r.error) throw new Error(r.error.message)
const r = await fetch(`${url}/auth/sign-in/email`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json', origin: new URL(url).origin }, body: JSON.stringify({ email, password }) })
const cookie = r.headers.getSetCookie().find((l) => /session_token=[^;]+/.test(l)).split(';')[0]

const search = await (await fetch(`${app}/api/places/search?q=${encodeURIComponent(query)}`, { headers: { cookie } })).json()
if (!search.ok || !search.places.length) throw new Error('place search failed: ' + JSON.stringify(search))
const place = search.places[0]
console.log('place:', place.name, '|', place.address, [place.lng, place.lat])

const diary = (await db.from('diaries').insert({ title: 'story check', place_name: place.name, place_lat: place.lat, place_lng: place.lng, style, scene_count: Number(count) }).select('id').single()).data
try {
  const t0 = Date.now()
  const res = await fetch(`${app}/api/diaries/${diary.id}/story`, { method: 'POST', headers: { cookie } })
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf = '', scenes = 0, done = false, firstCard = 0
  for (;;) {
    const c = await reader.read(); if (c.done) break
    buf += c.value; const lines = buf.split('\n'); buf = lines.pop()
    for (const l of lines.filter(Boolean)) {
      const e = JSON.parse(l)
      const ms = Date.now() - t0
      if (e.type === 'scene') { scenes++; if (!firstCard) firstCard = ms; console.log(`  ${ms}ms scene ${e.scene.order_index + 1}: ${e.scene.landmark_name} — ${e.scene.scene_title}`) }
      else if (e.type === 'meta') console.log(`  ${ms}ms meta: "${e.title}" (${e.source})${e.walk?.durationS ? `, walk ${Math.round(e.walk.durationS / 60)} min / ${(e.walk.distanceM / 1000).toFixed(1)} km` : ''}`)
      else if (e.type === 'done') done = true
      else console.log(`  ${ms}ms ${e.type}: ${e.message}`)
    }
  }
  const saved = (await db.from('scenes').select('id', { count: 'exact', head: true }).eq('diary_id', diary.id)).count
  const map = await fetch(`${app}/api/diaries/${diary.id}/map`, { headers: { cookie } })
  const again = await fetch(`${app}/api/diaries/${diary.id}/story`, { method: 'POST', headers: { cookie } })
  const ok = done && scenes === Number(count) && saved === Number(count) && map.status === 200 && again.status === 409
  console.log({ done, scenes, saved, firstCardMs: firstCard, totalMs: Date.now() - t0, map: `${map.status} ${map.headers.get('content-type')}`, secondRun: again.status }, ok ? 'OK' : 'FAIL')
  process.exitCode = ok ? 0 : 1
} finally {
  await db.from('diaries').delete().eq('id', diary.id)
}
