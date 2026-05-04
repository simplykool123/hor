import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Stage = "checking" | "ready" | "saving" | "saved" | "invalid";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  // Supabase delivers the recovery session via the URL hash on arrival.
  // The Supabase client picks it up automatically and emits a
  // PASSWORD_RECOVERY event — we listen for it and unlock the form. If
  // the user lands here without a recovery link, we show the invalid
  // state instead of letting them set a password for a stale session.
  useEffect(() => {
    let resolved = false;

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        resolved = true;
        setStage("ready");
      }
    });

    // Also check immediately in case the event already fired before our
    // listener was attached (e.g. fast hash parse on cold load).
    supabase.auth.getSession().then(({ data }) => {
      if (resolved) return;
      // We can't easily distinguish a recovery session from a normal
      // session via getSession alone, so give the event a brief window
      // to land. If nothing arrives in 1.2s and there's no session at
      // all, treat the link as invalid/expired.
      setTimeout(() => {
        if (resolved) return;
        if (data.session) {
          // There's a session — assume it's a valid recovery context.
          setStage("ready");
        } else {
          setStage("invalid");
        }
      }, 1200);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setStage("saving");
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    if (updateErr) {
      setError(updateErr.message);
      setStage("ready");
      return;
    }
    setStage("saved");
    // Auto-redirect after 2.5s so the success state is visible.
    setTimeout(() => navigate("/account", { replace: true }), 2500);
  }

  return (
    <Layout hideFooter>
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-gradient-to-br from-heer-cream via-heer-stone/30 to-heer-cream px-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <Link to="/" className="inline-flex items-center gap-2 mb-4">
              <div className="w-10 h-10 bg-heer-terra rounded-full flex items-center justify-center">
                <span className="text-white font-heading font-bold text-base">H</span>
              </div>
            </Link>
            <h1 className="font-heading text-2xl text-heer-text">Set a new password</h1>
          </div>

          <div className="bg-white border border-heer-sand rounded-2xl shadow-sm p-6">
            {stage === "checking" && (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <Loader2 className="w-8 h-8 text-heer-terra animate-spin" />
                <p className="font-body text-sm text-heer-muted">Verifying your reset link…</p>
              </div>
            )}

            {stage === "invalid" && (
              <div className="flex flex-col items-center gap-3 py-4 text-center" data-testid="state-reset-invalid">
                <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-7 h-7 text-red-600" />
                </div>
                <h3 className="font-heading text-lg text-heer-text">Reset link expired or invalid</h3>
                <p className="font-body text-sm text-heer-muted">
                  Reset links are single-use and time-limited. Please request a fresh link from the login page.
                </p>
                <Button asChild className="mt-2 w-full">
                  <Link to="/login">Back to login</Link>
                </Button>
              </div>
            )}

            {stage === "saved" && (
              <div className="flex flex-col items-center gap-3 py-4 text-center" data-testid="state-reset-saved">
                <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-7 h-7 text-emerald-600" />
                </div>
                <h3 className="font-heading text-lg text-heer-text">Password updated</h3>
                <p className="font-body text-sm text-heer-muted">
                  Taking you to your account…
                </p>
              </div>
            )}

            {(stage === "ready" || stage === "saving") && (
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="form-reset-password">
                <div className="flex items-center gap-2 text-heer-terra">
                  <KeyRound className="w-4 h-4" />
                  <span className="font-accent text-xs uppercase tracking-widest">Choose a new password</span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reset-password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="reset-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      data-testid="input-reset-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-heer-muted hover:text-heer-text transition-colors"
                      data-testid="button-toggle-reset-password"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reset-confirm">Confirm Password</Label>
                  <Input
                    id="reset-confirm"
                    type={showPassword ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    data-testid="input-reset-confirm"
                  />
                </div>

                {error && (
                  <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-reset-error">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={stage === "saving"}
                  data-testid="button-reset-submit"
                >
                  {stage === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                  {stage === "saving" ? "Updating…" : "Update password"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
