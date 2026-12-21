// AI art check: one trip → cover, page frame and a sticker per stop through the app's own art route,
// then a second trip in the same city and style must reuse every picture (no new cost).
// Run: APP_URL=http://localhost:3000 AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... \
//      CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" node scripts/check-art.mjs <photo dir with p0.jpg…> [style] [city]
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const [photoDir, style = 'adventure', city = 'paris'] = process.argv.slice(2)
const app = process.env.APP_URL
const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const password = process.env.CHECK_LOGIN_PASSWORD
const email = `check-art-${Date.now()}@example.com`
console.log('test user:', email)

const CITIES = {
  paris: {
    place: 'Paris, Île-de-France, France',
    title: 'The map of lost bridges',
    stops: [
      ['Eiffel Tower', 48.8584, 2.2945, 'The first clue', 'An old map points to the iron tower.', 'It was here all along.'],
      ['Pont Neuf', 48.8571, 2.3412, 'The oldest bridge', 'The clue hides under the oldest bridge.', 'Count the faces.'],
      ['Louvre Museum', 48.8606, 2.3376, 'The glass door', 'A glass pyramid guards the next step.', 'Through the glass.'],
      ['Notre-Dame de Paris', 48.853, 2.3499, 'The treasure', 'The bells ring for the end of the quest.', 'We made it.'],
    ],
  },
}
CITIES.mumbai = {
  place: 'Mumbai, Maharashtra, India',
  title: 'The Colaba job',
  stops: [
    ['Gateway of India', 18.922, 72.8347, 'The setup', 'The crew meets where the boats come in.', 'Nobody looks twice at a tourist.'],
    ['Chhatrapati Shivaji Maharaj Vastu Sangrahalaya', 18.9269, 72.8326, 'Casing the vault', 'Count the guards, count the doors.', 'Three exits. One chance.'],
    ['Flora Fountain', 18.9322, 72.8317, 'The handoff', 'A folded map changes hands by the fountain.', 'You were never here.'],
    ['Marine Drive', 18.9432, 72.8236, 'The getaway', 'The city lights cover the escape.', 'Drive.'],
  ],
}
CITIES.kyoto = {
  place: 'Kyoto, Japan',
  title: 'The lantern key',
  stops: [
    ['Kiyomizu-dera', 34.9949, 135.785, 'The note on the stage', 'A folded note waits on the wooden stage.', 'Who left this here?'],
    ['Sannenzaka', 34.9965, 135.7811, 'Footsteps on the stairs', 'The same umbrella turns every corner ahead.', 'Slow down… or speed up?'],
    ['Yasaka Pagoda', 34.9986, 135.7792, 'The five-storey witness', 'A tiny chalk fox on the pagoda gate.', 'A fox. Of course.'],
    ['Yasaka Shrine', 35.0037, 135.7785, 'The lanterns', 'One lantern string holds a small brass key.', 'Too easy.'],
    ['Gion Shirakawa', 35.0059, 135.7748, 'The willow bridge', 'The stream hides a little brass box.', 'So that is where you went.'],
    ['Pontocho Alley', 35.005, 135.7708, 'The reveal', 'The box holds a photo of me from this morning.', 'It was me all along.'],
  ],
}
const C = CITIES[city]
const photos = readdirSync(photoDir).filter((f) => /^p\d+\.jpg$/.test(f)).map((f) => readFileSync(join(photoDir, f)))
const db = createClientFromEnv()
if ((await db.auth.signUp.email({ email, password, name: 'art' })).error) throw new Error('sign up failed')
if ((await db.auth.signIn.email({ email, password })).error) throw new Error('sign in failed')
const cookie = await sessionCookie()

async function makeTrip(shoot) {
  const diary = (await db.from('diaries').insert({ title: C.title, place_name: C.place, style, scene_count: C.stops.length }).select('id').single()).data
  const scenes = (await db.from('scenes').insert(C.stops.map(([n, lat, lng, t, beat, line], i) => ({ diary_id: diary.id, order_index: i, landmark_name: n, landmark_lat: lat, landmark_lng: lng, scene_title: t, story_beat: beat, dialogue: line }))).select('id, order_index')).data
  scenes.sort((a, b) => a.order_index - b.order_index)
  if (shoot) {
    for (const [i, s] of scenes.entries()) {
      const body = photos[i % photos.length]
      const link = await post('/api/photos/upload-url', { scene_id: s.id, content_type: 'image/jpeg', size: body.length, small_size: body.length })
      for (const u of [link.url, link.small_url]) await fetch(u, { method: 'PUT', body, headers: { 'content-type': 'image/jpeg' } })
      const saved = await post('/api/photos/confirm', { scene_id: s.id, key: link.key, width: 1024, height: 768 })
      await post(`/api/scenes/${s.id}/approve`, { photo_id: saved.photo_id })
    }
  }
  return diary.id
}

async function paint(id) {
  const log = []
  for (let round = 0; round < 20; round++) {
    const t0 = Date.now()
    const r = await post(`/api/diaries/${id}/art`, {})
    log.push({ made: r.made ?? null, ready: `${r.ready}/${r.total}`, s: ((Date.now() - t0) / 1000).toFixed(1), stopped: r.stopped })
    if (!r.ok || r.done) break
  }
  return log
}

const first = await makeTrip(true)
const log1 = await paint(first)
console.log('first trip:', log1)
const asm = await post(`/api/diaries/${first}/assemble`, {})
const share = await post(`/api/diaries/${first}/share`, { public: true })
const book = await (await fetch(`${app}/api/diaries/${first}/book`, { headers: { cookie } })).json()
const art = book.book?.art ?? {}
const stickers = (book.book?.pages ?? []).filter((p) => p.kind === 'scene' && p.sticker).length
const geo = (book.book?.pages ?? []).filter((p) => p.kind === 'scene' && p.geo).length

const second = await makeTrip(false)
const log2 = await paint(second)
console.log('second trip (same city and style):', log2)
const reused = log2.length === 1 && log2[0].made === null && log2[0].ready.split('/')[0] === log2[0].ready.split('/')[1]
const signedOut = await (await fetch(`${app}/api/diaries/${first}/art`, { method: 'POST' })).json()

const okAll = asm.ok && share.ok && art.cover && art.page && stickers === C.stops.length && geo === C.stops.length && reused && signedOut.code === 'signed_out'
console.log({ cover: !!art.cover, page: !!art.page, stickers, geo, reused, signedOut: signedOut.code, link: share.ok ? `${app}/d/${share.share.token}` : null }, okAll ? 'OK' : 'FAIL')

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
