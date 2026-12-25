# Wanderslate: more details

The short version is in the [README](../README.md).

## Every step, in full

1. **Plan.** Choose a place, who's going and one of six styles: adventure, heist, romance, mystery, comedy or sci-fi. Amazon Location finds real landmarks and puts them in walking order. You can swap, add, pin or reorder stops on the map, split the walk over up to 3 days, and see walking times, opening hours, weather and sunset.
2. **Script.** Amazon Bedrock (Nova 2 Lite) writes one scene per stop, and the scenes appear one by one while you watch. Don't like a scene? Rewrite just that one.
3. **Shoot.** Each shot card tells you where to stand, how to pose and what to say, with a drawing of the framing. The **director** (Nova vision) then looks at your photo: *"We can't see you in this one. Step into the frame and take it again."* It's advice only: you can always keep a take. Trips can be saved for offline, and photos taken with no signal upload later.
4. **Storybook.** Your photos become an illustrated book with a cover, route map, captions and end credits. Edit it, pick one of six page designs, then share it with a link (optional password and end date) or download it as a PDF, page pictures or a poster.
5. **Trailer.** The same trip becomes a 15, 30 or 60 second video with music, subtitles and a narrator, made in your browser and ready to download. It is made from your photos, not from filmed clips.

You can start without signing up. Signing in with Google or an emailed 6-digit code moves your trips to an account you can open on any device.

**Photos stay real.** Wanderslate never edits faces, bodies or clothes. AI art only paints the frames, places and objects *around* your photos, and every picture is checked to contain no real people.

The sample storybook uses AI-made pictures of a fictional traveller. Your own storybook only uses your real photos.

Every route that opens or changes a trip checks, in order: signed in → owns the row → within limits → do the work → log usage.

Landmark reference photos come from Wikimedia Commons with credit. The weather hint comes from Open-Meteo, using a position rounded to about 10 km.

## The app becomes your film

Each style has its own colours, lettering and backdrop, and they follow you from the first tap to the last page of the book.

<table>
  <tr>
    <td><img src="screenshots/film-adventure.jpg" width="270" alt="The home page in the adventure look: old map paper and a compass"></td>
    <td><img src="screenshots/film-heist.jpg" width="270" alt="The home page in the heist look: a blueprint"></td>
    <td><img src="screenshots/film-romance.jpg" width="270" alt="The home page in the romance look: falling petals"></td>
  </tr>
  <tr>
    <td align="center">Adventure</td>
    <td align="center">Heist</td>
    <td align="center">Romance</td>
  </tr>
  <tr>
    <td><img src="screenshots/film-mystery.jpg" width="270" alt="The home page in the mystery look: fog and lamplight"></td>
    <td><img src="screenshots/film-comedy.jpg" width="270" alt="The home page in the comedy look: bright dots"></td>
    <td><img src="screenshots/film-scifi.jpg" width="270" alt="The home page in the sci-fi look: stars and a neon grid"></td>
  </tr>
  <tr>
    <td align="center">Mystery</td>
    <td align="center">Comedy</td>
    <td align="center">Sci-fi</td>
  </tr>
</table>

## How each storybook gets its own paintings

The paintings are made by **OpenAI GPT Image 2.5 Flare** (`openai/gpt-image-2.5-flare`), called through the **[dgrid.ai](https://dgrid.ai) gateway**.

| Painting | When a new one is made |
|---|---|
| **Cover** | The first time anyone picks that city in that film style. Kyoto as a mystery and Kyoto as a romance get different covers |
| **Inside page** | Together with the cover, which it copies, so the whole book matches |
| **Landmark sticker** | The first time a landmark appears in that style. Swap a stop while planning and the new stop gets its own |

1. **Ask.** The server sends a text prompt with the city, landmark and style. For the inside page it also sends the painted cover, to copy its look. User photos are never sent.
2. **Check.** Amazon Nova looks at every painting for text, logos, real people and a clear middle for the title. A painting that fails is never shown.
3. **Keep.** Good paintings are stored in S3. The next trip with the same city and style reuses them, so it opens faster and costs nothing extra.

If a painting can't be made, the book uses a drawn frame instead. Code: [`src/server/art.ts`](../src/server/art.ts) and [`src/server/prompts/art.ts`](../src/server/prompts/art.ts).

## Privacy, safety and guardrails

- **Row-level security on every table.** Users only ever reach their own rows. Share settings can only be changed by the server.
- **No location leaks.** Photos are re-encoded in the browser, which drops EXIF and GPS. The server rejects any photo that still carries EXIF.
- **Private, encrypted S3 bucket.** Photos are reached only through short-lived presigned URLs, after an ownership check.
- **Your data is yours.** Download everything as a zip, or delete everything: the photo files go first, then the account.
- **Security headers.** A Content-Security-Policy that allows only the app, its backend and S3, plus `frame-ancestors 'none'`, a referrer policy and a permissions policy.
- **Cost guardrails.** Per-user daily limits, a global AI off switch, a shared monthly cap that pauses AI and map calls, cached scripts and maps, and a keep-warm ping sized to stay inside the free database allowance.
- **Kind AI.** Director's notes never comment on looks. Notes that do are retried once, then replaced by a plain note.

## Settings and keys (.env.local)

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

Sign-in emails in local runs go to Mailpit at http://localhost:8025.

## More about the tests and checks

Before a deploy: `npx tsc --noEmit && npm run lint && npm run build`. To remove throwaway test users and their photos: `npm run e2e:cleanup`.

The browser tests need the local app running, and Brave or Chrome installed (set `BROWSER_PATH` if it isn't found). To check only the public pages of the live site: `E2E_BASE_URL=https://wanderslate.amplify.app npm run e2e -- public`.

Deeper checks in [`scripts/`](../scripts/): row-level security (`check-login.mjs`), uploads and EXIF (`check-upload.mjs`), cost guardrails (`check-limits.mts`), story and note evals (`eval-story.mts`, `eval-notes.mts`).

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
