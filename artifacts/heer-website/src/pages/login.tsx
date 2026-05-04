import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Eye, EyeOff, LogIn, UserPlus, Mail, KeyRound, Loader2, CheckCircle, MessageCircle, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

type OtpStep = "phone" | "code";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string })?.from ?? "/";

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // ── Forgot password dialog ─────────────────────────────────────────
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSent, setForgotSent] = useState(false);

  // ── Verification email resend state ────────────────────────────────
  // 30-second cooldown after each successful resend so the user can try
  // again if the email is delayed (instead of permanently disabling).
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setForgotError("");
    if (!forgotEmail.trim()) {
      setForgotError("Please enter your email address.");
      return;
    }
    setForgotLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      setForgotError(error.message);
    } else {
      setForgotSent(true);
    }
    setForgotLoading(false);
  }

  async function handleResendVerification() {
    if (!regEmail.trim() || resendCooldown > 0) return;
    setResendLoading(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: regEmail.trim().toLowerCase(),
    });
    setResendLoading(false);
    if (!error) setResendCooldown(30);
  }

  // ── Mobile + WhatsApp OTP state ────────────────────────────────────────
  const [otpStep, setOtpStep] = useState<OtpStep>("phone");
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpInfo, setOtpInfo] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const t = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCountdown]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword,
    });
    if (error) {
      setLoginError(error.message);
    } else {
      navigate(from, { replace: true });
    }
    setLoginLoading(false);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError("");
    if (!regName.trim() || !regPhone.trim() || !regEmail.trim() || !regPassword) {
      setRegError("Name, phone, email and password are required.");
      return;
    }
    setRegLoading(true);
    const { error } = await supabase.auth.signUp({
      email: regEmail.trim().toLowerCase(),
      password: regPassword,
      options: {
        data: {
          name: regName,
          phone: regPhone,
          city: regCity,
          signup_source: "website",
        },
      },
    });

    if (error) {
      setRegError(error.message);
      setRegLoading(false);
      return;
    }

    setRegSuccess(true);
    setRegLoading(false);
  }

  function normaliseLocalPhone(input: string): string | null {
    const digits = input.replace(/\D/g, "");
    let local = digits;
    if (local.startsWith("91") && local.length === 12) local = local.slice(2);
    else if (local.startsWith("0") && local.length === 11) local = local.slice(1);
    if (!/^[6-9]\d{9}$/.test(local)) return null;
    return local;
  }

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setOtpError("");
    setOtpInfo("");
    const local = normaliseLocalPhone(otpPhone);
    if (!local) {
      setOtpError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: local }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpError(body?.message || body?.error || `Could not send code (HTTP ${res.status}).`);
        if (typeof body?.retry_after_sec === "number") {
          setResendCountdown(body.retry_after_sec);
        }
        return;
      }
      setOtpStep("code");
      setOtpInfo(`We sent a 6-digit code to +91 ${local} on WhatsApp.`);
      setResendCountdown(body?.resend_after_sec ?? 30);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setOtpError("");
    if (!/^\d{6}$/.test(otpCode)) {
      setOtpError("Please enter the 6-digit code.");
      return;
    }
    const local = normaliseLocalPhone(otpPhone);
    if (!local) {
      setOtpError("Please re-enter your phone number.");
      setOtpStep("phone");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: local, code: otpCode }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.token_hash) {
        setOtpError(body?.message || body?.error || "That code didn't work.");
        return;
      }
      // Mint a real Supabase session from the server-issued hashed token.
      const { error: vErr } = await supabase.auth.verifyOtp({
        token_hash: body.token_hash,
        type: "magiclink",
      });
      if (vErr) {
        setOtpError(vErr.message);
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setOtpLoading(false);
    }
  }

  return (
    <Layout hideFooter>
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-gradient-to-br from-heer-cream via-heer-stone/30 to-heer-cream px-4 py-12 relative overflow-hidden">
        <div className="absolute top-10 right-10 w-48 h-48 opacity-10 pointer-events-none">
          <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="100" cy="100" r="90" stroke="#C05C32" strokeWidth="1" strokeDasharray="4 6"/>
            <circle cx="100" cy="100" r="65" stroke="#C05C32" strokeWidth="0.8"/>
            <circle cx="100" cy="100" r="40" stroke="#B8835A" strokeWidth="0.6" strokeDasharray="2 4"/>
            <line x1="10" y1="100" x2="190" y2="100" stroke="#C05C32" strokeWidth="0.6"/>
            <line x1="100" y1="10" x2="100" y2="190" stroke="#C05C32" strokeWidth="0.6"/>
          </svg>
        </div>
        <div className="absolute bottom-10 left-10 w-32 h-32 opacity-10 pointer-events-none">
          <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polygon points="50,5 55,45 50,55 45,45" fill="#C05C32"/>
            <polygon points="50,95 45,55 50,45 55,55" fill="#7A6153"/>
            <polygon points="5,50 45,45 55,50 45,55" fill="#7A6153"/>
            <polygon points="95,50 55,55 45,50 55,45" fill="#C05C32"/>
            <circle cx="50" cy="50" r="6" fill="#C05C32"/>
          </svg>
        </div>

        <div className="w-full max-w-md relative">
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-2 mb-6">
              <div className="w-10 h-10 bg-heer-terra rounded-full flex items-center justify-center">
                <span className="text-white font-heading font-bold text-base">H</span>
              </div>
            </Link>
            <h1 className="font-heading text-3xl text-heer-text">Welcome Back</h1>
            <p className="font-body text-heer-muted mt-1 text-sm">Login or create your HEER account</p>
          </div>

          <div className="bg-white border border-heer-sand rounded-2xl shadow-sm p-6">
            <Tabs defaultValue="login" data-testid="tabs-auth">
              <TabsList className="w-full mb-6 grid grid-cols-3">
                <TabsTrigger value="login" className="gap-1.5" data-testid="tab-login">
                  <LogIn className="w-4 h-4" /> Login
                </TabsTrigger>
                <TabsTrigger value="register" className="gap-1.5" data-testid="tab-register">
                  <UserPlus className="w-4 h-4" /> Register
                </TabsTrigger>
                <TabsTrigger value="otp" className="gap-1.5" data-testid="tab-otp">
                  <MessageCircle className="w-4 h-4" /> Mobile OTP
                </TabsTrigger>
              </TabsList>

              {/* Login Tab */}
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4" data-testid="form-login">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email Address</Label>
                    <Input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      data-testid="input-login-email"
                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showLoginPassword ? "text" : "password"}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        data-testid="input-login-password"
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-heer-muted hover:text-heer-text transition-colors"
                        data-testid="button-toggle-login-password"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-login-error">
                      {loginError}
                    </p>
                  )}

                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginEmail);
                        setForgotError("");
                        setForgotSent(false);
                        setForgotOpen(true);
                      }}
                      className="font-accent text-xs text-heer-terra hover:text-heer-terra-dark hover:underline transition-colors"
                      data-testid="button-forgot-password"
                    >
                      Forgot your password?
                    </button>
                  </div>

                  <Button type="submit" className="w-full gap-2" disabled={loginLoading} data-testid="button-login-submit">
                    <LogIn className="w-4 h-4" />
                    {loginLoading ? "Signing in..." : "Sign In"}
                  </Button>
                </form>
              </TabsContent>

              {/* Register Tab */}
              <TabsContent value="register">
                {regSuccess ? (
                  <div className="text-center py-6 space-y-4">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                      <Mail className="w-8 h-8 text-emerald-600" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-heading text-heer-text text-xl">Check your inbox</h3>
                      <p className="font-body text-heer-muted text-sm leading-relaxed">
                        We've sent a verification link to
                        <br />
                        <span className="font-medium text-heer-text break-all" data-testid="text-verify-email">{regEmail}</span>
                      </p>
                    </div>
                    <div className="bg-heer-cream-alt/60 border border-heer-sand rounded-lg p-3 text-left">
                      <p className="font-body text-xs text-heer-muted leading-relaxed">
                        <span className="font-medium text-heer-text">Next step:</span> Click the link in the email to activate your account, then come back here to sign in. The email may take a minute to arrive — check your spam folder if you don't see it.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleResendVerification}
                        disabled={resendLoading || resendCooldown > 0}
                        className="gap-2"
                        data-testid="button-resend-verification"
                      >
                        {resendLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : resendCooldown > 0 ? (
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        {resendLoading
                          ? "Sending…"
                          : resendCooldown > 0
                            ? `Resend available in ${resendCooldown}s`
                            : "Resend verification email"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRegSuccess(false);
                          setResendCooldown(0);
                        }}
                        data-testid="button-back-to-login"
                      >
                        Back to Login
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleRegister} className="space-y-4" data-testid="form-register">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2 space-y-1.5">
                        <Label htmlFor="reg-name">Full Name *</Label>
                        <Input
                          id="reg-name"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Your full name"
                          data-testid="input-reg-name"
                          autoComplete="name"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-phone">Phone *</Label>
                        <Input
                          id="reg-phone"
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="+91 XXXXX"
                          data-testid="input-reg-phone"
                          autoComplete="tel"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-city">City</Label>
                        <Input
                          id="reg-city"
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                          placeholder="Your city"
                          data-testid="input-reg-city"
                          autoComplete="address-level2"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-email">Email Address *</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                        data-testid="input-reg-email"
                        autoComplete="email"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-password">Password *</Label>
                      <div className="relative">
                        <Input
                          id="reg-password"
                          type={showRegPassword ? "text" : "password"}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          data-testid="input-reg-password"
                          autoComplete="new-password"
                          required
                          minLength={6}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword(!showRegPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-heer-muted hover:text-heer-text transition-colors"
                          data-testid="button-toggle-reg-password"
                        >
                          {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    {regError && (
                      <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-reg-error">
                        {regError}
                      </p>
                    )}

                    <Button type="submit" className="w-full gap-2" disabled={regLoading} data-testid="button-register-submit">
                      <UserPlus className="w-4 h-4" />
                      {regLoading ? "Creating Account..." : "Create Account"}
                    </Button>
                  </form>
                )}
              </TabsContent>

              {/* Mobile OTP Tab */}
              <TabsContent value="otp">
                {otpStep === "phone" ? (
                  <form onSubmit={handleSendOtp} className="space-y-4" data-testid="form-otp-phone">
                    <div className="space-y-1.5">
                      <Label htmlFor="otp-phone">Mobile Number</Label>
                      <div className="flex gap-2">
                        <div className="flex items-center px-3 rounded-md border border-heer-sand bg-heer-cream/50 text-heer-text font-body text-sm">
                          +91
                        </div>
                        <Input
                          id="otp-phone"
                          type="tel"
                          value={otpPhone}
                          onChange={(e) => setOtpPhone(e.target.value)}
                          placeholder="98765 43210"
                          data-testid="input-otp-phone"
                          autoComplete="tel-national"
                          inputMode="numeric"
                          maxLength={14}
                          required
                        />
                      </div>
                      <p className="text-xs text-heer-muted font-body">
                        We'll send a 6-digit code to your WhatsApp.
                      </p>
                    </div>

                    {otpError && (
                      <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-otp-error">
                        {otpError}
                      </p>
                    )}

                    <Button type="submit" className="w-full gap-2" disabled={otpLoading} data-testid="button-otp-send">
                      <MessageCircle className="w-4 h-4" />
                      {otpLoading ? "Sending..." : "Send code on WhatsApp"}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4" data-testid="form-otp-code">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep("phone");
                        setOtpCode("");
                        setOtpError("");
                        setOtpInfo("");
                      }}
                      className="inline-flex items-center gap-1 text-sm text-heer-muted hover:text-heer-text font-body"
                      data-testid="button-otp-back"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Change number
                    </button>

                    {otpInfo && (
                      <p className="text-emerald-700 text-sm font-body bg-emerald-50 px-3 py-2 rounded-lg" data-testid="text-otp-info">
                        {otpInfo}
                      </p>
                    )}

                    <div className="space-y-1.5">
                      <Label htmlFor="otp-code">6-digit code</Label>
                      <Input
                        id="otp-code"
                        type="text"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="123456"
                        data-testid="input-otp-code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                      />
                    </div>

                    {otpError && (
                      <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-otp-verify-error">
                        {otpError}
                      </p>
                    )}

                    <Button type="submit" className="w-full gap-2" disabled={otpLoading} data-testid="button-otp-verify">
                      <LogIn className="w-4 h-4" />
                      {otpLoading ? "Verifying..." : "Verify & Sign In"}
                    </Button>

                    <button
                      type="button"
                      onClick={() => handleSendOtp()}
                      disabled={resendCountdown > 0 || otpLoading}
                      className="w-full text-sm text-heer-terra hover:underline font-body disabled:opacity-50 disabled:hover:no-underline"
                      data-testid="button-otp-resend"
                    >
                      {resendCountdown > 0
                        ? `Resend code in ${resendCountdown}s`
                        : "Resend code"}
                    </button>
                  </form>
                )}
              </TabsContent>
            </Tabs>
          </div>

          <p className="text-center font-body text-xs text-heer-muted mt-4">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>
      </div>

      {/* Forgot password dialog */}
      <Dialog
        open={forgotOpen}
        onOpenChange={(open) => {
          setForgotOpen(open);
          if (!open) {
            setForgotSent(false);
            setForgotError("");
          }
        }}
      >
        <DialogContent className="max-w-sm" data-testid="dialog-forgot-password">
          <DialogHeader>
            <div className="w-12 h-12 rounded-full bg-heer-terra/10 flex items-center justify-center mb-2">
              <KeyRound className="w-5 h-5 text-heer-terra" />
            </div>
            <DialogTitle className="font-heading text-xl text-heer-text">Reset your password</DialogTitle>
            <DialogDescription className="font-body text-sm text-heer-muted">
              {forgotSent
                ? "We've sent a reset link to your email."
                : "Enter your account email and we'll send you a secure link to choose a new password."}
            </DialogDescription>
          </DialogHeader>
          {forgotSent ? (
            <div className="space-y-3">
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <p className="font-body text-xs text-emerald-800 leading-relaxed">
                  Check <span className="font-medium break-all">{forgotEmail}</span> for the reset link. It may take a minute — also check your spam folder.
                </p>
              </div>
              <DialogFooter>
                <Button
                  className="w-full"
                  onClick={() => setForgotOpen(false)}
                  data-testid="button-forgot-close"
                >
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-3" data-testid="form-forgot-password">
              <div className="space-y-1.5">
                <Label htmlFor="forgot-email">Email Address</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  data-testid="input-forgot-email"
                />
              </div>
              {forgotError && (
                <p className="text-red-600 text-sm font-body bg-red-50 px-3 py-2 rounded-lg" data-testid="text-forgot-error">
                  {forgotError}
                </p>
              )}
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setForgotOpen(false)} data-testid="button-forgot-cancel">
                  Cancel
                </Button>
                <Button type="submit" disabled={forgotLoading} className="gap-2" data-testid="button-forgot-submit">
                  {forgotLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {forgotLoading ? "Sending…" : "Send reset link"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
