import type { StoryStyle } from "./schemas";

/**
 * Ready-made scripts. Used now as the Phase 1 placeholder, and later as the fallback
 * when AI is paused, slow or fails (rules.md 5.4), so the user never hits a dead end.
 * No landmark names: these work anywhere.
 */
type Beat = { title: string; beat: string; pose: string; angle: string; prop: string; dialogue: string };

const BEATS: Record<StoryStyle, Beat[]> = {
  heist: [
    { title: "Arrival", beat: "You step into the city with a plan nobody knows.", pose: "Walk toward the camera, eyes ahead.", angle: "Wide, from the front. The street behind you.", prop: "Sunglasses.", dialogue: "Nobody looks twice at a tourist." },
    { title: "Casing the place", beat: "You study the target from a safe distance.", pose: "Lean on a wall, look off to one side.", angle: "Over the shoulder, landmark in the frame.", prop: "A map, folded small.", dialogue: "Three doors. Two guards. One chance." },
    { title: "The contact", beat: "A stranger passes you a message.", pose: "Half-turned, glancing back.", angle: "Low, from the left.", prop: "A folded note.", dialogue: "Tell him the boats leave at six." },
    { title: "The wait", beat: "Timing is everything. You wait for the signal.", pose: "Sit, check your watch.", angle: "Mid shot, slightly above.", prop: "A watch or a phone.", dialogue: "Two minutes. Stay calm." },
    { title: "The switch", beat: "The moment arrives. Hands are quicker than eyes.", pose: "Hands in motion, face calm.", angle: "Close, hands in focus.", prop: "A bag.", dialogue: "Now." },
    { title: "The getaway", beat: "You blend back into the crowd.", pose: "Walk away from the camera.", angle: "Wide, from behind.", prop: "None. Hands free.", dialogue: "Don't run. Never run." },
    { title: "The lookout", beat: "From up high, you check nobody followed.", pose: "Look down over a railing.", angle: "From below, sky behind you.", prop: "None.", dialogue: "Clear." },
    { title: "The toast", beat: "The job is done. One quiet celebration.", pose: "Raise a cup or a glass.", angle: "Mid shot, warm light.", prop: "A cup of chai.", dialogue: "To the city that never noticed." },
  ],
  romance: [
    { title: "First light", beat: "The city wakes up, and so does a feeling.", pose: "Eyes closed, face to the sun.", angle: "Side profile.", prop: "None.", dialogue: "I think I'll stay a while." },
    { title: "The letter", beat: "You write a few lines to someone far away.", pose: "Write in a notebook, smile a little.", angle: "Over the shoulder.", prop: "A notebook and pen.", dialogue: "Wish you could see this." },
    { title: "The flower stall", beat: "Something small and bright catches your eye.", pose: "Hold a flower close.", angle: "Close, soft background.", prop: "One flower.", dialogue: "Just one. For later." },
    { title: "The bench", beat: "You sit and watch the world go by.", pose: "Sit, look into the distance.", angle: "Wide, landmark behind.", prop: "A coffee.", dialogue: "Everyone here is in love with something." },
    { title: "The turn", beat: "Someone calls your name. Or you imagine it.", pose: "Turn back with a laugh.", angle: "Mid shot, slight motion.", prop: "A scarf.", dialogue: "You came." },
    { title: "Golden hour", beat: "The light turns gold. You don't want to leave.", pose: "Walk slowly, look back.", angle: "Backlit, sun behind you.", prop: "None.", dialogue: "One more minute." },
    { title: "The keepsake", beat: "You keep something to remember today.", pose: "Hands holding a small object.", angle: "Close on hands.", prop: "A ticket or a pressed leaf.", dialogue: "So I never forget." },
    { title: "Goodnight", beat: "The lights come on. The day ends softly.", pose: "Lean on a railing, city lights behind.", angle: "Wide, night.", prop: "None.", dialogue: "Same time tomorrow?" },
  ],
  mystery: [
    { title: "The tip-off", beat: "A message: meet at the old landmark. Come alone.", pose: "Read your phone, frown.", angle: "Close, dramatic shadow.", prop: "A phone.", dialogue: "Who sent this?" },
    { title: "The first clue", beat: "Something here doesn't add up.", pose: "Crouch, examine the ground.", angle: "Low, from the side.", prop: "A magnifier or a coin.", dialogue: "Someone was here before me." },
    { title: "Being watched", beat: "You feel eyes on the back of your neck.", pose: "Freeze, glance sideways.", angle: "Tight frame, landmark blurred.", prop: "Collar up.", dialogue: "Don't turn around." },
    { title: "The witness", beat: "A local tells you more than they meant to.", pose: "Lean in, listening.", angle: "Mid shot, two-thirds frame.", prop: "A notebook.", dialogue: "And then the lights went out?" },
    { title: "The chase", beat: "A figure disappears around the corner.", pose: "Mid-step, pointing ahead.", angle: "Wide, motion.", prop: "None.", dialogue: "Wait!" },
    { title: "The dead end", beat: "The trail goes cold. Or does it?", pose: "Hands on hips, look up.", angle: "From above.", prop: "None.", dialogue: "Too easy." },
    { title: "The reveal", beat: "It was in front of you all along.", pose: "Point at the landmark, eyes wide.", angle: "Wide, landmark centered.", prop: "The clue from scene 2.", dialogue: "Of course." },
    { title: "Case closed", beat: "You walk into the night with the answer.", pose: "Walk away under a streetlight.", angle: "From behind, long shadow.", prop: "None.", dialogue: "Same time next case." },
  ],
};

export function templateScenes(style: StoryStyle, count: number, landmarks?: string[]) {
  const beats = BEATS[style];
  // Keep the first and last beats (opening and ending), fill the middle in order.
  const middle = beats.slice(1, -1).slice(0, Math.max(0, count - 2));
  const chosen = [beats[0], ...middle, beats[beats.length - 1]].slice(0, count);
  return chosen.map((b, i) => ({
    order_index: i,
    landmark_name: landmarks?.[i] ?? `Spot ${i + 1}`,
    scene_title: b.title,
    story_beat: b.beat,
    pose: b.pose,
    angle: b.angle,
    prop: b.prop,
    dialogue: b.dialogue,
  }));
}
