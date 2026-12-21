# Wanderslate

**Your trip is a movie. We write the script.**

Pick a place and a story style. Wanderslate writes a short film across **real landmarks in walking order**, hands you a **shot card** for every stop (pose, angle, prop, a line of dialogue), checks each photo like a film director, and turns your **real, unedited photos** into an illustrated storybook you can share or print.

**Live app:** https://wanderslate.amplify.app · **Sample storybook (no sign-in):** https://wanderslate.amplify.app/demo

Built for the **AWS Amplify your Ideas** competition (category: **#personal-expression**) on **AWS Amplify Gen 3**, with the **AWS Agent Toolkit Amplify skill** ([proof](docs/proof/)).

<table>
  <tr>
    <td><img src="docs/screenshots/01-landing.jpg" width="200" alt="Landing page with the Kyoto storybook cover"></td>
    <td><img src="docs/screenshots/06-storyboard.jpg" width="200" alt="Storyboard: real landmarks on a walking route with a shot card per scene"></td>
    <td><img src="docs/screenshots/07-shot-card.jpg" width="200" alt="Shoot screen: the shot card for the first scene"></td>
    <td><img src="docs/screenshots/04-demo-scene.jpg" width="200" alt="A storybook scene page from the Kyoto mystery demo"></td>
  </tr>
  <tr>
    <td align="center">Pick a story</td>
    <td align="center">Walk real landmarks</td>
    <td align="center">Shoot each scene</td>
    <td align="center">Get a storybook</td>
  </tr>
</table>

## The problem

Trip photos all look the same: a person, a landmark, a smile, hundreds of times. They end up as a camera roll nobody scrolls back through. People don't lack a camera. They lack a **reason to take a different photo**, and something to turn the photos into a story afterwards.

Wanderslate gives a walk a plot. A heist in Mumbai, a mystery in Kyoto, a romance in Paris: each stop becomes a scene with a direction to follow, and at the end the photos are already a book.

## How it works

1. **Script.** Choose a place and one of six styles: adventure, heist, romance, mystery, comedy or sci-fi. Amazon Location finds real landmarks nearby and orders them into a walking route. Amazon Bedrock (Nova 2 Lite) writes one scene per stop. Scenes stream in one by one while you watch.
2. **Shoot.** At each stop the shot card tells you where to stand, how to pose and what to say. Take the photo, and the **director** (Nova vision) looks at it: *"Take 2: step back. The top roof was cut off."* Pose and framing notes are advice only. You can always keep a take.
3. **Storybook.** Your photos become a framed storybook: cover, route map, chapter cards, one page per scene with captions, and end credits. It has AI-painted page art for the city and style. Share it with a link (on/off), or download it: a print-ready PDF (A5 book or A4 home printer), page pictures, Instagram Story and square frames, or a cover poster. Downloads are made on your own device.

**Photos stay real.** Wanderslate never edits faces, bodies or clothes. AI art only paints the frames, places and objects *around* your photos, and every picture is checked to contain no real people.

## AWS services

| Service | What it does here |
|---|---|
| **AWS Amplify Gen 3** | Hosting (Next.js SSR), preview + production environments, Postgres backend with row-level security, email sign-in |
| **Amazon Bedrock** (Nova 2 Lite) | Story scripts (streamed), director's notes on photos (vision), storybook captions, safety check on every AI painting |
| **Amazon Location Service** | Place search, nearby landmarks, walking-order routes (OptimizeWaypoints), static route maps |
| **Amazon S3** | Private photo storage (presigned uploads), cached AI art and route maps |

AI page art (cover, page frames, a sticker per landmark) is made once per city and style through the dgrid.ai gateway, then stored in S3 and reused. Only text prompts leave AWS, never user photos.

## Architecture

```mermaid
flowchart LR
  U[Phone browser] -->|Next.js pages| A[Amplify Gen 3 hosting<br/>Next.js SSR + API routes]
  U -->|sign-in, own rows| DB[(Amplify Postgres<br/>row-level security)]
  U -->|presigned PUT/GET| S3[(S3: photos, art, maps)]
  A -->|service role, filtered by user| DB
  A -->|scripts, notes, captions,<br/>art safety check| BR[Amazon Bedrock<br/>Nova 2 Lite]
  A -->|places, nearby, routes,<br/>static maps| LOC[Amazon Location]
  A -->|page art prompts only| ART[dgrid.ai image gateway]
  A --> S3
  GH[GitHub Actions<br/>keep-warm, twice a day] --> A
```

Every API route checks, in order: signed in → owns the row → within limits → do the work → log usage.

## Does the AI actually work?

Measured, not assumed. The eval files are in [`docs/eval/`](docs/eval/).

| What | Test | Result |
|---|---|---|
| Story scripts | 15 runs: 5 places (Mumbai, Hampi, Jaipur, Kyoto, Paris) × 3 styles | **14/15 written by the AI** with valid scenes on real landmarks. The 15th was too slow and fell back to a ready-made script on real places, so the user still got a script. First scene on screen in 4.4–7.2 s |
| Director's notes | 27 staged photos (good, wrong pose, no landmark, no person, dark) | **25/27 right (93%)** |
| Fallbacks | AI off, slow or failing | Every step falls back: ready-made scripts still use real landmarks in walking order, and storybooks fall back to drawn frames |

## Cost

| Item | Cost |
|---|---|
| Hosting, database, sign-in | Amplify **Basic plan: $0** (an allowance pauses rather than bills) |
| One AI script | ~$0.003 (measured: $0.039 for 14 scripts) |
| One director's note | ~$0.00075 (measured: $0.020 for 27 photos) |
| AI page art | Made once per city + style (stickers once per landmark + style), then reused by everyone; capped at $15 per 30 days |
| Monthly running cost | **Under $5** with typical use. AI pauses itself at **$5 per 30 days** for everyone together; art has its own $15 cap |

## Privacy, safety and guardrails

- **Row-level security on every table.** Users only ever reach their own rows. Share settings can only be changed by the server.
- **No location leaks.** Photos are re-encoded in the browser, which drops EXIF and GPS. The server rejects any photo that still carries EXIF.
- **Private, encrypted S3 bucket.** Each user's photos sit under their own prefix and are reached only through short-lived presigned URLs.
- **Security headers.** A Content-Security-Policy that allows only the app, its backend and S3, plus `frame-ancestors 'none'`, a referrer policy and a permissions policy.
- **Cost guardrails.** Per-user daily limits, a global AI off switch, a shared monthly cap that pauses AI and map calls, cached scripts and maps, and a keep-warm ping sized to stay inside the free database allowance.
- **Kind AI.** Director's notes never comment on looks. Notes that do are retried once, then replaced by a plain note.

## Run it locally

You need Node.js 22.12+, the latest AWS CLI v2 (with `aws amplifygen3`), and Docker or [Finch](https://github.com/runfinch/finch).

```bash
npm ci
aws amplifygen3 local run          # Postgres + auth in a container, applies migrations, starts the dev server
# with Finch instead of Docker:
AWS_AMPLIFY_CONTAINER_RUNTIME=finch aws amplifygen3 local run
```

Open http://localhost:3000. Sign-in emails go to Mailpit at http://localhost:8025.

Create `.env.local` (never commit it). Each feature switches off cleanly if its line is missing:

```
AWS_PROFILE=your-profile           # AWS credentials with Bedrock access (Nova 2 Lite, global inference profile)
BUCKET_NAME=your-bucket            # S3 bucket you own, with CORS allowing PUT/GET from http://localhost:3000
BUCKET_REGION=ap-south-1
LOCATION_API_KEY=...               # Amazon Location API key (Places, Routes, Maps). Without it: no place search or maps
DGRID_API_KEY=...                  # optional: AI page art. Without it: storybooks use drawn frames
```

## Tests

```bash
npm test                 # 20 unit tests: form and upload rules, ready-made scripts, acts, map pins
npm run e2e              # Playwright in a real browser, desktop + phone: public pages, security headers,
                         # and the full sign-up → trip → photo upload flow (local stack)
npm run e2e:cleanup      # removes the throwaway test users and their photos
npm run lint && npx tsc --noEmit && npm run build
```

Deeper checks in [`scripts/`](scripts/): row-level security (`check-login.mjs`), uploads and EXIF (`check-upload.mjs`), cost guardrails (`check-limits.mts`), story and note evals (`eval-story.mts`, `eval-notes.mts`).

## Project layout

```
amplify.jsonc        Amplify Gen 3 app, deploy and auth config
migrations/          SQL migrations: tables, grants, RLS policies
src/app/             pages and API routes
src/server/          server-only code: AI, Location, storage, limits, prompts
src/lib/             shared schemas, types and browser helpers
src/components/      UI: the shot card, the storybook pages and flipbook
e2e/, tests/         Playwright end-to-end tests, unit tests
scripts/             checks, evals, screenshot capture
docs/proof/          logs of the Amplify skill creating and deploying this app
docs/eval/           AI quality measurements
```

## License

[MIT](LICENSE)
