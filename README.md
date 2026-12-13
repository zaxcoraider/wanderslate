# Wanderslate

**Your trip is a movie. We write the script.**

Pick a place and a story style (heist, romance, mystery). Wanderslate writes a short story across real landmarks, gives you a **shot card** for every spot (pose, angle, prop, a line of dialogue), checks each photo like a film director, and turns your real photos into a storybook diary you can share.

Photos stay real. Wanderslate never edits faces, bodies or clothes. Only the pages around the photos are designed.

Built for the **AWS Amplify your Ideas** competition (#personal-expression) with the **AWS Agent Toolkit Amplify skill** on **AWS Amplify Gen 3**.

**Live app:** https://wanderslate.amplify.app

> Status: early build (Phase 1 of 7). Sign-in, diaries, shot cards, ready-made scripts and photo upload work. AI scripts, director's notes and the storybook are next.

## Stack

- **Next.js 16** (App Router, TypeScript, Tailwind 4) hosted on **AWS Amplify Gen 3** (ap-south-1)
- **Amplify Gen 3 backend**: Postgres with row-level security, email/password sign-in, Data API
- **Amazon S3** (Amplify `s3` integration) for photos, uploaded with short-lived presigned URLs
- Coming next: **Amazon Bedrock** (Nova) for scripts and director's notes, **Amazon Location Service** for real landmarks and walking routes

## Privacy and safety

- Every table has row-level security: users only ever see their own rows. Sharing fields can only be set by the server.
- Photos are resized and re-encoded in the browser, which removes EXIF/GPS data. The server rejects any photo that still carries EXIF.
- Photos live in a private, encrypted bucket under each user's own prefix.
- AI calls have per-user daily limits and a global off switch.

## Run it locally

You need Node.js 22.12+, the latest AWS CLI v2 (`aws amplifygen3`), and Docker or [Finch](https://github.com/runfinch/finch).

```bash
npm ci
aws amplifygen3 local run          # starts Postgres + auth in a container, applies migrations, starts the dev server
# with Finch instead of Docker:
AWS_AMPLIFY_CONTAINER_RUNTIME=finch aws amplifygen3 local run
```

Open http://localhost:3000. Auth emails go to Mailpit at http://localhost:8025.

Photo upload needs an S3 bucket you own. Put this in `.env.local` (never commit it):

```
BUCKET_NAME=your-bucket
BUCKET_REGION=your-region
AWS_PROFILE=your-profile
```

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
# against the local stack (creates throwaway users; delete them afterwards):
AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
  CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" node scripts/check-login.mjs
```

## Project layout

```
amplify.jsonc        Amplify Gen 3 app, deploy and auth config
migrations/          SQL migrations: tables, grants, RLS policies
src/app/             pages and API routes
src/server/          server-only code (auth, DB, storage, limits)
src/lib/             shared schemas, types and browser helpers
src/components/      UI components (the shot card lives here)
scripts/             end-to-end checks
docs/proof/          logs proving the Amplify skill was used to build and deploy
```

## License

[MIT](LICENSE)
