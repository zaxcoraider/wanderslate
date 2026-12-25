# What Wanderslate costs to run

Checked on 2026-12-22 against the real AWS bill (Cost Explorer, usage before credits). Run `npm run usage` for a fresh report.

## App count vs the real bill (December, to Dec 22)

| Service | AWS billed | App counted (live + preview) | Notes |
|---|---|---|---|
| Amazon Location | $0.27 | $0.26 | Matches. Almost all is routing (173 calls, $0.0015 each); place searches were inside the free allowance. |
| Amazon Bedrock (Nova 2 Lite) | $0.43 | about $0.08 | The bill also covers local tests and evaluation scripts (story and note evaluations), which the app doesn't count. The app's price per token was about 15% low; fixed to the billed rate ($0.00035 per 1K input, $0.00295 per 1K output). |
| Amazon Polly | $0 | $0.008 | Within the free allowance. |
| Amazon S3 | $0 | not counted | Photos and pictures are tiny at this size. |
| Illustrations | billed by the image service, not AWS | $2.96 | Counted per picture ($0.045) plus its Nova safety check. |

Other AWS charges on the account (EC2) aren't Wanderslate. Credits cover everything so far.

## Cost per trip (6 scenes)

| Step | Cost |
|---|---|
| Place search and scouting the walk | about $0.015 |
| AI script | about $0.009 |
| Director's notes (6 photos) | about $0.006 |
| Storybook captions | about $0.001 |
| Trailer narration | about $0.004 (free allowance for now) |
| **Total without new illustrations** | **about $0.04** |
| Illustrations, first trip in a city and style (cover, inside page, 6 stickers) | up to $0.36 |
| **Total, brand-new city and style** | **about $0.40** |

Illustrations are made once per city, style and landmark and then reused for every traveller (see below), so the usual trip costs about $0.04.

## Safety nets already in place

- Monthly caps: AI $5, illustrations $15. Past a cap, the AI pauses and ready-made scripts take over.
- Daily limits per traveller for every paid call, reserved in one locked step so parallel requests can't slip past.
- New guests: 30 per connection per day and a daily total for the whole site. Share passwords: 10 tries per visitor per link per day.
- If the AI service fails 3 times in 3 minutes, the app uses ready-made fallbacks straight away instead of waiting.
- Cached so they're paid for once: scripts, captions, opening hours (weekly), countries, street paths (30 days), route maps, narration clips and illustrations.
- No paid firewall (Amplify firewall / WAF): it isn't free tier. The app-level limits above cover the hackathon traffic.

## Reusing illustrations safely

Each picture is keyed only by prompt version, style, city and landmark name, and the prompt holds nothing else: no traveller names, photos, notes or story text. A picture is reused only by trips with the same city, style and landmark. The place name can be typed by hand when maps are off, but then only someone typing the same name gets that picture. Every picture passes a Nova check (no text, no real people, no logos) before anyone sees it. A failed one is never shown and is tried at most a few times.

## Speed limit to know about

The AWS account may send 20 requests a minute to Nova 2 Lite, for all travellers together (Service Quotas, checked 2026-12-22). One script is about 2 requests and each director's note is 1. Past the limit the app retries, then uses its ready-made fallbacks, so nothing breaks, but the notes are less helpful. Ask for a higher quota before sharing the app widely.
