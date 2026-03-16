import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { text, course_id, module_id } = await req.json();

    if (!text || !course_id || !module_id) {
      return new Response(
        JSON.stringify({ error: "Campos obrigatórios: text, course_id, module_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use AI to extract structured lesson data from free text
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `Você é um assistente que extrai informações de aulas a partir de texto livre.
O usuário vai colar um texto contendo informações sobre uma ou mais aulas.
Extraia as seguintes informações para CADA aula encontrada no texto:
- title: título da aula
- description: descrição/conteúdo da aula (pode ser null)
- video_url: primeira URL de vídeo (YouTube, Vimeo, etc.) - string vazia se não houver
- video_url_2: segunda URL de vídeo - string vazia se não houver
- video_url_3: terceira URL de vídeo - string vazia se não houver
- cover_image: URL de imagem de capa (se houver, senão null)
- materials: array de objetos {name, url} para arquivos/materiais/links de download

IMPORTANTE: 
- URLs do YouTube podem estar em vários formatos: youtube.com/watch?v=, youtu.be/, youtube.com/embed/
- Links do Google Drive, Dropbox, etc. são materiais de apoio
- Se o texto mencionar apenas uma aula, retorne um array com um elemento
- Se houver múltiplas aulas, retorne todas em ordem`,
          },
          { role: "user", content: text },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "create_lessons",
              description: "Cria as aulas extraídas do texto",
              parameters: {
                type: "object",
                properties: {
                  lessons: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        description: { type: "string" },
                        video_url: { type: "string" },
                        video_url_2: { type: "string" },
                        video_url_3: { type: "string" },
                        cover_image: { type: "string" },
                        materials: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              name: { type: "string" },
                              url: { type: "string" },
                            },
                            required: ["name", "url"],
                          },
                        },
                      },
                      required: ["title"],
                    },
                  },
                },
                required: ["lessons"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "create_lessons" } },
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido, tente novamente em instantes." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Adicione créditos ao workspace." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errText);
      throw new Error("Erro ao processar com IA");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall) {
      throw new Error("IA não retornou dados estruturados");
    }

    const parsed = JSON.parse(toolCall.function.arguments);
    const lessons = parsed.lessons;

    if (!lessons || lessons.length === 0) {
      return new Response(
        JSON.stringify({ error: "Não foi possível identificar aulas no texto fornecido." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get current lesson count for position
    const { data: existingLessons } = await supabase
      .from("lessons")
      .select("id")
      .eq("module_id", module_id);

    let startPosition = existingLessons?.length || 0;
    const results: string[] = [];

    for (const lesson of lessons) {
      const { data: inserted, error: insertError } = await supabase
        .from("lessons")
        .insert({
          title: lesson.title,
          description: lesson.description || null,
          video_url: lesson.video_url || "",
          video_url_2: lesson.video_url_2 || "",
          video_url_3: lesson.video_url_3 || "",
          cover_image: lesson.cover_image || null,
          module_id,
          course_id,
          position: startPosition++,
        })
        .select("id, title")
        .single();

      if (insertError) {
        console.error("Insert error:", insertError);
        results.push(`❌ Erro ao criar "${lesson.title}": ${insertError.message}`);
        continue;
      }

      // Insert materials if any
      if (lesson.materials && lesson.materials.length > 0) {
        const materialsToInsert = lesson.materials
          .filter((m: any) => m.url)
          .map((m: any) => ({
            lesson_id: inserted.id,
            file_name: m.name || "Material",
            file_url: m.url,
          }));

        if (materialsToInsert.length > 0) {
          const { error: matError } = await supabase
            .from("lesson_materials")
            .insert(materialsToInsert);
          if (matError) {
            console.error("Material insert error:", matError);
          }
        }
      }

      const extras: string[] = [];
      if (lesson.video_url) extras.push("🎬 1 vídeo");
      if (lesson.video_url_2) extras.push("🎬 2 vídeos");
      if (lesson.video_url_3) extras.push("🎬 3 vídeos");
      if (lesson.materials?.length) extras.push(`📎 ${lesson.materials.length} material(is)`);

      results.push(`✅ "${inserted.title}" criada ${extras.length ? `(${extras.join(", ")})` : ""}`);
    }

    return new Response(
      JSON.stringify({ success: true, results, count: lessons.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
