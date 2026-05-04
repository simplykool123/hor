import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase, Database } from "@/lib/supabase";

// The website's "profile" IS a customers-table record. user_profiles is for
// ERP staff/admin only — website customers live in `customers`, linked by email.
export type CustomerProfile = Database["public"]["Tables"]["customers"]["Row"];

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: CustomerProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchProfile(email: string) {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setProfile(null);
      return;
    }
    // Case-insensitive email match. ERP data has many customers with empty-string
    // emails ("" not NULL), so an exact "eq" lookup is fine — empty rows simply
    // don't match a real signed-in user's email.
    const { data } = await supabase
      .from("customers")
      .select("*")
      .ilike("email", trimmed)
      .limit(1)
      .maybeSingle() as { data: CustomerProfile | null; error: unknown };
    setProfile(data ?? null);
  }

  async function refreshProfile() {
    const email = session?.user?.email;
    if (email) await fetchProfile(email);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user?.email) fetchProfile(s.user.email);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s?.user?.email) {
        fetchProfile(s.user.email);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, profile, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
