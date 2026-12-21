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
    { title: "The blueprint", beat: "You sketch the way in and the way out.", pose: "Crouch, drawing on a small notepad.", angle: "From above, notepad and street in frame.", prop: "A pencil and notepad.", dialogue: "Two exits. One we use." },
    { title: "The close call", beat: "A guard looks your way. You become a tourist.", pose: "Pretend to take a selfie, eyes sideways.", angle: "Mid shot, the landmark behind you.", prop: "A phone.", dialogue: "Smile. Just a tourist." },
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
    { title: "The shared song", beat: "A street musician plays the song you both know.", pose: "Sway a little, eyes half closed.", angle: "Mid shot, soft focus behind.", prop: "Earphones around your neck.", dialogue: "They're playing our song." },
    { title: "The rain", beat: "A sudden shower. Nobody minds.", pose: "Look up, palms open to the sky.", angle: "From below, sky above you.", prop: "An umbrella, closed.", dialogue: "Let it rain." },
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
    { title: "The second clue", beat: "A mark that matches the first. This is no accident.", pose: "Hold the first clue up next to a detail of the landmark.", angle: "Close, clue and detail side by side.", prop: "The clue from scene 2.", dialogue: "Same symbol." },
    { title: "The decoy", beat: "Someone wanted you to come here. Why?", pose: "Look over your shoulder, half-hidden.", angle: "Tight frame from behind a corner.", prop: "Collar up.", dialogue: "It's a trap. Or a test." },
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
    { title: "The riddle", beat: "Words carved long ago point to the next stop.", pose: "Trace a line in the air, reading.", angle: "From the side, you and the landmark.", prop: "The notebook.", dialogue: "Where the river meets the stone…" },
    { title: "The rest stop", beat: "Every hero needs a snack and a sit.", pose: "Sit on a step, share a snack.", angle: "Mid shot, candid.", prop: "A snack and the map.", dialogue: "Five minutes. Then onward." },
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
    { title: "The selfie fail", beat: "The perfect selfie, ruined by a perfect stranger.", pose: "Selfie face, someone (or something) photobombing.", angle: "Arm's length, the landmark behind.", prop: "A phone.", dialogue: "Who invited you?" },
    { title: "The shortcut", beat: "A shortcut that is longer. Much longer.", pose: "Walk confidently, then stop, confused.", angle: "Wide, the long road ahead.", prop: "The map.", dialogue: "Trust me, it's faster." },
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
    { title: "The translator", beat: "Your device translates the street signs. Badly.", pose: "Hold your phone to a sign, puzzled.", angle: "Over the shoulder, sign in focus.", prop: "A phone.", dialogue: "\"Dragon fruit\"? Noted." },
    { title: "Temporal echo", beat: "You stand where someone stood a hundred years ago.", pose: "Stand very still, hand on an old wall.", angle: "Wide, the landmark around you.", prop: "None.", dialogue: "I can almost hear them." },
    { title: "Return", beat: "The portal opens. You'll be back.", pose: "Walk away, glancing back once.", angle: "Wide, long shadow.", prop: "Sunglasses.", dialogue: "Mission log: come back soon." },
  ],
};

/** Opening and closing beats for each story idea (the first idea of each style keeps the classic beats). */
type Bookend = { beat: string; dialogue: string };
const IDEAS: Record<string, { open: Bookend; close: Bookend }> = {
  "adventure:compass": {
    open: { beat: "A brass compass that points to what you want most. It's pointing across the city.", dialogue: "Show me." },
    close: { beat: "The needle finally rests. What you wanted was the walk itself.", dialogue: "Point me somewhere new tomorrow." },
  },
  "adventure:postcards": {
    open: { beat: "A postcard with no sender: 'Start here. The next card is waiting.'", dialogue: "Who keeps writing these?" },
    close: { beat: "The last postcard is blank. You write it yourself.", dialogue: "Wish you were here." },
  },
  "heist:swap": {
    open: { beat: "A 'borrowed' trinket in your pocket. It has to go back before anyone notices.", dialogue: "Nobody saw. Nobody will." },
    close: { beat: "Trinket returned. The city never knew it was gone.", dialogue: "Like it never left." },
  },
  "heist:decoy": {
    open: { beat: "You're the distraction. Every eye has to be on you.", dialogue: "Look at me. Only me." },
    close: { beat: "The real job is done somewhere else. Your work here was perfect.", dialogue: "Best decoy in the business." },
  },
  "romance:promise": {
    open: { beat: "Years ago you promised to come back here. Today you keep it.", dialogue: "I said I'd come back." },
    close: { beat: "Promise kept. You make a new one.", dialogue: "Next time, together." },
  },
  "romance:notes": {
    open: { beat: "A note tucked into a crack: 'If you found this, the city loves you back.'", dialogue: "Who left this?" },
    close: { beat: "You leave a note of your own for the next stranger.", dialogue: "Your turn." },
  },
  "mystery:photo": {
    open: { beat: "An old photograph of this city, no name on the back. You know this place.", dialogue: "Where was this taken?" },
    close: { beat: "You stand exactly where the photographer stood. Mystery solved.", dialogue: "Same spot. Different century." },
  },
  "mystery:guestbook": {
    open: { beat: "A guestbook entry from yesterday, signed with your name.", dialogue: "That's my handwriting." },
    close: { beat: "You sign the guestbook today. The loop closes.", dialogue: "See you yesterday." },
  },
  "comedy:tour": {
    open: { beat: "You've joined the wrong tour. You decide to stay.", dialogue: "This is my group now." },
    close: { beat: "The tour ends. Everyone thinks you were the guide.", dialogue: "Same time next year, folks." },
  },
  "comedy:souvenir": {
    open: { beat: "One very specific souvenir. It keeps getting away.", dialogue: "It's out there. I can feel it." },
    close: { beat: "You never found it. You found better ones.", dialogue: "Close enough." },
  },
  "scifi:loop": {
    open: { beat: "The day restarts at every landmark. Something here will break the loop.", dialogue: "Not again." },
    close: { beat: "The loop breaks. Tomorrow will finally be tomorrow.", dialogue: "Finally. Tuesday." },
  },
  "scifi:signal": {
    open: { beat: "Your phone picks up a message sent from this city long ago.", dialogue: "Who is this?" },
    close: { beat: "You send a reply into the past.", dialogue: "Message received." },
  },
};

const OCCASION_LINES: Record<string, string> = {
  Birthday: "Best birthday yet.",
  Anniversary: "Here's to us.",
  Honeymoon: "Just married. Just getting started.",
  Graduation: "Graduated. Now, the world.",
  Farewell: "Not goodbye. See you later.",
  Reunion: "Like we never left.",
};

/** Puts the real place into directions that say "the landmark". */
function placed(text: string, name: string | undefined) {
  return name ? text.replace(/\bthe landmark\b/gi, name) : text;
}

export function templateScenes(
  style: StoryStyle,
  count: number,
  landmarks?: string[],
  options: { concept?: string; occasion?: string } = {},
) {
  const beats = BEATS[style];
  // Keep the first and last beats (opening and ending), fill the middle in order.
  const middle = beats.slice(1, -1).slice(0, Math.max(0, count - 2));
  const chosen: Beat[] = [beats[0]!, ...middle, beats[beats.length - 1]!].slice(0, count);
  const idea = options.concept ? IDEAS[`${style}:${options.concept}`] : undefined;
  if (idea) {
    chosen[0] = { ...chosen[0]!, ...idea.open };
    chosen[chosen.length - 1] = { ...chosen[chosen.length - 1]!, ...idea.close };
  }
  const occasion = options.occasion ? OCCASION_LINES[options.occasion] : undefined;
  if (occasion) chosen[chosen.length - 1] = { ...chosen[chosen.length - 1]!, dialogue: occasion };
  return chosen.map((b, i) => {
    const name = landmarks?.[i];
    return {
      order_index: i,
      landmark_name: name ?? `Spot ${i + 1}`,
      scene_title: b.title,
      story_beat: placed(b.beat, name),
      pose: placed(b.pose, name),
      angle: placed(b.angle, name),
      prop: b.prop,
      dialogue: b.dialogue,
    };
  });
}

/** Beats written per style (more than SCENE_MAX, so a higher limit later needs no new writing). */
export const TEMPLATE_MAX = 10;
