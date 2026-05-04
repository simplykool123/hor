import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  ShoppingBag,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ADMIN_ROLES = ["admin", "staff"];

interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}

export default function AdminSettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [setting, setSetting] = useState<SettingRow | null>(null);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // The website's AuthContext profile is a customers row (no role). For the
  // admin gate we look up user_profiles by email separately.
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [roleChecking, setRoleChecking] = useState(true);
  const isAdmin = !!adminRole && ADMIN_ROLES.includes(adminRole);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login", { state: { from: "/admin/settings" } });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user?.email) {
      setAdminRole(null);
      setRoleChecking(false);
      return;
    }
    setRoleChecking(true);
    let cancelled = false;
    supabase
      .from("user_profiles")
      .select("role")
      .eq("email", user.email)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setAdminRole((data as { role?: string } | null)?.role ?? null);
        setRoleChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  async function loadSetting() {
    setFetching(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("settings")
      .select("key, value, updated_at")
      .eq("key", "shopping_mode")
      .maybeSingle() as { data: SettingRow | null; error: { message?: string } | null };
    if (err) {
      setError(err.message ?? "Failed to load shopping mode setting.");
    } else {
      setSetting(data);
    }
    setFetching(false);
  }

  useEffect(() => {
    if (isAdmin) loadSetting();
  }, [isAdmin]);

  async function setValue(next: "on" | "off") {
    if (!isAdmin) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload = { key: "shopping_mode", value: next, updated_at: new Date().toISOString() };
    const { data, error: err } = await supabase
      .from("settings")
      .upsert(payload, { onConflict: "key" })
      .select()
      .maybeSingle() as { data: SettingRow | null; error: { message?: string; code?: string } | null };

    if (err) {
      const msg = err.message ?? "Update failed.";
      const isPolicyError = /row-level security|permission denied|policy/i.test(msg);
      setError(
        isPolicyError
          ? "Permission denied by Supabase. Make sure the latest section of supabase-migrations.sql (settings_admin_update / settings_admin_insert policies) has been run."
          : msg,
      );
    } else if (data) {
      setSetting(data);
      setSuccess(`Shopping Mode is now ${next.toUpperCase()}.`);
      setTimeout(() => setSuccess(null), 3500);
    }
    setSaving(false);
  }

  if (authLoading || roleChecking) {
    return (
      <Layout>
        <div className="min-h-[50vh] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-heer-terra" />
        </div>
      </Layout>
    );
  }

  if (!user) return null;

  if (!isAdmin) {
    return (
      <Layout>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-amber-500" />
          </div>
          <h1 className="font-heading text-2xl text-heer-text mb-2">Admin access required</h1>
          <p className="font-body text-heer-muted mb-6">
            Your account ({user.email}) doesn't have admin privileges. Please contact a site administrator
            if you believe this is a mistake.
          </p>
          <Button asChild variant="outline" data-testid="button-back-account">
            <Link to="/account">
              <ArrowLeft className="w-4 h-4" /> Back to My Account
            </Link>
          </Button>
        </div>
      </Layout>
    );
  }

  const isOn = setting?.value === "on";

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10" data-testid="page-admin-settings">
        <div className="mb-6">
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 font-accent text-xs text-heer-muted hover:text-heer-terra transition-colors mb-4"
            data-testid="link-back-account"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Account
          </Link>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1">
                Admin
              </p>
              <h1 className="font-heading text-3xl md:text-4xl text-heer-text">Site Settings</h1>
              <p className="font-body text-heer-muted text-sm mt-1">
                Control how customers experience the storefront.
              </p>
            </div>
            <Badge variant="default" className="gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {adminRole}
            </Badge>
          </div>
        </div>

        <div
          className="bg-white border border-heer-sand rounded-2xl p-6 md:p-8 shadow-sm"
          data-testid="card-shopping-mode"
        >
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-heer-terra/10 text-heer-terra flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-heading text-lg text-heer-text">Shopping Mode</h2>
                {fetching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-heer-muted" />
                ) : (
                  <Badge
                    variant={isOn ? "default" : "secondary"}
                    data-testid="badge-shopping-mode-status"
                  >
                    {isOn ? "ON" : "OFF"}
                  </Badge>
                )}
              </div>
              <p className="font-body text-heer-muted text-sm mt-1">
                When ON, product prices are visible to all visitors. When OFF, prices are hidden and
                customers see "Price on Request" instead.
              </p>
              {setting?.updated_at && (
                <p className="font-body text-heer-muted/70 text-[11px] mt-2">
                  Last updated: {new Date(setting.updated_at).toLocaleString("en-IN")}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex gap-3 flex-wrap">
            <Button
              onClick={() => setValue("on")}
              disabled={saving || fetching || isOn}
              className="gap-2"
              data-testid="button-shopping-mode-on"
            >
              {saving && !isOn ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Turn Prices ON
            </Button>
            <Button
              variant="outline"
              onClick={() => setValue("off")}
              disabled={saving || fetching || !isOn}
              className="gap-2"
              data-testid="button-shopping-mode-off"
            >
              {saving && isOn ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
              Hide Prices (OFF)
            </Button>
            <Button
              variant="outline"
              onClick={loadSetting}
              disabled={fetching || saving}
              className="gap-2 ml-auto"
              data-testid="button-refresh-setting"
            >
              <RefreshCw className={`w-4 h-4 ${fetching ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>

          {error && (
            <div
              className="mt-5 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm font-body"
              data-testid="text-admin-error"
            >
              {error}
            </div>
          )}
          {success && (
            <div
              className="mt-5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm font-body"
              data-testid="text-admin-success"
            >
              {success}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-heer-sand/70">
            <p className="font-accent text-[10px] uppercase tracking-wider text-heer-muted mb-1">
              Tip
            </p>
            <p className="font-body text-heer-text/80 text-sm">
              Visitors may see cached values for up to a minute after a change. To force a refresh,
              ask them to reload the page.
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
}
