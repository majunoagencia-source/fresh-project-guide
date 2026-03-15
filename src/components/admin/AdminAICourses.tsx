import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Bot, Send, Loader2 } from "lucide-react";

interface LogEntry {
  id: number;
  command: string;
  result: string;
  timestamp: string;
}

const AdminAICourses = () => {
  const [prompt, setPrompt] = useState("");
  const [processing, setProcessing] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const execute = async () => {
    if (!prompt.trim()) return;
    setProcessing(true);
    const cmd = prompt.trim().toLowerCase();
    let result = "";

    try {
      if (cmd.startsWith("criar curso")) {
        const title = prompt.replace(/criar curso/i, "").trim();
        if (!title) {
          result = "❌ Informe o título do curso. Ex: Criar curso Canva na Prática";
        } else {
          const { data: courses } = await supabase.from("courses").select("id");
          const position = courses?.length || 0;
          const { data, error } = await supabase
            .from("courses")
            .insert({ title, position })
            .select("id, title")
            .single();
          if (error) throw error;
          result = `✅ Curso "${data.title}" criado com sucesso! (ID: ${data.id})`;
        }
      } else if (cmd.startsWith("criar módulo") || cmd.startsWith("criar modulo")) {
        // "criar módulo [título] no curso [nome_curso]"
        const match = prompt.match(/criar m[oó]dulo\s+(.+?)\s+(?:no|do) curso\s+(.+)/i);
        if (!match) {
          result = "❌ Formato: Criar módulo [título] no curso [nome do curso]";
        } else {
          const [, modTitle, courseName] = match;
          const { data: course } = await supabase.from("courses").select("id").ilike("title", `%${courseName.trim()}%`).limit(1).single();
          if (!course) {
            result = `❌ Curso "${courseName.trim()}" não encontrado.`;
          } else {
            const { data: mods } = await supabase.from("course_modules").select("id").eq("course_id", course.id);
            await supabase.from("course_modules").insert({ title: modTitle.trim(), course_id: course.id, sort_order: mods?.length || 0 });
            result = `✅ Módulo "${modTitle.trim()}" criado no curso.`;
          }
        }
      } else if (cmd.startsWith("criar aula")) {
        const match = prompt.match(/criar aula\s+(.+?)(?:\s+(?:no|do) m[oó]dulo\s+(.+))?$/i);
        if (!match || !match[2]) {
          result = "❌ Formato: Criar aula [título] no módulo [nome do módulo]";
        } else {
          const [, lessonTitle, modName] = match;
          const { data: mod } = await supabase.from("course_modules").select("id, course_id").ilike("title", `%${modName.trim()}%`).limit(1).single();
          if (!mod) {
            result = `❌ Módulo "${modName.trim()}" não encontrado.`;
          } else {
            const { data: existingLessons } = await supabase.from("lessons").select("id").eq("module_id", mod.id);
            await supabase.from("lessons").insert({
              title: lessonTitle.trim(),
              module_id: mod.id,
              course_id: mod.course_id,
              position: existingLessons?.length || 0,
            });
            result = `✅ Aula "${lessonTitle.trim()}" criada no módulo.`;
          }
        }
      } else {
        result = "🤖 Comandos disponíveis:\n• Criar curso [título]\n• Criar módulo [título] no curso [nome]\n• Criar aula [título] no módulo [nome]";
      }
    } catch (e) {
      result = `❌ Erro: ${e instanceof Error ? e.message : "Erro desconhecido"}`;
    }

    setLogs((prev) => [
      { id: Date.now(), command: prompt.trim(), result, timestamp: new Date().toLocaleTimeString() },
      ...prev,
    ]);
    setPrompt("");
    setProcessing(false);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Bot className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">Assistente IA — Cursos</h1>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          Comandos: "Criar curso Canva na Prática", "Criar módulo Introdução no curso Canva", "Criar aula Bem-vindo no módulo Introdução"
        </p>
        <div className="flex gap-2">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Digite um comando..."
            className="min-h-[60px] bg-muted/30 border-border"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); execute(); } }}
          />
          <Button onClick={execute} disabled={processing || !prompt.trim()} className="shrink-0 h-auto">
            {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {logs.map((log) => (
          <div key={log.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-primary font-medium">Comando</p>
              <span className="text-xs text-muted-foreground">{log.timestamp}</span>
            </div>
            <p className="text-sm text-foreground">{log.command}</p>
            <div className="border-t border-border pt-2">
              <p className="text-xs text-muted-foreground font-medium mb-1">Resultado</p>
              <pre className="text-sm text-foreground whitespace-pre-wrap">{log.result}</pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminAICourses;
