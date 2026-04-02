import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { CoursePurchase } from "@/lib/access";

export const useCoursePurchases = () => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [purchases, setPurchases] = useState<CoursePurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const fetchedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setPurchases([]);
      setLoading(false);
      fetchedForRef.current = null;
      return;
    }

    // Avoid re-fetching if we already fetched for this user
    if (fetchedForRef.current === userId) {
      return;
    }

    let cancelled = false;

    const doFetch = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("course_purchases")
        .select("course_id, lifetime, expires_at")
        .eq("user_id", userId);

      if (!cancelled) {
        if (!error && data) {
          setPurchases(data as CoursePurchase[]);
        }
        fetchedForRef.current = userId;
        setLoading(false);
      }
    };

    void doFetch();
    return () => { cancelled = true; };
  }, [userId]);

  return { purchases, loading };
};
