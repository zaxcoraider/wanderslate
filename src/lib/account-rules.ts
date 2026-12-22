// Small rules shared by the browser and the server for guests and email accounts.

export const GUEST_DOMAIN = "@guest.wanderslate.app";
export const isGuestEmail = (email: string) => email.toLowerCase().endsWith(GUEST_DOMAIN);

/** A light check before asking for a code; the code itself proves the address. */
export const cleanEmail = (raw: string): string | null => {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && !isGuestEmail(email) ? email : null;
};
/** Codes get pasted with spaces ("123 456"). */
export const cleanCode = (raw: string) => raw.replace(/\D/g, "").slice(0, 6);

/** A photo belongs to someone when it sits in their own folder, or in the folder of a guest they used to be. */
export const inFolders = (key: string, owners: string[]) => owners.some((o) => o !== "" && key.startsWith(`photos/${o}/`));

/** Safe, readable file names inside the "Download my trips" zip. */
export const fileSafe = (name: string) => name.normalize("NFC").replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, " ").slice(0, 60) || "trip";
