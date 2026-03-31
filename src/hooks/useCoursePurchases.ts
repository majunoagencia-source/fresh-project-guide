import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { CoursePurchase } from "@/lib/access";

export const useCoursePurchases = () => {
  const { user } = useAuth();
  const [purchases, setPurchases] = useState<CoursePurchase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setPurchases([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetch = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("course_purchases")
        .select("course_id, lifetime, expires_at")
        .eq("user_id", user.id);

      if (!cancelled) {
        if (!error && data) {
          setPurchases(data as CoursePurchase[]);
        }
        setLoading(false);
      }
    };

    void fetch();
    return () => { cancelled = true; };
  }, [user]);

  return { purchases, loading };
};
