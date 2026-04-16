import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify caller is admin
    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { course_id } = await req.json();
    if (!course_id) {
      return new Response(JSON.stringify({ error: "course_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch all active members: status='aprovado', active=true, paid plan, not expired
    const now = new Date().toISOString();
    const { data: activeProfiles, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("status", "aprovado")
      .eq("active", true)
      .in("plan_type", ["mensal", "semestral", "anual"])
      .gte("plan_expires_at", now);

    if (profilesError) {
      return new Response(JSON.stringify({ error: profilesError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!activeProfiles || activeProfiles.length === 0) {
      return new Response(JSON.stringify({ enrolled: 0, skipped: 0, total_active: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get existing purchases for this course to avoid duplicates
    const { data: existingPurchases } = await supabaseAdmin
      .from("course_purchases")
      .select("user_id")
      .eq("course_id", course_id);

    const existingUserIds = new Set((existingPurchases || []).map((p) => p.user_id));

    // Filter out users who already have a purchase
    const newEnrollments = activeProfiles
      .filter((p) => !existingUserIds.has(p.id))
      .map((p) => ({
        user_id: p.id,
        course_id,
        lifetime: true,
        purchase_type: "auto-enroll",
      }));

    const skipped = activeProfiles.length - newEnrollments.length;

    if (newEnrollments.length > 0) {
      // Insert in batches of 500
      const batchSize = 500;
      for (let i = 0; i < newEnrollments.length; i += batchSize) {
        const batch = newEnrollments.slice(i, i + batchSize);
        const { error: insertError } = await supabaseAdmin
          .from("course_purchases")
          .insert(batch);
        if (insertError) {
          return new Response(
            JSON.stringify({ error: insertError.message, enrolled_so_far: i }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    console.log(
      `Auto-enroll: course=${course_id}, total_active=${activeProfiles.length}, enrolled=${newEnrollments.length}, skipped=${skipped}`
    );

    return new Response(
      JSON.stringify({
        enrolled: newEnrollments.length,
        skipped,
        total_active: activeProfiles.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
