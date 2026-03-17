import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const supabaseAnon = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    // Verify caller is admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseAnon.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Not authenticated");

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admin access required");

    const { action, ...params } = await req.json();

    switch (action) {
      case "create_user": {
        const { email, password, name, planType, status, enrollCourseIds } = params;
        if (!email || !password) throw new Error("Email and password required");

        const normalizedEmail = email.trim().toLowerCase();
        const resolvedName = name || normalizedEmail.split("@")[0];
        const resolvedPlanType = planType || "mensal";
        const resolvedStatus = status || "aprovado";

        const calcExp = (pt: string): string | null => {
          const now = new Date();
          if (pt === "mensal") now.setMonth(now.getMonth() + 1);
          else if (pt === "semestral") now.setMonth(now.getMonth() + 6);
          else if (pt === "anual") now.setFullYear(now.getFullYear() + 1);
          else return null;
          return now.toISOString();
        };

        // Try to create user; handle "already exists" gracefully
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password,
          email_confirm: true,
          user_metadata: { name: resolvedName },
        });

        if (createError) {
          // If user already exists, find and update them instead
          if (createError.message?.includes("already been registered")) {
            const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
            const existingUser = users?.find(u => u.email?.toLowerCase() === normalizedEmail);
            if (!existingUser) throw new Error("Usuário existe no auth mas não foi encontrado");

            // Update password and profile
            await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
              password,
              email_confirm: true,
              user_metadata: { name: resolvedName },
            });

            const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
              id: existingUser.id,
              email: normalizedEmail,
              name: resolvedName,
              plan_type: resolvedPlanType,
              plan_expires_at: calcExp(resolvedPlanType),
              status: resolvedStatus,
              active: resolvedStatus === "aprovado",
            }, { onConflict: "id" });
            if (profileError) throw new Error(profileError.message);

            if (enrollCourseIds?.length > 0) {
              for (const courseId of enrollCourseIds) {
                await supabaseAdmin.from("enrollments").upsert(
                  { user_id: existingUser.id, course_id: courseId },
                  { onConflict: "user_id,course_id", ignoreDuplicates: true }
                );
              }
            }

            return new Response(JSON.stringify({ success: true, userId: existingUser.id, updated: true }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          throw new Error(createError.message);
        }

        const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
          id: newUser.user!.id,
          email: normalizedEmail,
          name: resolvedName,
          plan_type: resolvedPlanType,
          plan_expires_at: calcExp(resolvedPlanType),
          status: resolvedStatus,
          active: resolvedStatus === "aprovado",
        }, { onConflict: "id" });

        if (profileError) throw new Error(profileError.message);

        if (enrollCourseIds?.length > 0) {
          for (const courseId of enrollCourseIds) {
            await supabaseAdmin.from("enrollments").upsert(
              { user_id: newUser.user!.id, course_id: courseId },
              { onConflict: "user_id,course_id", ignoreDuplicates: true }
            );
          }
        }

        return new Response(JSON.stringify({ success: true, userId: newUser.user!.id }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "reset_password": {
        const { email } = params;
        if (!email) throw new Error("Email required");

        const siteUrl = "https://criartecomproposito.com.br";

        const { error } = await supabaseAdmin.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          { redirectTo: `${siteUrl}/reset-password` }
        );
        if (error) throw new Error(error.message);

        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "delete_users": {
        const { userIds } = params;
        if (!userIds?.length) throw new Error("userIds required");

        const results = { deleted: 0, errors: [] as string[] };
        for (const uid of userIds) {
          try {
            const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
            if (error) results.errors.push(`${uid}: ${error.message}`);
            else results.deleted++;
          } catch (e: any) {
            results.errors.push(`${uid}: ${e.message}`);
          }
        }

        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "bulk_update": {
        const { userIds, updates } = params;
        if (!userIds?.length || !updates) throw new Error("userIds and updates required");

        const results = { updated: 0, errors: [] as string[] };
        for (const uid of userIds) {
          const { error } = await supabaseAdmin.from("profiles").update(updates).eq("id", uid);
          if (error) results.errors.push(`${uid}: ${error.message}`);
          else results.updated++;
        }

        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "bulk_enroll": {
        const { userIds, courseId, remove } = params;
        if (!userIds?.length || !courseId) throw new Error("userIds and courseId required");

        const results = { success: 0, errors: [] as string[] };
        for (const uid of userIds) {
          if (remove) {
            const { error } = await supabaseAdmin.from("enrollments")
              .delete().eq("user_id", uid).eq("course_id", courseId);
            if (error) results.errors.push(`${uid}: ${error.message}`);
            else results.success++;
          } else {
            const { error } = await supabaseAdmin.from("enrollments")
              .upsert({ user_id: uid, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
            if (error) results.errors.push(`${uid}: ${error.message}`);
            else results.success++;
          }
        }

        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
