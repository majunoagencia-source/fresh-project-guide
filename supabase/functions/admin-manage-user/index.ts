import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MANUAL_SUBSCRIPTION_SOURCE = "admin_manual";

const buildManualProfileUpdates = (
  updates: Record<string, unknown>,
  currentPlanType?: string | null,
) => {
  const normalizedUpdates = { ...updates };

  // Mensal foi descontinuado para NOVOS planos.
  // Legados (currentPlanType === "mensal") podem ser preservados:
  // se vier plan_type="mensal" e o atual também é "mensal", tratar como no-op (remove do payload).
  if (normalizedUpdates.plan_type === "mensal") {
    if (currentPlanType === "mensal") {
      delete normalizedUpdates.plan_type;
    } else {
      throw new Error("O plano mensal foi descontinuado. Use 'semestral' ou 'anual'.");
    }
  }

  const touchesSubscription = ["plan_type", "plan_expires_at", "status", "active"].some(
    (field) => field in normalizedUpdates,
  );

  if (touchesSubscription) {
    normalizedUpdates.subscription_override = true;
    normalizedUpdates.subscription_source = MANUAL_SUBSCRIPTION_SOURCE;
  }

  return normalizedUpdates;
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
        const resolvedPlanType = planType || "semestral";
        const resolvedStatus = status || "aprovado";

        if (resolvedPlanType === "mensal") {
          throw new Error("O plano mensal foi descontinuado. Use 'semestral', 'anual' ou 'free'.");
        }
        if (!["semestral", "anual", "free"].includes(resolvedPlanType)) {
          throw new Error(`Tipo de plano inválido: ${resolvedPlanType}. Use 'semestral', 'anual' ou 'free'.`);
        }

        const calcExp = (pt: string): string | null => {
          const now = new Date();
          if (pt === "semestral") now.setMonth(now.getMonth() + 6);
          else if (pt === "anual") now.setFullYear(now.getFullYear() + 1);
          else return null; // 'free' = no expiration
          const yyyy = now.getFullYear();
          const mm = String(now.getMonth() + 1).padStart(2, "0");
          const dd = String(now.getDate()).padStart(2, "0");
          return `${yyyy}-${mm}-${dd}T12:00:00.000Z`;
        };

        // 'free' = sem assinatura, sem data, sem override.
        // Para acesso temporário manual, usar Cortesia (semestral/anual + data + override) via update_user.
        const isFree = resolvedPlanType === "free";
        const basePayload = {
          email: normalizedEmail,
          name: resolvedName,
          plan_type: resolvedPlanType,
          plan_expires_at: isFree ? null : calcExp(resolvedPlanType),
          status: resolvedStatus,
          active: resolvedStatus === "aprovado",
        };
        const profilePayload = isFree ? basePayload : buildManualProfileUpdates(basePayload);

        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password,
          email_confirm: true,
          user_metadata: { name: resolvedName },
        });

        if (createError) {
          if (createError.message?.includes("already been registered")) {
            const {
              data: { users },
            } = await supabaseAdmin.auth.admin.listUsers();
            const existingUser = users?.find((u) => u.email?.toLowerCase() === normalizedEmail);
            if (!existingUser) throw new Error("Usuário existe no auth mas não foi encontrado");

            await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
              password,
              email_confirm: true,
              user_metadata: { name: resolvedName },
            });

            const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
              {
                id: existingUser.id,
                ...profilePayload,
              },
              { onConflict: "id" }
            );
            if (profileError) throw new Error(profileError.message);

            if (enrollCourseIds?.length > 0) {
              for (const courseId of enrollCourseIds) {
                await supabaseAdmin.from("enrollments").upsert(
                  { user_id: existingUser.id, course_id: courseId },
                  { onConflict: "user_id,course_id", ignoreDuplicates: true }
                );
                await supabaseAdmin.from("course_purchases").upsert(
                  { user_id: existingUser.id, course_id: courseId, lifetime: true, purchase_type: "admin" },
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

        const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
          {
            id: newUser.user!.id,
            ...profilePayload,
          },
          { onConflict: "id" }
        );

        if (profileError) throw new Error(profileError.message);

        if (enrollCourseIds?.length > 0) {
          for (const courseId of enrollCourseIds) {
            await supabaseAdmin.from("enrollments").upsert(
              { user_id: newUser.user!.id, course_id: courseId },
              { onConflict: "user_id,course_id", ignoreDuplicates: true }
            );
            await supabaseAdmin.from("course_purchases").upsert(
              { user_id: newUser.user!.id, course_id: courseId, lifetime: true, purchase_type: "admin" },
              { onConflict: "user_id,course_id", ignoreDuplicates: true }
            );
          }
        }

        return new Response(JSON.stringify({ success: true, userId: newUser.user!.id }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "update_user": {
        const { userId, updates } = params;
        if (!userId || !updates) throw new Error("userId and updates required");

        // Look up current plan_type so we can preserve legacy "mensal"
        const { data: currentProfile } = await supabaseAdmin
          .from("profiles")
          .select("plan_type")
          .eq("id", userId)
          .single();

        const normalizedUpdates = buildManualProfileUpdates(updates, currentProfile?.plan_type);
        const { data: profile, error } = await supabaseAdmin
          .from("profiles")
          .update(normalizedUpdates)
          .eq("id", userId)
          .select("id, name, email, phone, status, active, plan_type, plan_expires_at, created_at")
          .single();

        if (error) throw new Error(error.message);

        return new Response(JSON.stringify({ success: true, profile }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }


      case "reset_password": {
        const { email } = params;
        if (!email) throw new Error("Email required");

        const siteUrl = "https://criartecomproposito.com.br";

        const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: `${siteUrl}/reset-password`,
        });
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
          try {
            // Look up current plan_type por usuário para preservar mensais legados
            const { data: current } = await supabaseAdmin
              .from("profiles")
              .select("plan_type")
              .eq("id", uid)
              .single();
            const normalizedUpdates = buildManualProfileUpdates(updates, current?.plan_type);
            const { error } = await supabaseAdmin.from("profiles").update(normalizedUpdates).eq("id", uid);
            if (error) results.errors.push(`${uid}: ${error.message}`);
            else results.updated++;
          } catch (e: any) {
            results.errors.push(`${uid}: ${e.message}`);
          }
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
            const { error: e1 } = await supabaseAdmin.from("enrollments").delete().eq("user_id", uid).eq("course_id", courseId);
            const { error: e2 } = await supabaseAdmin.from("course_purchases").delete().eq("user_id", uid).eq("course_id", courseId);
            const err = e1 || e2;
            if (err) results.errors.push(`${uid}: ${err.message}`);
            else results.success++;
          } else {
            const { error: e1 } = await supabaseAdmin
              .from("enrollments")
              .upsert({ user_id: uid, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
            const { error: e2 } = await supabaseAdmin
              .from("course_purchases")
              .upsert(
                { user_id: uid, course_id: courseId, lifetime: true, purchase_type: "admin" },
                { onConflict: "user_id,course_id", ignoreDuplicates: true }
              );
            const err = e1 || e2;
            if (err) results.errors.push(`${uid}: ${err.message}`);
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
    const stack = error instanceof Error ? error.stack : undefined;
    console.error("[admin-manage-user] error:", msg, stack);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});