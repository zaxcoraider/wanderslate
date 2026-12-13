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
  adventure: [
    { title: "The old map", beat: "You unfold a map that promises something hidden in this city.", pose: "Hold the map open, look into the distance.", angle: "Mid shot, landmark behind the map.", prop: "A folded map.", dialogue: "X marks the spot. Somewhere." },
    { title: "Setting out", beat: "Boots on, water ready. The quest begins.", pose: "Stride toward the camera, map in hand.", angle: "Low and wide, the path ahead.", prop: "A water bottle.", dialogue: "First stop, then the world." },
    { title: "The first clue", beat: "Carved stone, old stories. You're on the right track.", pose: "Point up at a detail on the landmark.", angle: "From the side, you and the detail in frame.", prop: "A notebook.", dialogue: "That's the sign." },
    { title: "The wrong turn", beat: "The path splits. You choose bravely, and wrongly.", pose: "Look left and right, scratch your head.", angle: "Wide, two paths visible.", prop: "The map, upside down.", dialogue: "Was it left?" },
    { title: "The guide", beat: "A sign, a stranger, or a street cat shows the way.", pose: "Follow something just out of frame.", angle: "Over the shoulder.", prop: "None.", dialogue: "Lead the way." },
    { title: "The crossing", beat: "One last stretch between you and the treasure.", pose: "Walk away from the camera, determined.", angle: "From behind, the landmark ahead.", prop: "A backpack.", dialogue: "Almost there." },
    { title: "The treasure", beat: "The treasure was never gold. It was this view.", pose: "Arms open, facing the view.", angle: "From behind, wide, the view in front of you.", prop: "None.", dialogue: "Found it." },
    { title: "Home with the story", beat: "You mark the map. Quest complete.", pose: "Tick the map with a pen, smile.", angle: "Close on hands and map.", prop: "A pen and the map.", dialogue: "Next map, please." },
  ],
  comedy: [
    { title: "The big plan", beat: "You have a perfect plan for a perfect day. What could go wrong?", pose: "Thumbs up, big confident grin.", angle: "Mid shot, landmark behind you.", prop: "A list on paper.", dialogue: "Nothing can go wrong." },
    { title: "The first mix-up", beat: "The map is upside down. Possibly the whole day too.", pose: "Turn the map around, puzzled face.", angle: "Mid shot, slightly low.", prop: "A map.", dialogue: "North is... that way?" },
    { title: "The snack situation", beat: "One ice cream, one pigeon, one bad decision.", pose: "Hold a snack high, looking around.", angle: "Close, snack in focus.", prop: "An ice cream or a snack.", dialogue: "This one's mine." },
    { title: "The wrong photo", beat: "You strike a heroic pose. Facing the wrong way.", pose: "Heroic pose with your back to the landmark.", angle: "Wide, landmark behind you.", prop: "None.", dialogue: "Did you get the monument?" },
    { title: "The new friend", beat: "Someone kindly points you the right way.", pose: "Wave hello, laughing.", angle: "Mid shot, candid.", prop: "None.", dialogue: "Oh! THAT way." },
    { title: "The comeback", beat: "Finally, the place you were looking for all along.", pose: "Jump with arms up.", angle: "Low, from the ground.", prop: "None.", dialogue: "Plan B was the plan." },
    { title: "The happy ending", beat: "Not the day you planned. A better one.", pose: "Sit back, relaxed, big smile.", angle: "Wide, warm light.", prop: "A cup of chai.", dialogue: "Perfect day. Mostly." },
    { title: "The blooper", beat: "One last photo, one last sneeze.", pose: "Pull a funny face at the camera.", angle: "Close, landmark behind.", prop: "None.", dialogue: "Again! One more!" },
  ],
  scifi: [
    { title: "Arrival", beat: "The portal closes behind you. Year: today. Location: unknown.", pose: "Step forward, shielding your eyes.", angle: "Low and wide, landmark towering.", prop: "Sunglasses, as a visor.", dialogue: "Coordinates confirmed." },
    { title: "First contact", beat: "The locals seem friendly. You blend in, almost.", pose: "Wave stiffly, like a robot learning.", angle: "Mid shot, landmark behind.", prop: "None.", dialogue: "Greetings, humans." },
    { title: "Ancient technology", beat: "This structure was built without a single computer.", pose: "Scan the landmark with your phone.", angle: "Over the shoulder, phone and landmark.", prop: "A phone, as a scanner.", dialogue: "Fascinating. Stone." },
    { title: "The signal", beat: "Your device beeps. Something important is near.", pose: "Hold your phone up high, searching.", angle: "From below, sky behind.", prop: "A phone.", dialogue: "The signal is stronger here." },
    { title: "The glitch", beat: "Time flickers. For a second, you see the past.", pose: "Freeze mid-step, eyes wide.", angle: "Wide, motion in the background.", prop: "None.", dialogue: "Did that just happen?" },
    { title: "The sample", beat: "You collect proof for the people of the future.", pose: "Hold up a small object like a precious sample.", angle: "Close, object in focus.", prop: "A ticket or a leaf.", dialogue: "They will never believe this." },
    { title: "The discovery", beat: "The past was not primitive. It was beautiful.", pose: "Look up at the landmark, amazed.", angle: "From behind, landmark ahead.", prop: "None.", dialogue: "I understand now." },
    { title: "Return", beat: "The portal opens. You'll be back.", pose: "Walk away, glancing back once.", angle: "Wide, long shadow.", prop: "Sunglasses.", dialogue: "Mission log: come back soon." },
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
