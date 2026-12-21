// End-to-end photo upload + director's note + keep-take check through the app's own API routes.
// Creates one throwaway user (delete it afterwards). Local stack or preview only.
// Run: APP_URL=http://localhost:3000 AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... \
//      CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" node scripts/check-upload.mjs clean.jpg exif.jpg
import { readFileSync } from 'node:fs'
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const [cleanPath, exifPath] = process.argv.slice(2)
const app = process.env.APP_URL
const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const password = process.env.CHECK_LOGIN_PASSWORD
const email = `check-upload-${Date.now()}@example.com`
console.log('test user:', email)

const db = createClientFromEnv()
const up = await db.auth.signUp.email({ email, password, name: 'upload' })
if (up.error) throw new Error(up.error.message)
const si = await db.auth.signIn.email({ email, password })
if (si.error) throw new Error(si.error.message)

// The app's server routes read the session from a cookie, as a browser would send it.
const cookie = await sessionCookie()

const diary = (await db.from('diaries').insert({ title: 'upload check', place_name: 'Test', style: 'mystery' }).select('id').single()).data
const scene = (await db.from('scenes').insert({ diary_id: diary.id, order_index: 0, landmark_name: 'India Gate', scene_title: 'The tip-off', pose: 'Stand facing the camera', angle: 'The arch behind you' }).select('id').single()).data

async function upload(path) {
  const body = readFileSync(path)
  const link = await post('/api/photos/upload-url', { scene_id: scene.id, content_type: 'image/jpeg', size: body.length, small_size: body.length })
  if (!link.ok) return link
  // The test photos are small, so the same bytes serve as the review copy.
  for (const u of [link.url, link.small_url]) {
    const put = await fetch(u, { method: 'PUT', body, headers: { 'content-type': 'image/jpeg' } })
    if (!put.ok) return { ok: false, code: `s3_${put.status}` }
  }
  return post('/api/photos/confirm', { scene_id: scene.id, key: link.key, width: 800, height: 600 })
}
async function post(path, body) {
  const r = await fetch(app + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) })
  return r.json()
}

try {
  const signedOut = await (await fetch(app + '/api/photos/upload-url', { method: 'POST', body: '{}' })).json()
  const clean = await upload(cleanPath)
  const view = clean.view_url ? (await fetch(clean.view_url)).status : 0
  const exif = await upload(exifPath)
  const status = (await db.from('scenes').select('status').eq('id', scene.id).single()).data.status
  const note = clean.ok ? await post(`/api/photos/${clean.photo_id}/note`, {}) : {}
  const again = clean.ok ? await post(`/api/photos/${clean.photo_id}/note`, {}) : {}
  const saved = (await db.from('director_notes').select('verdict').eq('photo_id', clean.photo_id ?? '00000000-0000-0000-0000-000000000000')).data ?? []
  const keep = clean.ok ? await post(`/api/scenes/${scene.id}/approve`, { photo_id: clean.photo_id }) : {}
  const finalStatus = (await db.from('scenes').select('status').eq('id', scene.id).single()).data.status
  const ok = signedOut.code === 'signed_out' && clean.ok && view === 200 && exif.code === 'exif' && status === 'shot'
    && note.ok && ['approve', 'retake'].includes(note.verdict) && again.source === 'saved' && saved.length === 1
    && keep.ok && finalStatus === 'approved'
  console.log({ signedOut: signedOut.code, clean: clean.ok, view, exif: exif.code, sceneStatus: status, note: note.verdict, noteText: note.note, second: again.source, notesSaved: saved.length, kept: finalStatus }, ok ? 'OK' : 'FAIL')
  if (!clean.ok) console.log('clean upload error:', clean)
  process.exitCode = ok ? 0 : 1
} finally {
  await db.from('diaries').delete().eq('id', diary.id)
}

async function sessionCookie() {
  // Sign in once more over HTTP to capture the backend's session cookie (local: cookie mode).
  const r = await fetch(`${url}/auth/sign-in/email`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json', origin: new URL(url).origin },
    body: JSON.stringify({ email, password }),
  })
  const line = r.headers.getSetCookie().find((l) => /session_token=[^;]+/.test(l))
  if (!line) throw new Error('no session cookie: ' + r.status)
  return line.split(';')[0]
}
