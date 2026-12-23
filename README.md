<p align="center">
  <a href="https://wanderslate.amplify.app"><img src="src/app/icon.png" alt="Wanderslate logo: a globe with a small plane flying round it" width="110" height="110"></a>
</p>

<h1 align="center">Wanderslate</h1>

<h3 align="center">Your trip is a movie. We write the script.<br>Real landmarks become scenes, a director checks every shot,<br>and your own photos become a storybook and a short trailer.</h3>

<p align="center">
  <a href="https://wanderslate.amplify.app"><img alt="Open the live app" src="https://img.shields.io/badge/%E2%96%B6_Open_the_app-live-F5B700?style=for-the-badge&labelColor=1D2B3A"></a>
  <a href="https://wanderslate.amplify.app/demo"><img alt="Flip through the sample storybook" src="https://img.shields.io/badge/%F0%9F%93%96_Sample_book-demo-F5B700?style=for-the-badge&labelColor=1D2B3A"></a>
  <a href="https://wanderslate.amplify.app/trips/new"><img alt="Start your own trip" src="https://img.shields.io/badge/%F0%9F%8E%AC_Start_a_trip-free-EEF2F2?style=for-the-badge&labelColor=1D2B3A"></a>
  <a href="#for-judges-where-to-find-the-proof"><img alt="See the proof" src="https://img.shields.io/badge/%E2%9C%93_Proof-for_judges-2F7D5B?style=for-the-badge&labelColor=1D2B3A"></a>
</p>

<p align="center">
  <a href="#aws-services"><img alt="AWS Amplify Gen 3" src="https://img.shields.io/badge/AWS_Amplify-Gen_3-FF9900?style=flat-square&labelColor=1D2B3A"></a>
  <a href="#does-the-ai-actually-work"><img alt="Amazon Bedrock: Nova 2 Lite" src="https://img.shields.io/badge/Amazon_Bedrock-Nova_2_Lite-FF9900?style=flat-square&labelColor=1D2B3A"></a>
  <a href="docs/proof/"><img alt="Built with the AWS Agent Toolkit Amplify skill" src="https://img.shields.io/badge/Agent_Toolkit-Amplify_skill_proof-FF9900?style=flat-square&labelColor=1D2B3A"></a>
  <a href="#architecture"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-EEF2F2?style=flat-square&labelColor=1D2B3A"></a>
  <a href="#tests"><img alt="104 unit tests" src="https://img.shields.io/badge/Unit_tests-104_passing-EEF2F2?style=flat-square&labelColor=1D2B3A"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-EEF2F2?style=flat-square&labelColor=1D2B3A"></a>
</p>

<p align="center">
  <a href="#the-problem">The problem</a> ·
  <a href="#who-its-for">Who it's for</a> ·
  <a href="#whats-new-here">What's new</a> ·
  <a href="#try-it-in-two-minutes">Try it</a> ·
  <a href="#for-judges-where-to-find-the-proof">For judges</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#does-the-ai-actually-work">AI results</a> ·
  <a href="#cost">Cost</a> ·
  <a href="#privacy-safety-and-guardrails">Privacy</a> ·
  <a href="#run-it-locally">Run it</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <a href="https://wanderslate.amplify.app/demo"><img src="docs/screenshots/00-storybook-open.jpg" alt="The sample Kyoto storybook open at two scenes, with painted frames, stickers and captions" width="100%"></a>
  <br><sub>The sample storybook: Kyoto as a mystery. Click it to turn the pages.</sub>
</p>

---

**Wanderslate** is an AI film director for real trips. Pick a place and a story style. It writes a short film across **real landmarks in walking order** and hands you a **shot card** for every stop: pose, angle, prop and a line of dialogue. It checks each photo like a film director, then turns your **real, unedited photos** into an illustrated storybook you can share or print, and a short trailer.

<table>
  <tr>
    <td align="center" width="25%"><h3>3.3 s</h3><sub>to the first shot card<br>(median of 9 new trips)</sub></td>
    <td align="center" width="25%"><h3>38 / 38</h3><sub>director checks right<br>(built from 14 photos)</sub></td>
    <td align="center" width="25%"><h3>$0.04</h3><sub>for a typical trip,<br>once a city is painted</sub></td>
    <td align="center" width="25%"><h3>6</h3><sub>film styles, each with<br>its own look for the app</sub></td>
  </tr>
</table>
<p align="center"><sub>Measured Dec 22, 2026. How we tested: <a href="#does-the-ai-actually-work">AI results</a> and <a href="docs/costs.md">costs</a>.</sub></p>

Built for the **AWS Amplify your Ideas** competition, category **#personal-expression**.

## The problem

Trip photos all look the same: a person, a landmark, a smile, hundreds of times. They end up as a camera roll nobody scrolls back through. People don't lack a camera. They lack a **reason to take a different photo**, and something to turn the photos into a story afterwards.

Wanderslate gives a walk a plot. A heist in Mumbai, a mystery in Kyoto, a romance in Paris: each stop becomes a scene with a direction to follow, and at the end the photos are already a book.

## Who it's for

- **The solo traveller** who asks a stranger for a photo and gets the same stiff pose every time. The shot card says where to stand and what to do.
- **The couple or group** who come home with hundreds of photos and no story. Everyone gets a role, and the book is ready when the walk ends.
- **The local** who thinks they know their own city. A heist or a mystery is a reason to walk it again.

## What's new here

1. **The story comes before the photos.** Most photo books start from pictures you already took. Here the script comes first, so you take different pictures.
2. **The AI can't invent places.** Amazon Location finds the landmarks and the walking order. The AI may only write scenes for that list.
3. **The director looks while you can still retake.** You get a note on each photo at the spot, not a week later at home.
4. **AI paints around your photos, never on them.** Frames and stickers are generated. The people in your photos are left alone.

## Try it in two minutes

1. Open the [sample storybook](https://wanderslate.amplify.app/demo). Turn the pages, change the page design, then play the trailer.
2. On the [home page](https://wanderslate.amplify.app), tap a film poster. The whole app changes to match.
3. [Start a trip](https://wanderslate.amplify.app/trips/new): tap **Rome**, pick a film and watch the script arrive scene by scene.
4. Open a scene and upload any photo. The director tells you whether to keep it or shoot again.

## For judges: where to find the proof

| Criterion | Look here |
|---|---|
| **Technical innovation and originality** | [What's new here](#whats-new-here), [five AWS services in one flow](#aws-services), [architecture](#architecture) |
| **Craft and execution** | [Measured AI results](#does-the-ai-actually-work), [104 unit tests and 18 browser test files](#tests), [privacy and guardrails](#privacy-safety-and-guardrails), [run it yourself](#run-it-locally) |
| **Usefulness and impact** | [The problem](#the-problem), [who it's for](#who-its-for), [what a trip costs](#cost) |
| **Creativity and storytelling** | [The sample storybook](https://wanderslate.amplify.app/demo) and its trailer, [the app becomes your film](#the-app-becomes-your-film) |
| **Built with the Amplify skill** | [Command logs from the first day to the latest deploy](docs/proof/) |

## How it works

<table>
  <tr>
    <td><img src="docs/screenshots/01-landing.jpg" width="200" alt="Home page: Your trip is a movie. We write the script."></td>
    <td><img src="docs/screenshots/02-story-styles.jpg" width="200" alt="Choosing a story style from illustrated posters"></td>
    <td><img src="docs/screenshots/03-walk-planner.jpg" width="200" alt="Reviewing the walk: distance, time, stop order, sunset and weather"></td>
    <td><img src="docs/screenshots/04-storyboard.jpg" width="200" alt="Storyboard for a heist in Paris: the story, a film strip of scenes and the next stop"></td>
  </tr>
  <tr>
    <td align="center">1. One idea</td>
    <td align="center">2. Pick a film</td>
    <td align="center">3. Check the walk</td>
    <td align="center">4. Get the script</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-shot-card.jpg" width="200" alt="Shooting screen for scene one, with a picture of the landmark and the shot card"></td>
    <td><img src="docs/screenshots/06-storybook-cover.jpg" width="200" alt="Cover of the sample Kyoto storybook, The lantern key"></td>
    <td><img src="docs/screenshots/07-storybook-scene.jpg" width="200" alt="A scene page in the sample Kyoto storybook"></td>
    <td><img src="docs/screenshots/08-trailer.jpg" width="200" alt="The trailer made from the sample storybook, playing in the browser"></td>
  </tr>
  <tr>
    <td align="center">5. Shoot each scene</td>
    <td align="center">6. Open your storybook</td>
    <td align="center">7. Turn the pages</td>
    <td align="center">8. Watch the trailer</td>
  </tr>
</table>

1. **Plan.** Choose a place, who's going and one of six styles: adventure, heist, romance, mystery, comedy or sci-fi. Amazon Location finds real landmarks and puts them in walking order. You can swap, add, pin or reorder stops on the map, split the walk over up to 3 days, and see walking times, opening hours, weather and sunset.
2. **Script.** Amazon Bedrock (Nova 2 Lite) writes one scene per stop, and the scenes appear one by one while you watch. Don't like a scene? Rewrite just that one.
3. **Shoot.** Each shot card tells you where to stand, how to pose and what to say, with a drawing of the framing. The **director** (Nova vision) then looks at your photo: *"We can't see you in this one. Step into the frame and take it again."* It's advice only: you can always keep a take. Trips can be saved for offline, and photos taken with no signal upload later.
4. **Storybook.** Your photos become an illustrated book with a cover, route map, captions and end credits. Edit it, pick one of six page designs, then share it with a link (optional password and end date) or download it as a PDF, page pictures or a poster.
5. **Trailer.** The same trip becomes a 15, 30 or 60 second video with music, subtitles and a narrator, made in your browser and ready to download. It is made from your photos, not from filmed clips.

You can start without signing up. Signing in with Google or an emailed 6-digit code moves your trips to an account you can open on any device.

**Photos stay real.** Wanderslate never edits faces, bodies or clothes. AI art only paints the frames, places and objects *around* your photos, and every picture is checked to contain no real people.

The sample storybook uses AI-made pictures of a fictional traveller. Your own storybook only uses your real photos.

### The app becomes your film

Each style has its own colours, lettering and backdrop, and they follow you from the first tap to the last page of the book.

<table>
  <tr>
    <td><img src="docs/screenshots/film-adventure.jpg" width="270" alt="The home page in the adventure look: old map paper and a compass"></td>
    <td><img src="docs/screenshots/film-heist.jpg" width="270" alt="The home page in the heist look: a blueprint"></td>
    <td><img src="docs/screenshots/film-romance.jpg" width="270" alt="The home page in the romance look: falling petals"></td>
  </tr>
  <tr>
    <td align="center">Adventure</td>
    <td align="center">Heist</td>
    <td align="center">Romance</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/film-mystery.jpg" width="270" alt="The home page in the mystery look: fog and lamplight"></td>
    <td><img src="docs/screenshots/film-comedy.jpg" width="270" alt="The home page in the comedy look: bright dots"></td>
    <td><img src="docs/screenshots/film-scifi.jpg" width="270" alt="The home page in the sci-fi look: stars and a neon grid"></td>
  </tr>
  <tr>
    <td align="center">Mystery</td>
    <td align="center">Comedy</td>
    <td align="center">Sci-fi</td>
  </tr>
</table>

## AWS services

| Service | What it does here |
|---|---|
| **AWS Amplify Gen 3** | Hosting (Next.js SSR), preview + production environments, Postgres with row-level security and SQL migrations, guest sessions, Google and email-code sign-in, secrets, S3 and Bedrock integrations |
| **Amazon Bedrock** (Nova 2 Lite) | Story scripts (streamed), director's notes on photos (vision), storybook captions, safety check on every AI painting |
| **Amazon Location Service** | Place search, nearby landmarks, opening hours, walking order (OptimizeWaypoints), street paths (CalculateRoutes), static route maps |
| **Amazon S3** | Private photo storage (presigned uploads locked to the exact file size), cached AI art, narration and route maps |
| **Amazon Polly** | Trailer narration, with a different voice for each story style |

Landmark reference photos come from Wikimedia Commons with credit, and the weather hint from Open-Meteo, using a position rounded to about 10 km.

### How each storybook gets its own paintings

The paintings are made by **OpenAI GPT Image 2.5 Flare** (`openai/gpt-image-2.5-flare`), called through the **[dgrid.ai](https://dgrid.ai) gateway**.

| Painting | When a new one is made |
|---|---|
| **Cover** | The first time anyone picks that city in that film style. Kyoto as a mystery and Kyoto as a romance get different covers |
| **Inside page** | Together with the cover, which it copies, so the whole book matches |
| **Landmark sticker** | The first time a landmark appears in that style. Swap a stop while planning and the new stop gets its own |

1. **Ask.** The server sends a text prompt with the city, landmark and style. For the inside page it also sends the painted cover, to copy its look. User photos are never sent.
2. **Check.** Amazon Nova looks at every painting for text, logos, real people and a clear middle for the title. A painting that fails is never shown.
3. **Keep.** Good paintings are stored in S3. The next trip with the same city and style reuses them, so it opens faster and costs nothing extra.

If a painting can't be made, the book uses a drawn frame instead. Code: [`src/server/art.ts`](src/server/art.ts) and [`src/server/prompts/art.ts`](src/server/prompts/art.ts).

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone browser"]
    UI[Next.js pages]
    OFF[(Offline trips<br/>and waiting photos)]
    MK[PDF, pictures and<br/>trailer made on the device]
  end
  subgraph Amplify["AWS Amplify Gen 3"]
    A[Hosting: Next.js SSR<br/>+ API routes]
    AU[Auth: guests, Google<br/>and email codes]
    DB[(Postgres<br/>row-level security)]
  end
  UI --> A
  UI -->|sign in| AU
  UI -->|own rows only| DB
  UI -->|presigned upload and view| S3[(Amazon S3<br/>photos, art, maps, voice)]
  A -->|checked and filtered by user| DB
  A -->|scripts, director's notes,<br/>captions, art safety check| BR[Amazon Bedrock<br/>Nova 2 Lite]
  A -->|places, hours,<br/>routes, maps| LOC[Amazon Location]
  A -->|narration| PO[Amazon Polly]
  A -->|text prompts and our own<br/>painted cover, never photos| ART[dgrid.ai<br/>page art]
  A --> S3
  GH[GitHub Actions<br/>keep-warm, twice a day] --> A
```

Every API route checks, in order: signed in → owns the row → within limits → do the work → log usage.

## Does the AI actually work?

Measured, not assumed. The eval files are in [`docs/eval/`](docs/eval/).

| What | Test | Result |
|---|---|---|
| Story scripts | 15 runs: 5 places × 3 styles (Dec 13) | **14/15 written by the AI** with valid scenes on real landmarks. The 15th was too slow and fell back to a ready-made script on real places |
| Waiting time | 9 new trips in 9 cities, full app, real AI (Dec 22) | First shot card in **3.3 s** (median; 2.8–6.3), full 6-scene script in **6.1 s** (5.1–8.6) |
| Director's notes | 38 cases (Dec 22): right photo, wrong landmark, no traveller, too dark, blurred | **38/38 right.** Built from only 14 original photos, so it shows the checks work, not how they do on every photo. An earlier set of 27 scored 25 |
| Fallbacks | AI off, slow or failing | Every step falls back: ready-made scripts still use real landmarks in walking order, and storybooks fall back to drawn frames |

## Cost

Checked against the real AWS bill. The details are in [`docs/costs.md`](docs/costs.md).

| Item | Cost |
|---|---|
| Hosting, database, sign-in | Amplify **Basic plan: $0** (an allowance pauses rather than bills) |
| A typical trip (scouting, script, 6 director's notes, captions, narration) | about **$0.04** |
| First trip in a new city and style | up to **$0.40**, because the illustrations are painted once and then reused by everyone |
| Safety caps | AI pauses at **$5** and new illustrations at **$15** per 30 days, for everyone together. Ready-made scripts and drawn frames take over |

## Privacy, safety and guardrails

- **Row-level security on every table.** Users only ever reach their own rows. Share settings can only be changed by the server.
- **No location leaks.** Photos are re-encoded in the browser, which drops EXIF and GPS. The server rejects any photo that still carries EXIF.
- **Private, encrypted S3 bucket.** Photos are reached only through short-lived presigned URLs, after an ownership check.
- **Your data is yours.** Download everything as a zip, or delete everything: the photo files go first, then the account.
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

<details>
<summary><b>Settings and keys (.env.local)</b></summary>

Create `.env.local` (never commit it). Each feature switches off cleanly if its line is missing:

```
AWS_PROFILE=your-profile           # AWS credentials with Bedrock access (Nova 2 Lite, global inference profile)
BUCKET_NAME=your-bucket            # S3 bucket you own, with CORS allowing PUT/GET from http://localhost:3000
BUCKET_REGION=ap-south-1
LOCATION_API_KEY=...               # Amazon Location API key (Places, Routes, Maps). Without it: no place search or maps
DGRID_API_KEY=...                  # optional: AI page art. Without it: storybooks use drawn frames
POLLY_ACCESS_KEY_ID=...            # optional, with POLLY_SECRET_ACCESS_KEY: trailer narration. Without it: music only
```

`aws amplifygen3 local run` also needs `GOOGLE_CLIENT_SECRET=anything` in `.secrets/client_secrets.env`. With a placeholder everything works except the Google button.

</details>

## Tests

```bash
npm test                 # 104 unit tests: planner, scripts, notes, storybook, trailer, exports, films, accounts
npx tsc --noEmit && npm run lint && npm run build
npm run e2e              # Playwright in a real browser, desktop + phone (18 spec files): public pages, trips,
                         # photo upload, offline, bad signal, storybook editing, trailer, accounts
npm run e2e:cleanup      # removes the throwaway test users and their photos
```

<details>
<summary><b>More about the tests and checks</b></summary>

The browser tests need the local app running, and Brave or Chrome installed (set `BROWSER_PATH` if it isn't found). To check only the public pages of the live site: `E2E_BASE_URL=https://wanderslate.amplify.app npm run e2e -- public`.

Deeper checks in [`scripts/`](scripts/): row-level security (`check-login.mjs`), uploads and EXIF (`check-upload.mjs`), cost guardrails (`check-limits.mts`), story and note evals (`eval-story.mts`, `eval-notes.mts`).

</details>

## Roadmap

These are plans, not finished features. The order may change once more travellers have used the app.

**Works today:** 4 to 8 scenes per trip, one main photo and up to 4 extra shots per scene (shown as a small strip), six page designs, and editing of titles, captions, memories and the cover.

### 1. A bigger storybook

A good day gives you more photos than one per stop. This comes first.

- [ ] **Add your own pages.** Put a new page anywhere in the book and fill it with new photos, from the camera or gallery.
- [ ] **Photo page layouts.** One big photo, two side by side, or a collage of up to six.
- [ ] **Give extra shots their own page** instead of the small strip.
- [ ] **Pages for the moments between stops:** a meal, a train ride, a ticket, a handwritten note.
- [ ] **Move pages** by dragging them into a new order.
- [ ] **Matching art.** New pages use the book's own painted frame, so they cost nothing extra. A new place gets its own sticker.
- [ ] **New pages everywhere:** in the PDF, the shared link and the trailer.

### 2. More say over the art

- [ ] **Paint it again.** Ask for another cover if you don't love the first, with a small limit per trip to control cost.
- [ ] **Choose from two or three covers** before the book is made.
- [ ] **More film styles,** such as western, fairy tale and documentary.

### 3. Trips with friends

- [ ] **Invite by link or QR code,** with one storyboard for everyone.
- [ ] **A role for each person,** and photos added from their own phones.
- [ ] **Vote for the best take** of each scene.
- [ ] **Consent first.** Each person decides if their photos can be in a shared book or trailer.

### 4. Off the screen

- [ ] **Printed books,** delivered to your door.
- [ ] **More languages** for scripts, captions and the narrator.
- [ ] **A yearbook** that joins several trips into one volume.

**What won't change:** your photos are never AI-edited, your trips stay private until you share them, and trying the app needs no sign-up.

## Project layout

<details>
<summary><b>Show the folders</b></summary>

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

</details>

## License

[MIT](LICENSE)
