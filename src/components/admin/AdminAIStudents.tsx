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

const updateStudentStatus = async (userId: string, status: "aprovado" | "bloqueado") => {
  const { data, error } = await supabase.functions.invoke("admin-manage-user", {
    body: {
      action: "update_user",
      userId,
      updates: {
        status,
        active: status === "aprovado",
      },
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
};

const AdminAIStudents = () => {
  const [prompt, setPrompt] = useState("");
  const [processing, setProcessing] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const execute = async () => {
    if (!prompt.trim()) return;
    setProcessing(true);
    const cmd = prompt.trim().toLowerCase();
    let result = "";

    try {
      if (cmd.includes("buscar") || cmd.includes("encontrar")) {
        const searchTerm = prompt.replace(/buscar|encontrar|aluno|aluna/gi, "").trim();
        const { data } = await supabase
          .from("profiles")
          .select("id, name, email, status")
          .or(`name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%`)
          .limit(10);
        result = data && data.length > 0
          ? `Encontrados ${data.length} aluno(s):\n${data.map((d) => `• ${d.name} (${d.email}) - ${d.status}`).join("\n")}`
          : "Nenhum aluno encontrado.";
      } else if (cmd.includes("aprovar")) {
        const name = prompt.replace(/aprovar|aluno|aluna/gi, "").trim();
        const { data } = await supabase.from("profiles").select("id, name").ilike("name", `%${name}%`).limit(1).single();
        if (data) {
          await updateStudentStatus(data.id, "aprovado");
          result = `✅ Aluno "${data.name}" aprovado com sucesso.`;
        } else {
          result = `❌ Aluno "${name}" não encontrado.`;
        }
      } else if (cmd.includes("bloquear")) {
        const name = prompt.replace(/bloquear|aluno|aluna/gi, "").trim();
        const { data } = await supabase.from("profiles").select("id, name").ilike("name", `%${name}%`).limit(1).single();
        if (data) {
          await updateStudentStatus(data.id, "bloqueado");
          result = `🚫 Aluno "${data.name}" bloqueado.`;
        } else {
          result = `❌ Aluno "${name}" não encontrado.`;
        }
      } else if (cmd.includes("liberar") && cmd.includes("curso")) {
        result = "⚠️ Para liberar cursos, use o botão 'Cursos' na lista de alunos. Comando de IA em desenvolvimento.";
      } else {
        result = "🤖 Comandos disponíveis:\n• Buscar [nome/email]\n• Aprovar [nome]\n• Bloquear [nome]\n• Liberar curso para [nome]";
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
        <h1 className="text-2xl font-bold text-foreground">Assistente IA — Alunos</h1>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          Comandos: "Buscar João", "Aprovar Maria", "Bloquear aluno Pedro"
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

      {/* Log */}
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

export default AdminAIStudents;
