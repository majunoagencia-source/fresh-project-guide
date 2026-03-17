import React, { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface Profile {
  id: string;
  name: string;
  status: string;
  avatar_url: string | null;
  plan_type: string;
  plan_expires_at: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
  isSubscribed: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  checkSubscription: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  isAdmin: false,
  loading: true,
  isSubscribed: false,
  signOut: async () => {},
  refreshProfile: async () => {},
  checkSubscription: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("id, name, status, avatar_url, plan_type, plan_expires_at")
      .eq("id", userId)
      .single();
    setProfile(data as Profile | null);
  };

  const checkAdmin = async (userId: string) => {
    const { data } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    setIsAdmin(!!data);
  };

  const checkSubscription = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (!error && data) {
        setIsSubscribed(!!data.subscribed);
        if (data.subscribed) {
          // Refresh profile since check-subscription updates it
          if (user) await fetchProfile(user.id);
        }
      }
    } catch (err) {
      console.error("Error checking subscription:", err);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    let initialLoadDone = false;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          // Only re-fetch on subsequent events (not initial load, handled by getSession)
          if (initialLoadDone) {
            setLoading(true);
            await fetchProfile(session.user.id);
            await checkAdmin(session.user.id);
            setLoading(false);
          }
        } else {
          setProfile(null);
          setIsAdmin(false);
          setIsSubscribed(false);
          setLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        setLoading(false);
        initialLoadDone = true;
        return;
      }
      setSession(session);
      setUser(session.user);
      Promise.all([
        fetchProfile(session.user.id),
        checkAdmin(session.user.id),
      ]).then(() => {
        setLoading(false);
        initialLoadDone = true;
      });
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Erro ao sair da conta:", error);
    } finally {
      setUser(null);
      setSession(null);
      setProfile(null);
      setIsAdmin(false);
      setIsSubscribed(false);
      window.location.replace("/login");
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, isAdmin, loading, isSubscribed, signOut, refreshProfile, checkSubscription }}>
      {children}
    </AuthContext.Provider>
  );
};
