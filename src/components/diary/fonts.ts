import {
  Archivo_Narrow,
  Bangers,
  Caveat,
  Cinzel,
  Comic_Neue,
  Cormorant_Garamond,
  Fredoka,
  Orbitron,
  Special_Elite,
} from "next/font/google";

// Storybook style fonts (design.md section 5, all OFL). Browsers download only the ones a page uses.
const specialElite = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-special-elite",
  preload: false,
});
const archivoNarrow = Archivo_Narrow({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-archivo-narrow",
  preload: false,
});
const cormorant = Cormorant_Garamond({
  weight: ["500", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-cormorant",
  preload: false,
});
const caveat = Caveat({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-caveat",
  preload: false,
});
const bangers = Bangers({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bangers",
  preload: false,
});
const comicNeue = Comic_Neue({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-comic-neue",
  preload: false,
});
const cinzel = Cinzel({
  weight: ["600", "800"],
  subsets: ["latin"],
  variable: "--font-cinzel",
  preload: false,
});
const fredoka = Fredoka({
  weight: ["500", "700"],
  subsets: ["latin"],
  variable: "--font-fredoka",
  preload: false,
});
const orbitron = Orbitron({
  weight: ["600", "800"],
  subsets: ["latin"],
  variable: "--font-orbitron",
  preload: false,
});

export const diaryFontVars = [
  specialElite,
  archivoNarrow,
  cormorant,
  caveat,
  bangers,
  comicNeue,
  cinzel,
  fredoka,
  orbitron,
]
  .map((f) => f.variable)
  .join(" ");
