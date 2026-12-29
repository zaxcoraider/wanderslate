// Name checks for landmark candidates. Map data lists many places a visitor wouldn't recognise as a
// landmark: Chinese organisation names spelled out in pinyin ("Baoguo Si Xianggang Fojiao Wenhua Xiehui"),
// churches and societies filed as religious places, and roads. These rank low so real landmarks win.

// One pinyin syllable, without tones. Several can run together in one word ("Xianggang" = xiang + gang).
const SYLLABLE = "(?:[bpmfdtnlgkhjqxrzcsyw]|zh|ch|sh)?(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|ai|ei|ao|ou|an|en|in|un|ia|ie|iu|ua|uo|ui|ue|er|a|o|e|i|u|v)";
const PINYIN_WORD = new RegExp(`^(?:${SYLLABLE})+$`, "i");
// Ordinary English words that happen to spell pinyin; they don't make a name foreign.
const ENGLISH = new Set(["a", "an", "and", "in", "on", "of", "the", "he", "she", "me", "we", "be", "go", "no", "so", "to", "hong", "kong", "sun", "long", "bang", "hang", "man", "pan", "tan", "ban", "chin", "lane", "line"]);

// Spellings found in Chinese pinyin but not in Japanese romaji, so "Fushimi Inari Taisha" is left alone.
const CHINESE_ONLY = /[xq]|zh|ng$|uo|ui|iu|ie/i;

/** True for a name that is mostly pinyin syllables, like "Jiu Zuigaofayuan Waibu". Needs 3+ words. */
export function looksTransliterated(name: string): boolean {
  const words = name.split(/[\s\-–—()]+/).filter((w) => /^[a-z]+$/i.test(w));
  if (words.length < 3) return false;
  const foreign = words.filter((w) => PINYIN_WORD.test(w) && !ENGLISH.has(w.toLowerCase()));
  return foreign.length / words.length >= 0.75 && foreign.some((w) => CHINESE_ONLY.test(w));
}

/** Societies, ministries, centres and homeowner associations ("Synd Copro du 13 Quai Conti"): real places, but not landmarks a visitor walks to. */
export const ORGANISATION_NAME =
  /\b(association|society|societies|seminary|charity|charitable|ministr(y|ies)|fellowship|assembly|bible|christian centre|christian center|community cent(re|er)|neighbou?rhood|elderly|youth cent(re|er)|meditation cent(re|er)|buddhist cent(re|er)|foundation|institute|school|college|kindergarten|clinic|office|limited|ltd|company|co\.|syndic(at)?|synd|copro(pri[eé]t[eé])?|condomin(io|ium)|intersection|carrefour|gym|gymnasium|fitness|body temple)(?![\p{L}])/iu;

/** A street, not a place: "Hennessy Road". Famous streets still come through their other categories. */
export const STREET_NAME = /\b(road|street|st\.?|lane|avenue|ave\.?|drive|highway|expressway|flyover)\s*$/i;
