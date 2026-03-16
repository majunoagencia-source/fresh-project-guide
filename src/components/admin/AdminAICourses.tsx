import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Bot, Send, Loader2, Plus, Trash2, Pencil, Search, Video, FileText, X,
} from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Course {
  id: string;
  title: string;
}

interface Module {
  id: string;
  title: string;
  course_id: string;
}

interface LessonForm {
  title: string;
  description: string;
  video_url: string;
  video_url_2: string;
  video_url_3: string;
  material_links: { name: string; url: string }[];
}

interface ExistingLesson {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  video_url_2: string;
  video_url_3: string;
  module_id: string | null;
  course_id: string;
  position: number;
}

const emptyForm: LessonForm = {
  title: "",
  description: "",
  video_url: "",
  video_url_2: "",
  video_url_3: "",
  material_links: [],
};

const AdminAICourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [form, setForm] = useState<LessonForm>({ ...emptyForm });
  const [processing, setProcessing] = useState(false);
  const [logs, setLogs] = useState<{ id: number; text: string; type: "success" | "error" }[]>([]);

  // Edit mode
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [existingLessons, setExistingLessons] = useState<ExistingLesson[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showLessonPicker, setShowLessonPicker] = useState(false);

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

  // Load lessons for the selected module (for editing)
  useEffect(() => {
    if (!selectedModuleId) {
      setExistingLessons([]);
      return;
    }
    supabase
      .from("lessons")
      .select("id, title, description, video_url, video_url_2, video_url_3, module_id, course_id, position")
      .eq("module_id", selectedModuleId)
      .order("position")
      .then(({ data }) => {
        if (data) setExistingLessons(data);
      });
  }, [selectedModuleId]);

  const addLog = (text: string, type: "success" | "error") => {
    setLogs((prev) => [{ id: Date.now(), text, type }, ...prev]);
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setEditingLessonId(null);
  };

  const loadLessonForEdit = async (lesson: ExistingLesson) => {
    // Load materials for this lesson
    const { data: materials } = await supabase
      .from("lesson_materials")
      .select("file_name, file_url")
      .eq("lesson_id", lesson.id);

    setForm({
      title: lesson.title,
      description: lesson.description || "",
      video_url: lesson.video_url || "",
      video_url_2: lesson.video_url_2 || "",
      video_url_3: lesson.video_url_3 || "",
      material_links: materials?.map((m) => ({ name: m.file_name, url: m.file_url })) || [],
    });
    setEditingLessonId(lesson.id);
    setShowLessonPicker(false);
    toast.info(`Editando aula: ${lesson.title}`);
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      toast.error("Informe o título da aula");
      return;
    }
    if (!selectedCourseId || !selectedModuleId) {
      toast.error("Selecione o curso e o módulo");
      return;
    }

    setProcessing(true);

    try {
      if (editingLessonId) {
        // UPDATE existing lesson
        const { error } = await supabase
          .from("lessons")
          .update({
            title: form.title.trim(),
            description: form.description.trim() || null,
            video_url: form.video_url.trim(),
            video_url_2: form.video_url_2.trim(),
            video_url_3: form.video_url_3.trim(),
          })
          .eq("id", editingLessonId);

        if (error) throw error;

        // Update materials: delete old ones, insert new ones
        await supabase.from("lesson_materials").delete().eq("lesson_id", editingLessonId);
        if (form.material_links.length > 0) {
          const materialsToInsert = form.material_links
            .filter((m) => m.url.trim())
            .map((m) => ({
              lesson_id: editingLessonId,
              file_name: m.name.trim() || "Material",
              file_url: m.url.trim(),
            }));
          if (materialsToInsert.length > 0) {
            await supabase.from("lesson_materials").insert(materialsToInsert);
          }
        }

        addLog(`✅ Aula "${form.title}" atualizada com sucesso!`, "success");
        toast.success("Aula atualizada!");
      } else {
        // CREATE new lesson
        const position = existingLessons.length;
        const { data, error } = await supabase
          .from("lessons")
          .insert({
            title: form.title.trim(),
            description: form.description.trim() || null,
            video_url: form.video_url.trim(),
            video_url_2: form.video_url_2.trim(),
            video_url_3: form.video_url_3.trim(),
            module_id: selectedModuleId,
            course_id: selectedCourseId,
            position,
          })
          .select("id")
          .single();

        if (error) throw error;

        // Insert materials
        if (form.material_links.length > 0) {
          const materialsToInsert = form.material_links
            .filter((m) => m.url.trim())
            .map((m) => ({
              lesson_id: data.id,
              file_name: m.name.trim() || "Material",
              file_url: m.url.trim(),
            }));
          if (materialsToInsert.length > 0) {
            await supabase.from("lesson_materials").insert(materialsToInsert);
          }
        }

        addLog(`✅ Aula "${form.title}" criada com sucesso!`, "success");
        toast.success("Aula criada!");
      }

      // Refresh lessons list
      const { data: refreshed } = await supabase
        .from("lessons")
        .select("id, title, description, video_url, video_url_2, video_url_3, module_id, course_id, position")
        .eq("module_id", selectedModuleId)
        .order("position");
      if (refreshed) setExistingLessons(refreshed);

      resetForm();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro desconhecido";
      addLog(`❌ Erro: ${msg}`, "error");
      toast.error(msg);
    }

    setProcessing(false);
  };

  const addMaterialField = () => {
    setForm((prev) => ({
      ...prev,
      material_links: [...prev.material_links, { name: "", url: "" }],
    }));
  };

  const removeMaterialField = (index: number) => {
    setForm((prev) => ({
      ...prev,
      material_links: prev.material_links.filter((_, i) => i !== index),
    }));
  };

  const updateMaterial = (index: number, field: "name" | "url", value: string) => {
    setForm((prev) => ({
      ...prev,
      material_links: prev.material_links.map((m, i) => (i === index ? { ...m, [field]: value } : m)),
    }));
  };

  const filteredLessons = existingLessons.filter((l) =>
    l.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Bot className="h-6 w-6 text-primary" />
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">
          Assistente IA — Aulas
        </h1>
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

      {/* Edit existing lesson button */}
      {selectedModuleId && existingLessons.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => setShowLessonPicker(true)}
        >
          <Pencil className="h-4 w-4" />
          Editar aula existente ({existingLessons.length})
        </Button>
      )}

      {/* Lesson Picker Dialog */}
      <Dialog open={showLessonPicker} onOpenChange={setShowLessonPicker}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Selecionar aula para editar</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar aula..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {filteredLessons.map((lesson) => (
                <button
                  key={lesson.id}
                  onClick={() => loadLessonForEdit(lesson)}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-muted transition-colors text-sm text-foreground"
                >
                  {lesson.title}
                </button>
              ))}
              {filteredLessons.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma aula encontrada</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Form */}
      <div className="bg-card border border-border rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {editingLessonId ? "✏️ Editando Aula" : "➕ Nova Aula"}
          </h2>
          {editingLessonId && (
            <Button variant="ghost" size="sm" onClick={resetForm} className="text-xs gap-1">
              <X className="h-3 w-3" /> Cancelar edição
            </Button>
          )}
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Título da Aula *</Label>
          <Input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Ex: Introdução ao Canva"
            className="bg-muted/30 border-border"
          />
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Descrição</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Descrição da aula (opcional)"
            className="min-h-[80px] bg-muted/30 border-border"
          />
        </div>

        {/* Video URLs */}
        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5" /> URLs dos Vídeos
          </Label>
          <Input
            value={form.video_url}
            onChange={(e) => setForm((f) => ({ ...f, video_url: e.target.value }))}
            placeholder="URL do Vídeo 1 (YouTube, Vimeo, etc.)"
            className="bg-muted/30 border-border"
          />
          <Input
            value={form.video_url_2}
            onChange={(e) => setForm((f) => ({ ...f, video_url_2: e.target.value }))}
            placeholder="URL do Vídeo 2 (opcional)"
            className="bg-muted/30 border-border"
          />
          <Input
            value={form.video_url_3}
            onChange={(e) => setForm((f) => ({ ...f, video_url_3: e.target.value }))}
            placeholder="URL do Vídeo 3 (opcional)"
            className="bg-muted/30 border-border"
          />
        </div>

        {/* Materials */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Materiais / Arquivos
            </Label>
            <Button variant="ghost" size="sm" onClick={addMaterialField} className="text-xs gap-1 h-7">
              <Plus className="h-3 w-3" /> Adicionar
            </Button>
          </div>
          {form.material_links.map((mat, i) => (
            <div key={i} className="flex gap-2 items-start">
              <div className="flex-1 space-y-1.5">
                <Input
                  value={mat.name}
                  onChange={(e) => updateMaterial(i, "name", e.target.value)}
                  placeholder="Nome do arquivo"
                  className="bg-muted/30 border-border text-xs h-8"
                />
                <Input
                  value={mat.url}
                  onChange={(e) => updateMaterial(i, "url", e.target.value)}
                  placeholder="URL do arquivo (link direto)"
                  className="bg-muted/30 border-border text-xs h-8"
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeMaterialField(i)}
                className="h-8 w-8 p-0 text-destructive shrink-0 mt-0.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>

        {/* Submit */}
        <Button
          onClick={handleSubmit}
          disabled={processing || !form.title.trim() || !selectedModuleId}
          className="w-full gap-2"
        >
          {processing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : editingLessonId ? (
            <Pencil className="h-4 w-4" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {editingLessonId ? "Salvar Alterações" : "Criar Aula"}
        </Button>
      </div>

      {/* Logs */}
      {logs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Histórico</h3>
          {logs.map((log) => (
            <div
              key={log.id}
              className={`text-sm px-3 py-2 rounded-lg border ${
                log.type === "success"
                  ? "bg-primary/5 border-primary/20 text-foreground"
                  : "bg-destructive/5 border-destructive/20 text-foreground"
              }`}
            >
              {log.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminAICourses;
