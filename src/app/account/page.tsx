"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmailSignIn } from "@/components/email-sign-in";
import { GoogleSignIn } from "@/components/google-sign-in";
import { CardSkeleton } from "@/components/skeleton";
import { deleteEverything, downloadEverything, finishGoogle, signOut } from "@/lib/account";
import { isGuestEmail } from "@/lib/account-rules";
import { ensureGuest } from "@/lib/guest";
import { savedGuestPass } from "@/lib/guest-pass";
import { rememberedAccount, useRememberedAccount } from "@/lib/remembered-account";
import { useSession } from "@/lib/use-session";

// Optional: Wanderslate works without this page. Opening it never creates a guest.
export default function AccountPage() {
  const session = useSession();
  const remembered = useRememberedAccount();
  const [result, setResult] = useState<{ moved: number; warning?: string } | null>(null);
  const [known, setKnown] = useState<string | null>(null);

  const [googleError, setGoogleError] = useState<string | null>(null);

  // Back from Google (?from=google, plus ?error=… when it was cancelled). Read once, then tidy the address.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("from") !== "google") return;
    window.history.replaceState(null, "", "/account");
    void finishGoogle(query.get("error")).then((res) => (res.ok ? setResult(res) : setGoogleError(res.message)));
  }, []);

  useEffect(() => {
    if (session.status !== "signed-out") return;
    const account = rememberedAccount();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads what this browser remembers, after the session check
    setKnown(account ?? "");
    // A guest whose session ran out: reopen it, so download and delete work here.
    if (!account && savedGuestPass()) ensureGuest().catch(() => {});
  }, [session.status]);

  // Someone who signed in here before sees their account at once, while the check runs.
  if ((session.status === "checking" && !remembered) || (session.status === "signed-out" && known === null)) return <CardSkeleton label="Checking your account…" />;
  if (session.status === "unreachable")
    return (
      <p role="alert" className="alert">
        We can&apos;t reach Wanderslate. Check your connection and reload the page.
      </p>
    );

  const user = session.status === "signed-in" ? session.user : session.status === "checking" && remembered ? { email: remembered } : null;
  const account = user && !isGuestEmail(user.email) ? user : null;
  return (
    <div className="mx-auto w-full max-w-xl space-y-8">
      <h1 className="title text-3xl">Account</h1>
      {account ? (
        <section aria-labelledby="signed-h" className="space-y-3">
          <h2 id="signed-h" className="title text-xl">
            You&apos;re signed in
          </h2>
          <p>
            <b className="break-all">{account.email}</b>
          </p>
          {result && (
            <p role="status" className="notice">
              {result.warning ??
                (result.moved ? `Done. ${result.moved === 1 ? "Your trip is" : `Your ${result.moved} trips are`} now saved to this account.` : "Done. You're signed in.")}
            </p>
          )}
          <p>To open your trips on another phone or computer, go to this page there and sign in with the same email or Google account.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/trips" className="btn-primary">
              Open My trips
            </Link>
            <SignOut />
          </div>
        </section>
      ) : (
        <section aria-labelledby="add-h" className="space-y-3">
          <h2 id="add-h" className="title text-xl">
            Keep your trips safe
          </h2>
          <p>
            You&apos;re using Wanderslate as a guest, and everything works that way. Sign in if you want to open your trips on any phone or computer, and to get them back if
            you lose this one. Trips made in this browser move with you.
          </p>
          {googleError && (
            <p role="alert" className="alert">
              {googleError}
            </p>
          )}
          <GoogleSignIn />
          <EmailSignIn email={known ?? ""} onDone={setResult} />
          <p className="text-sm text-slate">
            No password. We only email you sign-in codes. <Link href="/privacy" className="underline underline-offset-4">How we handle your data</Link>
          </p>
        </section>
      )}
      {user && <YourData account={!!account} />}
    </div>
  );
}

function SignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="btn-secondary"
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await signOut();
          setBusy(false);
          if (!res.ok) setError(res.message);
        }}
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <p role="alert" className="alert w-full">
          {error}
        </p>
      )}
    </>
  );
}

function YourData({ account }: { account: boolean }) {
  const router = useRouter();
  const [label, setLabel] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");

  async function download() {
    setError(null);
    setNote(null);
    const res = await downloadEverything(setLabel).catch(() => ({ ok: false as const, message: "This device ran out of room for the download. Try again on a computer." }));
    setLabel(null);
    if (!res.ok) return setError(res.message);
    setNote(res.missing ? `Saved, but ${res.missing === 1 ? "1 photo" : `${res.missing} photos`} couldn't be fetched. Try again with better signal.` : "Saved as wanderslate-trips.zip.");
  }
  async function remove() {
    setStep("busy");
    setError(null);
    const res = await deleteEverything();
    if (!res.ok) {
      setError(res.message);
      return setStep("confirm");
    }
    router.push("/");
  }

  return (
    <section aria-labelledby="data-h" className="space-y-3 border-t border-ink/10 pt-6">
      <h2 id="data-h" className="title text-xl">
        Your data
      </h2>
      <p>Download every trip, script and full-size photo in one zip file.</p>
      <button type="button" disabled={label !== null || step === "busy"} onClick={() => void download()} className="btn-secondary">
        {label ?? "Download my trips"}
      </button>
      {note && (
        <p role="status" className="notice">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {step === "idle" ? (
        <p>
          <button type="button" onClick={() => setStep("confirm")} className="min-h-11 text-sm text-take underline underline-offset-4">
            Delete everything
          </button>
        </p>
      ) : (
        <div role="group" aria-labelledby="wipe-q" className="space-y-3 rounded-md border-2 border-take/60 bg-white p-4">
          <p id="wipe-q" className="text-sm">
            Delete all your trips, photos and storybooks{account ? ", and your account," : ""} for good? Share links stop working. This can&apos;t be undone.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void remove()} disabled={step === "busy"} className="btn bg-take text-white">
              {step === "busy" ? "Deleting…" : "Delete everything for good"}
            </button>
            <button type="button" onClick={() => setStep("idle")} disabled={step === "busy"} className="btn-secondary">
              Keep it
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
