import { Archivo_Narrow, Bangers, Caveat, Comic_Neue, Cormorant_Garamond, Special_Elite } from "next/font/google";

// Diary theme fonts (design.md section 5, all OFL). Loaded only where a diary is shown.
const specialElite = Special_Elite({ weight: "400", subsets: ["latin"], variable: "--font-special-elite", preload: false });
const archivoNarrow = Archivo_Narrow({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-archivo-narrow", preload: false });
const cormorant = Cormorant_Garamond({ weight: ["500", "700"], style: ["normal", "italic"], subsets: ["latin"], variable: "--font-cormorant", preload: false });
const caveat = Caveat({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-caveat", preload: false });
const bangers = Bangers({ weight: "400", subsets: ["latin"], variable: "--font-bangers", preload: false });
const comicNeue = Comic_Neue({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-comic-neue", preload: false });

export const diaryFontVars = [specialElite, archivoNarrow, cormorant, caveat, bangers, comicNeue].map((f) => f.variable).join(" ");
