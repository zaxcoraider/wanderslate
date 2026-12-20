import type { StoryStyle } from "@/lib/schemas";

// Hand-drawn poster art per story style, as small SVGs (no AI art, no cost per trip).
// The storybook cover lays a paper oval over the centre, so the drawing frames the edges:
// keep the middle (about x 25–123, y 50–155 of the 148×210 page) quiet.

const svg = (bg: string, body: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" preserveAspectRatio="xMidYMid slice"><rect width="148" height="210" fill="${bg}"/>${body}</svg>`,
  );

const stars = (n: number, color: string, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const x = (seed * 37 + i * 53) % 148;
    const y = (seed * 11 + i * 29) % 210;
    const r = ((i * 7) % 3) * 0.25 + 0.35;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  }).join("");

const ART: Record<StoryStyle, string> = {
  // A treasure map: grid, a dotted trail to an X, mountains and a compass rose.
  adventure: svg(
    "#efe2c0",
    `<g stroke="#b89a5a" stroke-width=".3" opacity=".5">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 20} 0V210"/>`).join("")}${Array.from({ length: 11 }, (_, i) => `<path d="M0 ${i * 20}H148"/>`).join("")}</g>
     <path d="M12 196 C30 170 18 150 34 138 S20 96 30 70 S60 30 96 22 S130 40 136 18" fill="none" stroke="#8a3b1e" stroke-width="1.3" stroke-dasharray="3 3"/>
     <path d="M131 13l8 8M139 13l-8 8" stroke="#a3261b" stroke-width="2" stroke-linecap="round"/>
     <path d="M0 210 L18 186 L28 196 L44 172 L60 196 L76 182 L96 200 L112 178 L130 198 L148 184 V210Z" fill="#6f7a4a" opacity=".85"/>
     <path d="M44 172 l-5 7 h10z" fill="#f3ead2"/>
     <g transform="translate(122 168)"><circle r="12" fill="#f6ecd2" stroke="#5a4325" stroke-width=".8"/><path d="M0-11 3 0 0 11-3 0Z" fill="#a3261b"/><path d="M-11 0 0 3 11 0 0-3Z" fill="#5a4325"/><circle r="1.4" fill="#f6ecd2"/></g>
     <g transform="translate(20 24) rotate(-12)"><rect x="-9" y="-6" width="18" height="12" rx="1" fill="#c9a764"/><path d="M-9-6 0 1 9-6" fill="none" stroke="#5a4325" stroke-width=".6"/></g>`,
  ),
  // A case file: manila, a paper clip, redaction bars, a fingerprint and a red stamp.
  heist: svg(
    "#e8d6a3",
    `<rect x="0" y="0" width="148" height="14" fill="#d9c285"/><rect x="92" y="0" width="40" height="18" rx="3" fill="#d9c285"/>
     <path d="M20 4v34a5 5 0 0 0 10 0V10a3 3 0 0 0-6 0v26" fill="none" stroke="#7d8790" stroke-width="1.4" stroke-linecap="round"/>
     <g fill="#1d1d1d"><rect x="44" y="24" width="38" height="4"/><rect x="88" y="24" width="20" height="4"/><rect x="44" y="32" width="62" height="4"/><rect x="44" y="40" width="26" height="4"/></g>
     <g fill="none" stroke="#3a3328" stroke-width=".6" opacity=".55" transform="translate(126 52)">${Array.from({ length: 7 }, (_, i) => `<ellipse rx="${3 + i * 2.2}" ry="${4 + i * 2.8}"/>`).join("")}</g>
     <g transform="translate(74 182) rotate(-9)"><rect x="-40" y="-11" width="80" height="22" rx="2" fill="none" stroke="#b1221a" stroke-width="2.2"/><text x="0" y="5" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="13" letter-spacing="2" fill="#b1221a">CLASSIFIED</text></g>
     <g fill="#1d1d1d" opacity=".85"><rect x="14" y="160" width="22" height="3"/><rect x="112" y="200" width="26" height="3"/></g>`,
  ),
  // A love letter: blush paper, flower sprigs in the corners, airmail edge and a wax seal.
  romance: svg(
    "#f5e3df",
    `<g>${Array.from({ length: 15 }, (_, i) => `<path d="M${i * 10 - 4} 0 l6 0 -8 7 -6 0z" fill="${i % 2 ? "#c4504a" : "#3e5a86"}" opacity=".75"/><path d="M${i * 10 - 4} 210 l6 0 -8 -7 -6 0z" fill="${i % 2 ? "#3e5a86" : "#c4504a"}" opacity=".75"/>`).join("")}</g>
     ${[
       [18, 26, 1],
       [130, 30, -1],
       [20, 186, 1],
     ]
       .map(
         ([x, y, d]) =>
           `<g transform="translate(${x} ${y}) scale(${d} 1)"><path d="M0 0 C8 8 12 20 10 34" fill="none" stroke="#6d8a5a" stroke-width="1"/><ellipse cx="6" cy="10" rx="4" ry="2" transform="rotate(40 6 10)" fill="#7f9c69"/><ellipse cx="11" cy="22" rx="4" ry="2" transform="rotate(70 11 22)" fill="#7f9c69"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4" rx="2.6" ry="4.4" transform="rotate(${a})" fill="#e4959a"/>`).join("")}<circle r="2" fill="#f3d27a"/></g>`,
       )
       .join("")}
     <g transform="translate(120 180)"><circle r="12" fill="#a3262c"/><circle r="8.5" fill="none" stroke="#7c1a1f" stroke-width="1"/><path d="M0 4 C-7-1 -4-7 0-3 C4-7 7-1 0 4Z" fill="#7c1a1f"/></g>`,
  ),
  // Noir: sodium-yellow street light, halftone dusk, rain and a city skyline.
  mystery: svg(
    "#e9c46a",
    `<defs><pattern id="d" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.2" fill="#1b2238"/></pattern><radialGradient id="v" cx=".5" cy=".45" r=".7"><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="m"><rect width="148" height="210" fill="url(#v)"/></mask></defs>
     <rect width="148" height="210" fill="url(#d)" mask="url(#m)" opacity=".8"/>
     <path d="M118 0 L148 0 L148 120 L60 210 L20 210 Z" fill="#fff7d6" opacity=".35"/>
     <g stroke="#1b2238" stroke-width=".5" opacity=".45">${Array.from({ length: 22 }, (_, i) => `<path d="M${(i * 31) % 148} ${(i * 47) % 160} l-4 10"/>`).join("")}</g>
     <path d="M0 210 V176 h12 v-14 h10 v20 h8 v-30 h14 v24 h10 v-12 h12 v18 h8 v-26 h6 v-8 h6 v8 h6 v30 h12 v-16 h14 v22 h10 v-10 h10 V210Z" fill="#1b2238"/>
     <g fill="#f6d36b">${[
       [16, 168],
       [36, 158],
       [38, 166],
       [82, 168],
       [104, 158],
       [130, 186],
     ]
       .map(([x, y]) => `<rect x="${x}" y="${y}" width="2.5" height="3"/>`)
       .join("")}</g>
     <circle cx="30" cy="28" r="10" fill="#fff4c4"/><circle cx="34" cy="25" r="9" fill="#e9c46a"/>`,
  ),
  // Comedy: a sunburst, confetti and a banana peel waiting for someone.
  comedy: svg(
    "#fff1cf",
    `<g transform="translate(74 104)" fill="#ffd166" opacity=".55">${Array.from({ length: 18 }, (_, i) => `<path d="M0 0 L-9 -150 L9 -150Z" transform="rotate(${i * 20})"/>`).join("")}</g>
     ${Array.from({ length: 34 }, (_, i) => {
       const x = (i * 41) % 148;
       const y = (i * 67) % 210;
       if (x > 22 && x < 126 && y > 46 && y < 160) return "";
       const c = ["#ef476f", "#118ab2", "#06d6a0", "#f78c6b"][i % 4];
       return i % 3
         ? `<rect x="${x}" y="${y}" width="5" height="2.4" rx="1" fill="${c}" transform="rotate(${i * 33} ${x} ${y})"/>`
         : `<circle cx="${x}" cy="${y}" r="1.8" fill="${c}"/>`;
     }).join("")}
     <g transform="translate(116 190)"><path d="M-12 4 C-6-10 6-10 12 4 C6-2 2-2 0 6 C-2-2 -6-2 -12 4Z" fill="#f4d03f" stroke="#8a6d1f" stroke-width=".8"/><circle cy="-6" r="1.2" fill="#6b4f12"/></g>`,
  ),
  // Sci-fi: a violet night, stars, a ringed planet and a neon grid horizon.
  scifi: svg(
    "#2a1f4f",
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1f4f"/><stop offset=".72" stop-color="#5b2a86"/><stop offset="1" stop-color="#d4508c"/></linearGradient></defs>
     <rect width="148" height="210" fill="url(#g)"/>
     ${stars(46, "#f2ecff", 3)}
     <g transform="translate(118 30)"><circle r="14" fill="#f39c6b"/><path d="M-14-2a14 14 0 0 0 28 0" fill="#d9734a"/><ellipse rx="24" ry="5" fill="none" stroke="#ffe3b3" stroke-width="1.6" transform="rotate(-16)"/></g>
     <g stroke="#67f0ff" stroke-width=".6" opacity=".9">${Array.from({ length: 13 }, (_, i) => `<path d="M74 168 L${-80 + i * 25} 210"/>`).join("")}${[172, 178, 186, 197].map((y) => `<path d="M0 ${y}H148"/>`).join("")}</g>
     <path d="M0 168H148" stroke="#67f0ff" stroke-width="1"/>`,
  ),
};

export function posterArt(style: StoryStyle): string {
  return ART[style];
}
