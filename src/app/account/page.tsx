"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CrewPass } from "@/components/crew-pass";
import { EmailSignIn } from "@/components/email-sign-in";
import { GoogleSignIn } from "@/components/google-sign-in";
import { CardSkeleton } from "@/components/skeleton";
import { TripCover } from "@/components/trip-cover";
import { deleteEverything, downloadEverything, finishGoogle, signOut } from "@/lib/account";
import { isGuestEmail } from "@/lib/account-rules";
import { ensureGuest } from "@/lib/guest";
import { savedGuestPass } from "@/lib/guest-pass";
import { latestTrip, tripHref, type LibraryTrip } from "@/lib/library";
import { fetchRetry } from "@/lib/retry";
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
  const signedIn = session.status === "signed-in" ? session.user.email : null;
  const trips = useTrips(signedIn, result?.moved ?? 0);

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
    <div className="w-full space-y-6">
      <h1 className="title text-2xl">Account</h1>
      <div className="grid items-start gap-6 md:grid-cols-[18rem_minmax(0,1fr)] lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-8">
        <CrewPass email={account?.email ?? null} trips={trips} />
        <div className="space-y-6">
          {account ? (
            <>
              {result && (
                <p role="status" className="notice">
                  {result.warning ??
                    (result.moved ? `Done. ${result.moved === 1 ? "Your trip is" : `Your ${result.moved} trips are`} now saved to this account.` : "Done. You're signed in.")}
                </p>
              )}
              <YourTrips trips={trips} />
            </>
          ) : (
            <section aria-labelledby="add-h" className={BOX}>
              <h2 id="add-h" className="title text-xl">
                Keep your trips safe
              </h2>
              <p>
                You&apos;re using Wanderslate as a guest, and everything works that way. Sign in if you want to open your trips on any phone or computer, and to get them back
                if you lose this one. Trips made in this browser move with you.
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
      </div>
    </div>
  );
}

const BOX = "card space-y-3 p-5";

/** The trips behind the numbers on the pass. Only asked for once someone is known: this page never makes a guest. */
function useTrips(who: string | null, moved: number): LibraryTrip[] | null {
  const [got, setGot] = useState<{ who: string; trips: LibraryTrip[] } | null>(null);
  useEffect(() => {
    if (!who) return;
    let alive = true;
    void fetchRetry("/api/library", { cache: "no-store" })
      .then((r) => r.json())
      // Without an answer the pass simply has no numbers; everything else on the page still works.
      .catch(() => null)
      .then((b) => alive && b?.ok && setGot({ who, trips: b.trips as LibraryTrip[] }));
    return () => {
      alive = false;
    };
  }, [who, moved]);
  return got && got.who === who ? got.trips : null;
}

function YourTrips({ trips }: { trips: LibraryTrip[] | null }) {
  const latest = trips ? latestTrip(trips) : null;
  return (
    <section aria-labelledby="trips-h" className={BOX}>
      <h2 id="trips-h" className="title text-xl">
        Your trips
      </h2>
      <div className="flex items-start gap-4">
        {latest && (
          <Link href={tripHref(latest)} aria-label={`Open ${latest.title}`} className="shrink-0">
            <TripCover trip={latest} eager className="h-36 w-27 rounded-r-md rounded-l-sm border-2 border-ink" />
          </Link>
        )}
        <div className="min-w-0 space-y-3">
          {latest && (
            <p>
              <span className="block text-xs text-slate">{latest.status === "assembled" ? "Latest storybook" : "Latest trip"}</span>
              <b className="wrap-anywhere">{latest.title}</b>
              <span className="block text-sm text-slate">{latest.place}</span>
            </p>
          )}
          {trips?.length === 0 && <p>No trips yet. Your first one will show up here.</p>}
          <Link href="/trips" className="btn-primary">
            Open My trips
          </Link>
        </div>
      </div>
      <p className="text-sm text-slate">To open them on another phone or computer, sign in there with the same email or Google account.</p>
    </section>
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
    <>
    <section aria-labelledby="data-h" className={BOX}>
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
      {error && step === "idle" && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
    </section>
    <section aria-labelledby="leave-h" className={BOX}>
      <h2 id="leave-h" className="title text-xl">
        Leave
      </h2>
      {account && (
        <div className="flex flex-wrap items-center gap-3">
          <SignOut />
          <p className="text-sm text-slate">Your trips stay saved to your account.</p>
        </div>
      )}
      <div className={account ? "border-t border-board/70 pt-3" : ""}>
      {step === "idle" ? (
        <p className="text-sm text-slate">
          <button type="button" onClick={() => setStep("confirm")} className="min-h-11 text-sm text-take underline underline-offset-4">
            Delete everything
          </button>
          <br />
          Trips, photos and storybooks{account ? ", and your account" : ""}. We ask once more first.
        </p>
      ) : (
        <div role="group" aria-labelledby="wipe-q" className="space-y-3 rounded-md border-2 border-take/60 bg-sheet p-4">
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
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
        </div>
      )}
      </div>
    </section>
    </>
  );
}
