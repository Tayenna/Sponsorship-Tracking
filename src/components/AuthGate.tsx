import { useState } from "react";
import { signInWithGoogle } from "../firebase";

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Google Sign-In failed.";
      if (msg.includes("popup-closed-by-user")) {
        setErrorMsg("Sign-in window was closed. Please try again.");
      } else if (msg.includes("popup-blocked")) {
        setErrorMsg(
          "Your browser blocked the sign-in popup. Please allow popups for this site."
        );
      } else {
        setErrorMsg(msg);
      }
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-xl p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-primary-container flex items-center justify-center shrink-0 text-on-primary">
            <span className="material-symbols-outlined text-[24px]">
              live_tv
            </span>
          </div>
          <div>
            <h1 className="text-[18px] font-semibold text-primary leading-tight">
              TV Sponsorship &amp; Commitment Tracker
            </h1>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              TV3 Programme Custodian Portal
            </p>
          </div>
        </div>

        <div className="border-t border-outline-variant pt-5 space-y-3">
          <h2 className="text-[15px] font-semibold text-on-surface">
            Sign in to access your sponsorship workspace
          </h2>
          <p className="text-[13px] text-on-surface-variant leading-relaxed">
            Authenticate with your Google account to securely sync Sponsorship
            Memos, annual client investments, and broadcast commitment logs to
            Firestore.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="bg-error-container text-on-error-container border border-error/20 rounded-lg px-3.5 py-2.5 text-[12px]"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-primary-container hover:bg-secondary disabled:opacity-60 text-on-primary text-[14px] font-medium transition-all duration-150 active:scale-[0.99]"
        >
          <span className="material-symbols-outlined text-[20px]">
            {signingIn ? "progress_activity" : "login"}
          </span>
          <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
        </button>

        <div className="pt-2 border-t border-outline-variant/70 flex items-center justify-between text-[11px] text-on-surface-variant">
          <span>Protected by Firebase Auth &amp; Firestore</span>
          <span>v2.0</span>
        </div>
      </div>
    </div>
  );
}
