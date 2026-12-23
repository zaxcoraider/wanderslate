import { STORY_STYLES } from "./schemas";

/** Where this browser tab keeps the film picked on the home page (lib/use-film.ts). */
export const PICKED_KEY = "film:picked";

/** Runs before the first paint, so a reload in a dark film doesn't flash white. Books bring their own film. */
export const FILM_SCRIPT = `try{var f=sessionStorage.getItem("${PICKED_KEY}");if(${JSON.stringify(STORY_STYLES)}.indexOf(f)>=0&&!/^\\/(demo|d)(\\/|$)/.test(location.pathname))document.documentElement.dataset.film=f}catch(e){}`;
