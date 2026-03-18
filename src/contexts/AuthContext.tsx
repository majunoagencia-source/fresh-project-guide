import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface Profile {
  id: string;
  name: string;
  status: string;
  active: boolean;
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

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const resetAuthState = useCallback(() => {
    if (!mountedRef.current) return;
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsAdmin(false);
    setIsSubscribed(false);
    setLoading(false);
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, name, status, active, avatar_url, plan_type, plan_expires_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }

    return (data as Profile | null) ?? null;
  }, []);

  const checkAdmin = useCallback(async (userId: string) => {
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });

    if (error) {
      console.error("Error checking admin role:", error);
      return false;
    }

    return !!data;
  }, []);

  const hydrateSession = useCallback(async (nextSession: Session | null, showLoader = true) => {
    const requestId = ++requestIdRef.current;

    if (!nextSession?.user) {
      resetAuthState();
      return;
    }

    if (!mountedRef.current) return;

    setSession(nextSession);
    setUser(nextSession.user);
    if (showLoader) setLoading(true);

    try {
      const [nextProfile, nextIsAdmin] = await Promise.all([
        fetchProfile(nextSession.user.id),
        checkAdmin(nextSession.user.id),
      ]);

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      setProfile(nextProfile);
      setIsAdmin(nextIsAdmin);
      setIsSubscribed(Boolean(nextProfile?.plan_type && nextProfile.plan_type !== "free"));
    } catch (error) {
      console.error("Error hydrating session:", error);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setProfile(null);
      setIsAdmin(false);
      setIsSubscribed(false);
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [checkAdmin, fetchProfile, resetAuthState]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const nextProfile = await fetchProfile(user.id);
    if (!mountedRef.current) return;
    setProfile(nextProfile);
    setIsSubscribed(Boolean(nextProfile?.plan_type && nextProfile.plan_type !== "free"));
  }, [fetchProfile, user]);

  const checkSubscription = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (error) throw error;

      const subscribed = !!data?.subscribed;
      if (!mountedRef.current) return;

      setIsSubscribed(subscribed);
      if (subscribed) {
        await refreshProfile();
      }
    } catch (err) {
      console.error("Error checking subscription:", err);
    }
  }, [refreshProfile, user]);

  useEffect(() => {
    mountedRef.current = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void hydrateSession(nextSession);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session: nextSession } }) => {
        void hydrateSession(nextSession, false);
      })
      .catch((error) => {
        console.error("Error getting current session:", error);
        resetAuthState();
      });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [hydrateSession, resetAuthState]);

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Erro ao sair da conta:", error);
    } finally {
      resetAuthState();
      window.location.replace("/login");
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, isAdmin, loading, isSubscribed, signOut, refreshProfile, checkSubscription }}>
      {children}
    </AuthContext.Provider>
  );
};
