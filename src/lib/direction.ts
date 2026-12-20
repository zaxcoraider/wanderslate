// Visual direction for a shot card: which line-figure pose to draw, portrait or landscape, where the
// person stands in the frame, how big they are and how high the phone is. Read from the card's own
// pose and angle text with plain keyword rules, so it works for every script (AI, ready-made, demo)
// at no cost and always gives the same answer for the same card.

export const POSES = ["stand", "walk-toward", "walk-away", "look-back", "point", "sit", "crouch", "lean", "hold-up", "hands", "look-up", "arms-open"] as const;
export type PoseKey = (typeof POSES)[number];
export type Direction = {
  pose: PoseKey;
  frame: "portrait" | "landscape";
  height: "low" | "eye" | "high";
  spot: "left" | "right";
  size: "close" | "mid" | "wide";
};
type CardText = { pose?: string | null; angle?: string | null; prop?: string | null };

// First match wins, so the more specific actions come first.
const POSE_RULES: [RegExp, PoseKey][] = [
  [/\b(hands?|fingers?)\b.*\b(close|focus|motion|holding)\b|\bclose on hands\b|\bhands (holding|in motion)\b/i, "hands"],
  [/\b(sit|sitting|seated|bench|perch)\b/i, "sit"],
  [/\b(crouch|kneel|squat|examine the ground|bend down)\b/i, "crouch"],
  [/\b(lean|leaning)\b/i, "lean"],
  [/\b(arms? (open|wide|out|spread)|spread your arms|open your arms)\b/i, "arms-open"],
  [/\b(point|pointing|gesture toward)\b/i, "point"],
  [/\b(raise|hold up|lift|toast|hold .* (high|up))\b/i, "hold-up"],
  [/\b(glanc\w* back|look\w* back|turn\w* back|over your shoulder|half-turned)\b/i, "look-back"],
  [/\bwalk\w* (away|off)\b|\bfrom behind\b|\bback to (the )?camera\b/i, "walk-away"],
  [/\b(walk|stride|step|stroll)\w*\b/i, "walk-toward"],
  [/\b(look\w* up|gaze up|face to the sun|eyes closed|sky)\b/i, "look-up"],
];

export function inferDirection(card: CardText): Direction {
  const pose = card.pose ?? "";
  const angle = card.angle ?? "";
  const both = pose + " " + angle;
  const found = POSE_RULES.find(([re]) => re.test(pose)) ?? POSE_RULES.find(([re]) => re.test(both));
  const size: Direction["size"] = /\b(close|tight|detail|macro)\b/i.test(angle) ? "close" : /\b(wide|full|establishing|landscape)\b/i.test(angle) ? "wide" : "mid";
  const height: Direction["height"] = /\b(low|from below|below|ground level|worm)\b/i.test(angle)
    ? "low"
    : /\b(above|high|overhead|from up|bird)\b/i.test(angle)
      ? "high"
      : "eye";
  return {
    pose: found?.[1] ?? "stand",
    // Wide scenes and anything "landscape" go sideways; people-first shots stay upright for phones.
    frame: size === "wide" || /\blandscape\b/i.test(angle) ? "landscape" : "portrait",
    height,
    // Rule of thirds: the person on one third, the landmark on the other. "From the left" puts the
    // camera on the left, so the person turns toward it and stands on the right of the frame.
    spot: /\b(from the left|on the right|right third)\b/i.test(angle) ? "right" : "left",
    size,
  };
}

const HEIGHT_WORDS = { low: "at knee height, tilted up a little", eye: "at chest height, level", high: "above your head, tilted down" };
const POSE_WORDS: Record<PoseKey, string> = {
  stand: "Stand tall, weight on one foot",
  "walk-toward": "Walk toward the camera",
  "walk-away": "Walk away from the camera",
  "look-back": "Turn and look back over your shoulder",
  point: "Point toward the landmark",
  sit: "Sit, back straight",
  crouch: "Crouch low",
  lean: "Lean on a wall or railing",
  "hold-up": "Hold the prop up",
  hands: "Only your hands and the prop in the frame",
  "look-up": "Look up, chin raised",
  "arms-open": "Open your arms wide",
};

/** Where everyone stands when more than one person is in the shot. Never assumes ages or heights. */
export function groupTip(people: number, lead?: string) {
  if (people < 2) return null;
  const who = lead ? `the ${lead}` : "the lead";
  return people === 2
    ? `Two in the frame: ${who} in front on the third, the other a half step behind and closer to the centre, both turned a little toward each other.`
    : `${people} in the frame: ${who} a step forward on the third, everyone else in a loose curve behind. Check every face is visible and nobody hides the landmark.`;
}

/** Group shots never go tighter than waist-up, or people get cut off. */
export function forGroup(d: Direction, people: number): Direction {
  return people > 1 && d.size === "close" && d.pose !== "hands" ? { ...d, size: "mid" } : d;
}

/** One plain line under the diagram. */
export function describeFraming(d: Direction, landmark: string) {
  const sizeWords = { close: "close up", mid: "from the waist up", wide: "head to toe, small in the frame" }[d.size];
  return (
    `${d.frame === "portrait" ? "Upright" : "Sideways"} phone. ` +
    (d.pose === "hands" ? "" : `You on the ${d.spot} third, ${sizeWords}; ${landmark} on the ${d.spot === "left" ? "right" : "left"}. `) +
    `Phone ${HEIGHT_WORDS[d.height]}.`
  );
}

/** A seated version of the same shot, for anyone who would rather sit or can't stand for long. */
export function seated(d: Direction): Direction {
  return { ...d, pose: "sit", size: d.size === "close" ? "mid" : d.size, height: d.height === "high" ? "eye" : d.height };
}

/** Shots with no face to the camera, for camera-shy travellers. Scenery-only needs no person at all. */
export function cameraShy(d: Direction, prop?: string | null): { direction: Direction; line: string }[] {
  const hasProp = !!prop && !/^none\b/i.test(prop.trim());
  return [
    { direction: { ...d, pose: "walk-away", size: d.size === "close" ? "mid" : d.size }, line: "Back to the camera: walk or look toward the landmark." },
    hasProp
      ? { direction: { ...d, pose: "hands", size: "close" }, line: `Hands only: hold the ${propName(prop!)} in front of the landmark.` }
      : { direction: { ...d, pose: "look-up", spot: d.spot, size: "wide" }, line: "Far away: stand small in the frame, face turned to the landmark." },
  ];
}

/** "A map, folded small." → "map, folded small" */
export function propName(prop: string) {
  return prop.trim().replace(/\.$/, "").replace(/^(a|an|the|one|your)\s+/i, "").replace(/^\w/, (c) => c.toLowerCase());
}

/** Steps for travelling alone: where to put the phone and how to use the timer. */
export function soloSteps(d: Direction) {
  const metres = { close: 1, mid: 2.5, wide: 5 }[d.size];
  const rest = { low: "on the ground or a low step", eye: "on a bag, ledge or bin at chest height", high: "on a wall or high ledge, tilted down" }[d.height];
  return [
    `Rest the phone ${rest}, about ${metres} m from your spot. Ask nobody to hold it.`,
    `Frame the shot with the landmark on the ${d.spot === "left" ? "right" : "left"} third, then tap where you will stand to focus.`,
    "Set a 10-second timer and burst mode, walk in, and hold the pose for the last 3 seconds.",
  ];
}

export const POSE_LABEL = POSE_WORDS;
