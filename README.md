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
  <b><a href="https://youtu.be/ANVpdOKDY8k">▶ Watch the demo video (1:45)</a></b> ·
  <b><a href="https://builder.aws.com/content/3OBuqkGuTbyccjF0n6G6zkNNG4F/wanderslate-your-trip-is-a-movie-and-ai-writes-the-script">Read the article</a></b>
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
  <a href="#the-solution">The solution</a> ·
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

## The problem

You visit a beautiful place. You stand in front of it, smile, and take a photo. At the next place, you do the same.

You come home with hundreds of photos that all look alike, and you never open them again. A better camera doesn't fix this. **You need a reason to take a different photo.**

## The solution

**Wanderslate turns your trip into a movie, and you play the lead.** You pick a city and a film style, such as mystery or comedy. The app does the rest:

| The problem | How Wanderslate solves it |
|---|---|
| You don't know **what** to shoot | It finds real landmarks and writes one story across them |
| You don't know **how** to pose | A shot card gives you a pose, a camera angle and a line to say |
| You notice a bad photo **when you're already home** | An AI director checks it on the spot, so you can take it again |
| Your photos are **never looked at again** | They become a storybook, plus a short trailer made from your photos |

## Test it in 60 seconds

No sign-up, on a phone or a computer.

1. Open the **[sample storybook](https://wanderslate.amplify.app/demo)** and press **Next →** a few times.
2. Under the book, tap **🎬 Trailer: your trip as a short film**.
3. Press **▶ Play trailer** and watch the same trip as a 30-second film.

<p align="center">
  <a href="https://wanderslate.amplify.app/demo"><img src="docs/screenshots/00-storybook-open.jpg" alt="The sample Kyoto storybook open at two scenes, with painted frames, stickers and captions" width="100%"></a>
  <br><sub>The sample storybook: Kyoto as a mystery. Click it to turn the pages.</sub>
</p>

---

<table>
  <tr>
    <td align="center" width="25%"><h3>3.3 s</h3><sub>to the first shot card<br>(median of 9 new trips)</sub></td>
    <td align="center" width="25%"><h3>38 / 38</h3><sub>director checks right<br>(built from 14 photos)</sub></td>
    <td align="center" width="25%"><h3>$0.04</h3><sub>for a typical trip,<br>once a city is painted</sub></td>
    <td align="center" width="25%"><h3>6</h3><sub>film styles, each with<br>its own look for the app</sub></td>
  </tr>
</table>
<p align="center"><sub>Our own tests, Dec 22, 2026: <a href="#does-the-ai-actually-work">AI results</a> · <a href="docs/costs.md">costs</a>. The sample storybook uses AI-made pictures of a fictional traveller.</sub></p>

Built for the **AWS Amplify your Ideas** competition, category **#personal-expression**.

## Who it's for

- **Solo travellers** who get the same stiff pose every time they ask a stranger for a photo.
- **Couples and groups** who come home with hundreds of photos and no story.
- **Locals** who want a reason to walk their own city again.

## What's new here

- **The story comes before the photos.** Photo books start from pictures you already took. Here the script comes first, so you take different ones.
- **Real places only.** The AI may only write scenes for landmarks that Amazon Location found.
- **Your photos stay real.** AI paints the pages around them and never edits a face or a body.

<table>
  <tr>
    <td><img src="docs/screenshots/04-storyboard.jpg" width="250" alt="Storyboard for a heist in Paris: the story, a film strip of scenes and the next stop"></td>
    <td><img src="docs/screenshots/05-shot-card.jpg" width="250" alt="Shooting screen for scene one, with a picture of the landmark and the shot card"></td>
    <td><img src="docs/screenshots/08-trailer.jpg" width="250" alt="The trailer made from the sample storybook, playing in the browser"></td>
  </tr>
  <tr>
    <td align="center">Get the script</td>
    <td align="center">Shoot each scene</td>
    <td align="center">Watch the trailer</td>
  </tr>
</table>

## Try it in two minutes

Now make your own trip. Still no sign-up.

1. [Start a trip](https://wanderslate.amplify.app/trips/new): tap **Rome**, press **Next →** until you can pick a film, then **Create trip**.
2. Check the walk, press **Write my script →** and watch the scenes arrive.
3. Open a scene and press **Upload from gallery**. The director tells you whether to keep the photo or shoot again.

## For judges: where to find the proof

| Criterion | Look here |
|---|---|
| **Technical innovation and originality** | [What's new](#whats-new-here), [five AWS services in one flow](#aws-services) |
| **Craft and execution** | [AI results](#does-the-ai-actually-work), [tests](#tests), [guardrails](#privacy-safety-and-guardrails) |
| **Usefulness and impact** | [The problem](#the-problem), [how we solve it](#the-solution), [who it's for](#who-its-for), [cost](#cost) |
| **Creativity and storytelling** | [Demo video](https://youtu.be/ANVpdOKDY8k), [article](https://builder.aws.com/content/3OBuqkGuTbyccjF0n6G6zkNNG4F/wanderslate-your-trip-is-a-movie-and-ai-writes-the-script), [sample storybook and trailer](https://wanderslate.amplify.app/demo) |
| **Built with the Amplify skill** | [Command logs, from the first day to the latest deploy](docs/proof/) |

## AWS services

| Service | What it does here | Without it | Code |
|---|---|---|---|
| **AWS Amplify Gen 3** | Hosting, Postgres database, guest and account sign-in, preview and production | No app | [`amplify.jsonc`](amplify.jsonc), [`migrations/`](migrations/) |
| **Amazon Bedrock** (Nova 2 Lite) | Writes the script, checks each photo, writes captions, safety-checks the paintings | Only ready-made scripts, and no photo checks | [`story.ts`](src/server/story.ts), [`director.ts`](src/server/director.ts) |
| **Amazon Location** | Finds real landmarks, walking order, street paths, opening hours and maps | No real landmarks or route | [`location.ts`](src/server/location.ts) |
| **Amazon S3** | Keeps photos private, and stores paintings, maps and narration | Nowhere to keep photos, so no storybook | [`storage.ts`](src/server/storage.ts) |
| **Amazon Polly** | Narrates the trailer, with a voice for each film style | Music and subtitles only | [`voice.ts`](src/server/voice.ts) |

The paintings come from outside AWS: OpenAI GPT Image 2.5 Flare, through [dgrid.ai](https://dgrid.ai). Your photos are never sent there. [How the paintings work](docs/DETAILS.md#how-each-storybook-gets-its-own-paintings).

## How it works

1. **Plan.** Pick a place and a film. Amazon Location finds landmarks and puts them in walking order.
2. **Script.** Bedrock writes one scene per stop, and they appear one by one.
3. **Shoot.** Each shot card gives you a pose, an angle, a prop and a line. The director checks the photo, but you always have the final say.
4. **Storybook.** Your photos become an illustrated book. Share it with a link or download it as a PDF.
5. **Trailer.** Your photos also become a 15, 30 or 60 second video with music and a narrator. It uses photos, not filmed clips.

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

## Does the AI actually work?

| What | Test | Result |
|---|---|---|
| Scripts | 15 runs, 5 places × 3 styles (Dec 13) | **14 of 15** written by the AI. The other was too slow and used a ready-made script |
| Speed | 9 new trips in 9 cities (Dec 22) | First shot card in **3.3 s** (median), slowest 6.3 s |
| Photo checks | 38 cases: right, wrong place, nobody there, too dark, blurred (Dec 22) | **38 of 38** right. An earlier set of 27 scored 25 |

Raw results: [`docs/eval/`](docs/eval/).

## Honest limits

- The 38 photo checks came from **only 14 original photos**. They show the checks work, not that they're right on every photo.
- Landmark quality depends on the map data, so some cities get better stops than others.
- Our AWS account allows **20 AI requests a minute** for everyone together. When it's busy, you may get a ready-made script or a plain note.

## Cost

| Item | Cost |
|---|---|
| Hosting, database, sign-in | **$0** on the Amplify Basic plan |
| A typical trip | about **$0.04** |
| First trip in a new city and style | up to **$0.40**. The paintings are made once, then reused |
| Monthly caps, for everyone together | **$5** for AI and **$15** for paintings |

AWS costs are checked against the real bill. Paintings are billed by the outside image service: [`docs/costs.md`](docs/costs.md).

## Privacy, safety and guardrails

- **Private by default.** Database rules let travellers reach only their own trips. Photos open through short-lived links.
- **No location leaks.** GPS data is removed from photos before upload, and the server rejects any that still carry it.
- **Your data is yours.** Download everything or delete everything.
- **Kind AI.** Director's notes never comment on looks.

[All guardrails](docs/DETAILS.md#privacy-safety-and-guardrails).

## Run it locally

You need Node.js 22.12+, the latest AWS CLI v2 (with `aws amplifygen3`), and Docker or [Finch](https://github.com/runfinch/finch).

```bash
npm ci
mkdir -p .secrets && echo "GOOGLE_CLIENT_SECRET=anything" > .secrets/client_secrets.env
aws amplifygen3 local run          # database + sign-in in a container, then the app on http://localhost:3000
```

With Finch, put `AWS_AMPLIFY_CONTAINER_RUNTIME=finch` in front of the last command. The placeholder secret only switches off the Google button. The AI, maps, photos and narration need your own keys: [settings and keys](docs/DETAILS.md#settings-and-keys-envlocal).

## Tests

```bash
npm test                           # 104 unit tests
npm run e2e                        # 18 browser test files, desktop + phone
```

[More about the tests](docs/DETAILS.md#more-about-the-tests-and-checks).

## Roadmap

Plans, not finished features: **add your own pages** to the storybook, **choose between covers**, **trips with friends**, and **printed books**. [Full roadmap](docs/DETAILS.md#roadmap).

## License

[MIT](LICENSE)
