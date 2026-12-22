// Plain file (no "use client"): the root layout puts this in the page as text.
/** Runs before the page is drawn, so a reload never shows "Sign in" to someone who is signed in. */
export const ACCOUNT_SCRIPT = `try{var a=localStorage.getItem("wanderslate:account");if(a){var d=document.documentElement;d.classList.add("has-account");d.style.setProperty("--account-letter",JSON.stringify(a[0].toUpperCase()))}}catch(e){}`;
