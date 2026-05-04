import { useEffect, useState } from "react";
import { Loader2, MessageCircle, ArrowLeft, CheckCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface ChangePhoneDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "phone" | "code";

function normaliseLocalPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("91") && local.length === 12) local = local.slice(2);
  else if (local.startsWith("0") && local.length === 11) local = local.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return local;
}

export function ChangePhoneDialog({ open, onOpenChange }: ChangePhoneDialogProps) {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);

  // Reset whenever the dialog opens.
  useEffect(() => {
    if (open) {
      setStep("phone");
      setPhone("");
      setCode("");
      setBusy(false);
      setError("");
      setInfo("");
      setResendCountdown(0);
    }
  }, [open]);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const t = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCountdown]);

  async function authedFetch(url: string, body: Record<string, unknown>) {
    const { data: sessRes } = await supabase.auth.getSession();
    const token = sessRes.session?.access_token;
    if (!token) throw new Error("You're signed out. Please sign in again.");
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  }

  async function handleSend(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError("");
    setInfo("");
    const local = normaliseLocalPhone(phone);
    if (!local) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (profile?.phone && profile.phone.replace(/\D/g, "").endsWith(local)) {
      setError("That's already the number on your account.");
      return;
    }
    setBusy(true);
    try {
      const res = await authedFetch("/api/auth/otp/change-phone/send", { phone: local });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.message || body?.error || `Could not send code (HTTP ${res.status}).`);
        if (typeof body?.retry_after_sec === "number") setResendCountdown(body.retry_after_sec);
        return;
      }
      setStep("code");
      setInfo(`We sent a 6-digit code to +91 ${local} on WhatsApp.`);
      setResendCountdown(body?.resend_after_sec ?? 30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(code)) {
      setError("Please enter the 6-digit code.");
      return;
    }
    const local = normaliseLocalPhone(phone);
    if (!local) {
      setError("Please re-enter your phone number.");
      setStep("phone");
      return;
    }
    setBusy(true);
    try {
      const res = await authedFetch("/api/auth/otp/change-phone/verify", {
        phone: local,
        code,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.message || body?.error || "That code didn't work.");
        return;
      }
      // Refresh the Supabase session so the new email/metadata is reflected
      // locally; then refresh the profile so the account page picks up the
      // updated phone immediately.
      await supabase.auth.refreshSession();
      await refreshProfile();
      toast({
        title: "Phone number updated",
        description: `You can now sign in with +91 ${local}.`,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-change-phone">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl text-heer-text">
            Change Phone Number
          </DialogTitle>
          <DialogDescription className="font-body text-heer-muted">
            {step === "phone"
              ? "Enter your new mobile number — we'll send a verification code on WhatsApp."
              : "Enter the 6-digit code we just sent to verify the new number."}
          </DialogDescription>
        </DialogHeader>

        {step === "phone" ? (
          <form onSubmit={handleSend} className="space-y-4 py-2" data-testid="form-change-phone">
            {profile?.phone && (
              <div className="text-xs font-body text-heer-muted bg-heer-cream/40 rounded-lg px-3 py-2">
                Current number: <span className="font-medium text-heer-text">{profile.phone}</span>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="change-phone-input" className="font-accent text-heer-text">
                New mobile number
              </Label>
              <div className="flex gap-2">
                <div className="flex items-center px-3 rounded-md border border-heer-sand bg-heer-cream/50 text-heer-text font-body text-sm">
                  +91
                </div>
                <Input
                  id="change-phone-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  data-testid="input-change-phone"
                  autoComplete="tel-national"
                  inputMode="numeric"
                  maxLength={14}
                  required
                />
              </div>
            </div>

            {error && (
              <p
                className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg"
                data-testid="text-change-phone-error"
              >
                {error}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
                data-testid="button-cancel-change-phone"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="gap-2"
                data-testid="button-send-change-phone-code"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                {busy ? "Sending..." : "Send Code"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4 py-2" data-testid="form-verify-change-phone">
            {info && (
              <p className="text-emerald-700 text-sm font-body bg-emerald-50 px-3 py-2 rounded-lg flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{info}</span>
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="change-phone-code" className="font-accent text-heer-text">
                6-digit code
              </Label>
              <Input
                id="change-phone-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                data-testid="input-change-phone-code"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
              />
            </div>

            {error && (
              <p
                className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg"
                data-testid="text-change-phone-error"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-between text-xs font-body">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-heer-muted hover:text-heer-text transition-colors"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError("");
                  setInfo("");
                }}
                data-testid="button-back-change-phone"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Use a different number
              </button>
              <button
                type="button"
                className="text-heer-terra hover:underline disabled:opacity-50 disabled:no-underline"
                disabled={busy || resendCountdown > 0}
                onClick={() => handleSend()}
                data-testid="button-resend-change-phone-code"
              >
                {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : "Resend code"}
              </button>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
                data-testid="button-cancel-change-phone-verify"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="gap-2"
                data-testid="button-verify-change-phone"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                {busy ? "Verifying..." : "Verify & Update"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
