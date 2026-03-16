import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Bot, Send, Loader2, CheckCircle2, XCircle } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface Course {
  id: string;
  title: string;
}

interface Module {
  id: string;
  title: string;
  course_id: string;
}

interface LogEntry {
  id: number;
  input: string;
  results: string[];
  success: boolean;
  timestamp: string;
}

const AdminAICourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [text, setText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.from("courses").select("id, title").order("position").then(({ data }) => {
      if (data) setCourses(data);
    });
  }, []);

  useEffect(() => {
    if (!selectedCourseId) {
      setModules([]);
      setSelectedModuleId("");
      return;
    }
    supabase
      .from("course_modules")
      .select("id, title, course_id")
      .eq("course_id", selectedCourseId)
      .order("sort_order")
      .then(({ data }) => {
        if (data) setModules(data);
        setSelectedModuleId("");
      });
  }, [selectedCourseId]);

  const handleSubmit = async () => {
    if (!text.trim() || !selectedCourseId || !selectedModuleId) {
      toast.error("Selecione o curso, módulo e cole o texto da aula");
      return;
    }

    setProcessing(true);

    try {
      const { data, error } = await supabase.functions.invoke("ai-parse-lesson", {
        body: {
          text: text.trim(),
          course_id: selectedCourseId,
          module_id: selectedModuleId,
        },
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      setLogs((prev) => [
        {
          id: Date.now(),
          input: text.trim().substring(0, 120) + (text.length > 120 ? "..." : ""),
          results: data.results || [],
          success: true,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);

      toast.success(`${data.count} aula(s) criada(s) com sucesso!`);
      setText("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro desconhecido";
      setLogs((prev) => [
        {
          id: Date.now(),
          input: text.trim().substring(0, 120) + (text.length > 120 ? "..." : ""),
          results: [`❌ ${msg}`],
          success: false,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      toast.error(msg);
    }

    setProcessing(false);
  };

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Bot className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Assistente IA — Aulas</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Cole o texto com título, vídeos e links — a IA organiza e cadastra tudo automaticamente
          </p>
        </div>
      </div>

      {/* Course & Module Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Curso</Label>
          <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
            <SelectTrigger className="bg-card border-border">
              <SelectValue placeholder="Selecione o curso" />
            </SelectTrigger>
            <SelectContent>
              {courses.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Módulo</Label>
          <Select value={selectedModuleId} onValueChange={setSelectedModuleId} disabled={!selectedCourseId}>
            <SelectTrigger className="bg-card border-border">
              <SelectValue placeholder="Selecione o módulo" />
            </SelectTrigger>
            <SelectContent>
              {modules.map((m) => (
                <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Text Input */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <p className="text-xs text-muted-foreground">
          💡 Exemplo: "Aula 1 - Introdução ao Canva. Vídeo: https://youtube.com/watch?v=xxx. Material: https://drive.google.com/file/xxx"
        </p>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Cole aqui o texto com as informações da aula: título, descrição, links de vídeo, links de materiais..."
          className="min-h-[160px] bg-muted/30 border-border text-sm"
          disabled={processing}
        />
        <Button
          onClick={handleSubmit}
          disabled={processing || !text.trim() || !selectedModuleId}
          className="w-full gap-2"
        >
          {processing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processando com IA...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Enviar para IA cadastrar
            </>
          )}
        </Button>
      </div>

      {/* Logs */}
      <div ref={logsRef} className="space-y-3">
        {logs.map((log) => (
          <div
            key={log.id}
            className={`border rounded-xl p-4 space-y-2 ${
              log.success
                ? "bg-primary/5 border-primary/20"
                : "bg-destructive/5 border-destructive/20"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {log.success ? (
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive shrink-0" />
                )}
                <p className="text-xs text-muted-foreground">{log.input}</p>
              </div>
              <span className="text-xs text-muted-foreground shrink-0">{log.timestamp}</span>
            </div>
            <div className="space-y-1 pl-6">
              {log.results.map((r, i) => (
                <p key={i} className="text-sm text-foreground">{r}</p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminAICourses;
