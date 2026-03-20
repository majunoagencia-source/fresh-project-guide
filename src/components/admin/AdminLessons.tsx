import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowLeft, GripVertical, Download, Video, Upload, ImageIcon, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { usePersistedForm } from "@/hooks/usePersistedForm";

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  video_url_2: string;
  video_url_3: string;
  video_provider: string;
  duration_minutes: number | null;
  position: number;
  module_id: string | null;
  course_id: string;
  cover_image: string | null;
}

interface Material {
  id: string;
  file_name: string;
  file_url: string;
  lesson_id: string;
}

interface Props {
  moduleId: string | null;
  courseId: string | null;
  onBack: () => void;
}

const LESSON_FORM_DEFAULTS = {
  title: "", desc: "", video: "", video2: "", video3: "", provider: "youtube", duration: "",
};

const SortableLessonRow = ({
  lesson, onEdit, onDelete, onMaterials, onUploadCover,
}: {
  lesson: Lesson; onEdit: () => void; onDelete: () => void; onMaterials: () => void; onUploadCover: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: lesson.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground touch-none">
        <GripVertical className="h-5 w-5" />
      </button>
      {lesson.cover_image ? (
        <img src={lesson.cover_image} alt={lesson.title} className="h-12 w-12 rounded-lg object-cover shrink-0" />
      ) : (
        <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <ImageIcon className="h-5 w-5 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground text-sm truncate">{lesson.title}</p>
        <div className="flex items-center gap-3 mt-1">
          {lesson.video_url && <span className="text-xs text-muted-foreground flex items-center gap-1"><Video className="h-3 w-3" /> Vídeo</span>}
          {lesson.duration_minutes && <span className="text-xs text-muted-foreground">{lesson.duration_minutes} min</span>}
        </div>
      </div>
      <div className="flex gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1 px-2 sm:px-3" onClick={onUploadCover} title="Enviar capa">
          <Upload className="h-3 w-3" />
          <span className="hidden sm:inline">Capa</span>
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1 px-2 sm:px-3" onClick={onMaterials}>
          <Download className="h-3 w-3" />
          <span className="hidden sm:inline">Materiais</span>
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1 px-2 sm:px-3" onClick={onEdit}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive hover:text-destructive px-2" onClick={onDelete}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
};

const AdminLessons = ({ moduleId, courseId, onBack }: Props) => {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [saving, setSaving] = useState(false);

  const { values: form, setField, resetForm, hasDraft } = usePersistedForm("admin_lesson", LESSON_FORM_DEFAULTS);

  const lessonCoverFileRef = useRef<HTMLInputElement>(null);
  const [pendingCoverLessonId, setPendingCoverLessonId] = useState<string | null>(null);

  const [showMaterials, setShowMaterials] = useState(false);
  const [materialsLessonId, setMaterialsLessonId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [matName, setMatName] = useState("");
  const [matUrl, setMatUrl] = useState("");
  const matFileRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchData = async () => {
    if (!moduleId || !courseId) return;
    const [modRes, lessonsRes] = await Promise.all([
      supabase.from("course_modules").select("title").eq("id", moduleId).single(),
      supabase.from("lessons").select("*").eq("module_id", moduleId).order("position"),
    ]);
    setModuleTitle(modRes.data?.title || "");
    setLessons(lessonsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [moduleId, courseId]);

  // Restore draft on mount
  useEffect(() => {
    if (hasDraft && !showForm) {
      setShowForm(true);
    }
  }, []);

  const openAdd = () => {
    setEditing(null);
    resetForm(LESSON_FORM_DEFAULTS);
    setShowForm(true);
  };

  const openEdit = (lesson: Lesson) => {
    setEditing(lesson);
    resetForm({
      title: lesson.title,
      desc: lesson.description || "",
      video: lesson.video_url,
      video2: lesson.video_url_2 || "",
      video3: lesson.video_url_3 || "",
      provider: lesson.video_provider,
      duration: lesson.duration_minutes?.toString() || "",
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    resetForm(LESSON_FORM_DEFAULTS);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !courseId || !moduleId) { toast.error("Título é obrigatório"); return; }
    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.desc.trim() || null,
      video_url: form.video.trim(),
      video_url_2: form.video2.trim(),
      video_url_3: form.video3.trim(),
      video_provider: form.provider,
      duration_minutes: form.duration ? parseInt(form.duration) : null,
      module_id: moduleId,
      course_id: courseId,
    };

    if (editing) {
      await supabase.from("lessons").update(payload).eq("id", editing.id);
      toast.success("Aula atualizada");
    } else {
      await supabase.from("lessons").insert({ ...payload, position: lessons.length });
      toast.success("Aula criada");
    }

    setSaving(false);
    resetForm(LESSON_FORM_DEFAULTS);
    setShowForm(false);
    fetchData();
  };

  const handleDelete = async (lesson: Lesson) => {
    if (!confirm(`Remover aula "${lesson.title}"?`)) return;
    await supabase.from("lesson_materials").delete().eq("lesson_id", lesson.id);
    await supabase.from("lessons").delete().eq("id", lesson.id);
    toast.success("Aula removida"); fetchData();
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = lessons.findIndex((l) => l.id === active.id);
    const newIndex = lessons.findIndex((l) => l.id === over.id);
    const reordered = arrayMove(lessons, oldIndex, newIndex);
    setLessons(reordered);
    await Promise.all(reordered.map((l, i) => supabase.from("lessons").update({ position: i }).eq("id", l.id)));
    toast.success("Ordem atualizada");
  };

  const handleLessonCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingCoverLessonId) return;
    const ext = file.name.split('.').pop();
    const fileName = `lesson-${pendingCoverLessonId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar imagem"); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    await supabase.from("lessons").update({ cover_image: urlData.publicUrl } as any).eq("id", pendingCoverLessonId);
    toast.success("Capa da aula atualizada!");
    setPendingCoverLessonId(null);
    fetchData();
  };

  const triggerLessonCoverUpload = (lessonId: string) => {
    setPendingCoverLessonId(lessonId);
    setTimeout(() => lessonCoverFileRef.current?.click(), 100);
  };

  const openMaterials = async (lessonId: string) => {
    setMaterialsLessonId(lessonId);
    const { data } = await supabase.from("lesson_materials").select("id, file_name, file_url, lesson_id").eq("lesson_id", lessonId);
    setMaterials(data || []);
    setMatName(""); setMatUrl("");
    setShowMaterials(true);
  };

  const handleMatFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !materialsLessonId) return;
    const ext = file.name.split('.').pop();
    const fileName = `material-${materialsLessonId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar arquivo"); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    await supabase.from("lesson_materials").insert({ lesson_id: materialsLessonId, file_name: file.name, file_url: urlData.publicUrl });
    toast.success("Material enviado!");
    openMaterials(materialsLessonId);
  };

  const addMaterial = async () => {
    if (!matName.trim() || !matUrl.trim() || !materialsLessonId) { toast.error("Nome e URL são obrigatórios"); return; }
    await supabase.from("lesson_materials").insert({ lesson_id: materialsLessonId, file_name: matName.trim(), file_url: matUrl.trim() });
    toast.success("Material adicionado");
    openMaterials(materialsLessonId);
  };

  const deleteMaterial = async (matId: string) => {
    if (!materialsLessonId) return;
    await supabase.from("lesson_materials").delete().eq("id", matId);
    toast.success("Material removido");
    openMaterials(materialsLessonId);
  };

  if (!moduleId || !courseId) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <p className="text-muted-foreground">Selecione um módulo primeiro.</p>
        <Button variant="outline" onClick={onBack} className="mt-4 gap-2"><ArrowLeft className="h-4 w-4" /> Voltar</Button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Módulo</p>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{moduleTitle}</h1>
        </div>
        <Button onClick={openAdd} className="ml-auto gap-2"><Plus className="h-4 w-4" /> <span className="hidden sm:inline">Criar</span> Aula</Button>
      </div>

      <input type="file" accept="image/*" ref={lessonCoverFileRef} className="hidden" onChange={handleLessonCoverUpload} />
      <input type="file" ref={matFileRef} className="hidden" onChange={handleMatFileUpload} />

      {loading ? (
        <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="h-16 rounded-lg bg-card animate-pulse" />)}</div>
      ) : lessons.length === 0 ? (
        <div className="text-center py-12 space-y-3">
          <p className="text-muted-foreground">Nenhuma aula neste módulo.</p>
          <Button onClick={openAdd} variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Criar primeira aula</Button>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={lessons.map((l) => l.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {lessons.map((lesson) => (
                <SortableLessonRow
                  key={lesson.id}
                  lesson={lesson}
                  onEdit={() => openEdit(lesson)}
                  onDelete={() => handleDelete(lesson)}
                  onMaterials={() => openMaterials(lesson.id)}
                  onUploadCover={() => triggerLessonCoverUpload(lesson.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Lesson Form */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open) handleCancel(); }}>
        <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editing ? "Editar Aula" : "Criar Aula"}</DialogTitle></DialogHeader>
          {hasDraft && (
            <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Rascunho restaurado automaticamente
            </div>
          )}
          <div className="space-y-4">
            <div><Label>Título *</Label><Input value={form.title} onChange={(e) => setField("title", e.target.value)} className="bg-muted/30 border-border" /></div>
            <div><Label>Descrição</Label><Textarea value={form.desc} onChange={(e) => setField("desc", e.target.value)} className="bg-muted/30 border-border min-h-[80px]" placeholder="Descrição da aula" /></div>
            <div><Label>URL do Vídeo 1</Label><Input value={form.video} onChange={(e) => setField("video", e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div><Label>URL do Vídeo 2 (opcional)</Label><Input value={form.video2} onChange={(e) => setField("video2", e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div><Label>URL do Vídeo 3 (opcional)</Label><Input value={form.video3} onChange={(e) => setField("video3", e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div>
              <Label>Provedor</Label>
              <select value={form.provider} onChange={(e) => setField("provider", e.target.value)} className="w-full h-10 rounded-md border border-border bg-muted/30 px-3 text-sm text-foreground">
                <option value="youtube">YouTube</option>
                <option value="vimeo">Vimeo</option>
                <option value="other">Outro</option>
              </select>
            </div>
            <div><Label>Duração (minutos)</Label><Input value={form.duration} onChange={(e) => setField("duration", e.target.value)} type="number" className="bg-muted/30 border-border" /></div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCancel}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Materials Dialog */}
      <Dialog open={showMaterials} onOpenChange={setShowMaterials}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">Materiais da Aula</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-48 overflow-y-auto">
            {materials.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum material adicionado.</p>
            ) : (
              materials.map((mat) => (
                <div key={mat.id} className="flex items-center justify-between gap-2 p-2 bg-muted/30 rounded-lg">
                  <a href={mat.file_url} target="_blank" rel="noopener noreferrer" className="text-sm text-foreground truncate hover:underline">{mat.file_name}</a>
                  <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive shrink-0" onClick={() => deleteMaterial(mat.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground font-medium">Adicionar material</p>
            <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => matFileRef.current?.click()}>
              <Upload className="h-3 w-3" /> Enviar arquivo do dispositivo
            </Button>
            <div className="text-xs text-center text-muted-foreground">ou cole um link</div>
            <Input value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="Nome do arquivo" className="bg-muted/30 border-border" />
            <Input value={matUrl} onChange={(e) => setMatUrl(e.target.value)} placeholder="URL do arquivo (Drive, Canva, etc)" className="bg-muted/30 border-border" />
            <Button onClick={addMaterial} className="w-full gap-2" disabled={!matName.trim() || !matUrl.trim()}><Plus className="h-4 w-4" /> Adicionar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminLessons;
