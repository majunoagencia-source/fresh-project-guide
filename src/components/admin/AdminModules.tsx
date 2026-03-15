import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowLeft, FileText, GripVertical, Video, Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Module {
  id: string;
  title: string;
  sort_order: number;
  course_id: string;
}

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  video_provider: string;
  duration_minutes: number | null;
  position: number;
  module_id: string | null;
  course_id: string;
}

interface Material {
  id: string;
  file_name: string;
  file_url: string;
  lesson_id: string;
}

interface Props {
  courseId: string | null;
  onBack: () => void;
  onManageLessons: (moduleId: string) => void;
}

const SortableModuleRow = ({
  mod, onEdit, onDelete, onLessons,
}: {
  mod: Module; onEdit: () => void; onDelete: () => void; onLessons: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: mod.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground">
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground text-sm truncate">{mod.title}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onLessons}>
          <FileText className="h-3 w-3" /> Aulas
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onEdit}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
};

const SortableLessonRow = ({
  lesson, onEdit, onDelete, onMaterials,
}: {
  lesson: Lesson; onEdit: () => void; onDelete: () => void; onMaterials: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: lesson.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground">
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground text-sm truncate">{lesson.title}</p>
        <div className="flex items-center gap-3 mt-1">
          {lesson.video_url && <span className="text-xs text-muted-foreground flex items-center gap-1"><Video className="h-3 w-3" /> Vídeo</span>}
          {lesson.duration_minutes && <span className="text-xs text-muted-foreground">{lesson.duration_minutes} min</span>}
          {lesson.description && <span className="text-xs text-muted-foreground truncate max-w-[200px]">{lesson.description.slice(0, 50)}...</span>}
        </div>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onMaterials}>
          <Download className="h-3 w-3" /> Materiais
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onEdit}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
};

const AdminModules = ({ courseId, onBack, onManageLessons }: Props) => {
  const [modules, setModules] = useState<Module[]>([]);
  const [standaloneLessons, setStandaloneLessons] = useState<Lesson[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [loading, setLoading] = useState(true);

  // Module form
  const [showModForm, setShowModForm] = useState(false);
  const [editingMod, setEditingMod] = useState<Module | null>(null);
  const [modFormTitle, setModFormTitle] = useState("");
  const [savingMod, setSavingMod] = useState(false);

  // Lesson form (for standalone lessons)
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDesc, setLessonDesc] = useState("");
  const [lessonVideo, setLessonVideo] = useState("");
  const [lessonProvider, setLessonProvider] = useState("youtube");
  const [lessonDuration, setLessonDuration] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);

  // Materials
  const [showMaterials, setShowMaterials] = useState(false);
  const [materialsLessonId, setMaterialsLessonId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [matName, setMatName] = useState("");
  const [matUrl, setMatUrl] = useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchData = async () => {
    if (!courseId) return;
    const [courseRes, modsRes, lessonsRes] = await Promise.all([
      supabase.from("courses").select("title").eq("id", courseId).single(),
      supabase.from("course_modules").select("*").eq("course_id", courseId).order("sort_order"),
      supabase.from("lessons").select("*").eq("course_id", courseId).is("module_id", null).order("position"),
    ]);
    setCourseTitle(courseRes.data?.title || "");
    setModules(modsRes.data || []);
    setStandaloneLessons(lessonsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [courseId]);

  // Module CRUD
  const openAddMod = () => { setEditingMod(null); setModFormTitle(""); setShowModForm(true); };
  const openEditMod = (mod: Module) => { setEditingMod(mod); setModFormTitle(mod.title); setShowModForm(true); };

  const handleSaveMod = async () => {
    if (!modFormTitle.trim() || !courseId) { toast.error("Título é obrigatório"); return; }
    setSavingMod(true);
    if (editingMod) {
      await supabase.from("course_modules").update({ title: modFormTitle.trim() }).eq("id", editingMod.id);
      toast.success("Módulo atualizado");
    } else {
      await supabase.from("course_modules").insert({ title: modFormTitle.trim(), course_id: courseId, sort_order: modules.length });
      toast.success("Módulo criado");
    }
    setSavingMod(false); setShowModForm(false); fetchData();
  };

  const handleDeleteMod = async (mod: Module) => {
    if (!confirm(`Remover módulo "${mod.title}"?`)) return;
    await supabase.from("course_modules").delete().eq("id", mod.id);
    toast.success("Módulo removido"); fetchData();
  };

  const handleDragEndMod = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = modules.findIndex((m) => m.id === active.id);
    const newIdx = modules.findIndex((m) => m.id === over.id);
    const reordered = arrayMove(modules, oldIdx, newIdx);
    setModules(reordered);
    await Promise.all(reordered.map((m, i) => supabase.from("course_modules").update({ sort_order: i }).eq("id", m.id)));
    toast.success("Ordem atualizada");
  };

  // Standalone lesson CRUD
  const openAddLesson = () => {
    setEditingLesson(null); setLessonTitle(""); setLessonDesc(""); setLessonVideo(""); setLessonProvider("youtube"); setLessonDuration(""); setShowLessonForm(true);
  };
  const openEditLesson = (lesson: Lesson) => {
    setEditingLesson(lesson); setLessonTitle(lesson.title); setLessonDesc(lesson.description || ""); setLessonVideo(lesson.video_url); setLessonProvider(lesson.video_provider); setLessonDuration(lesson.duration_minutes?.toString() || ""); setShowLessonForm(true);
  };

  const handleSaveLesson = async () => {
    if (!lessonTitle.trim() || !courseId) { toast.error("Título é obrigatório"); return; }
    setSavingLesson(true);
    const payload = {
      title: lessonTitle.trim(),
      description: lessonDesc.trim() || null,
      video_url: lessonVideo.trim(),
      video_provider: lessonProvider,
      duration_minutes: lessonDuration ? parseInt(lessonDuration) : null,
      course_id: courseId,
      module_id: null as string | null,
    };
    if (editingLesson) {
      await supabase.from("lessons").update(payload).eq("id", editingLesson.id);
      toast.success("Aula atualizada");
    } else {
      await supabase.from("lessons").insert({ ...payload, position: standaloneLessons.length });
      toast.success("Aula criada");
    }
    setSavingLesson(false); setShowLessonForm(false); fetchData();
  };

  const handleDeleteLesson = async (lesson: Lesson) => {
    if (!confirm(`Remover aula "${lesson.title}"?`)) return;
    await supabase.from("lessons").delete().eq("id", lesson.id);
    toast.success("Aula removida"); fetchData();
  };

  const handleDragEndLesson = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = standaloneLessons.findIndex((l) => l.id === active.id);
    const newIdx = standaloneLessons.findIndex((l) => l.id === over.id);
    const reordered = arrayMove(standaloneLessons, oldIdx, newIdx);
    setStandaloneLessons(reordered);
    await Promise.all(reordered.map((l, i) => supabase.from("lessons").update({ position: i }).eq("id", l.id)));
    toast.success("Ordem atualizada");
  };

  // Materials
  const openMaterials = async (lessonId: string) => {
    setMaterialsLessonId(lessonId);
    const { data } = await supabase.from("lesson_materials").select("id, file_name, file_url, lesson_id").eq("lesson_id", lessonId);
    setMaterials(data || []);
    setMatName(""); setMatUrl("");
    setShowMaterials(true);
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

  if (!courseId) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <p className="text-muted-foreground">Selecione um curso primeiro.</p>
        <Button variant="outline" onClick={onBack} className="mt-4 gap-2"><ArrowLeft className="h-4 w-4" /> Voltar</Button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <p className="text-xs text-muted-foreground">Curso</p>
          <h1 className="text-2xl font-bold text-foreground">{courseTitle}</h1>
        </div>
        <div className="ml-auto flex gap-2">
          <Button onClick={openAddLesson} variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Criar Aula</Button>
          <Button onClick={openAddMod} className="gap-2"><Plus className="h-4 w-4" /> Criar Módulo</Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-card animate-pulse" />)}</div>
      ) : (
        <>
          {/* Modules */}
          {modules.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Módulos</h2>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndMod}>
                <SortableContext items={modules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {modules.map((mod) => (
                      <SortableModuleRow
                        key={mod.id}
                        mod={mod}
                        onEdit={() => openEditMod(mod)}
                        onDelete={() => handleDeleteMod(mod)}
                        onLessons={() => onManageLessons(mod.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}

          {/* Standalone Lessons */}
          {standaloneLessons.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Aulas {modules.length > 0 ? "(sem módulo)" : ""}
              </h2>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndLesson}>
                <SortableContext items={standaloneLessons.map((l) => l.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {standaloneLessons.map((lesson) => (
                      <SortableLessonRow
                        key={lesson.id}
                        lesson={lesson}
                        onEdit={() => openEditLesson(lesson)}
                        onDelete={() => handleDeleteLesson(lesson)}
                        onMaterials={() => openMaterials(lesson.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}

          {modules.length === 0 && standaloneLessons.length === 0 && (
            <p className="text-center text-muted-foreground py-12">Nenhum módulo ou aula neste curso</p>
          )}
        </>
      )}

      {/* Module Form Dialog */}
      <Dialog open={showModForm} onOpenChange={setShowModForm}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">{editingMod ? "Editar Módulo" : "Criar Módulo"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Título *</Label><Input value={modFormTitle} onChange={(e) => setModFormTitle(e.target.value)} className="bg-muted/30 border-border" /></div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowModForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveMod} disabled={savingMod}>{savingMod ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lesson Form Dialog */}
      <Dialog open={showLessonForm} onOpenChange={setShowLessonForm}>
        <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editingLesson ? "Editar Aula" : "Criar Aula"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Título *</Label><Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} className="bg-muted/30 border-border" /></div>
            <div><Label>Descrição</Label><Textarea value={lessonDesc} onChange={(e) => setLessonDesc(e.target.value)} className="bg-muted/30 border-border min-h-[80px]" /></div>
            <div><Label>URL do Vídeo</Label><Input value={lessonVideo} onChange={(e) => setLessonVideo(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div>
              <Label>Provedor</Label>
              <select value={lessonProvider} onChange={(e) => setLessonProvider(e.target.value)} className="w-full h-10 rounded-md border border-border bg-muted/30 px-3 text-sm text-foreground">
                <option value="youtube">YouTube</option>
                <option value="vimeo">Vimeo</option>
                <option value="other">Outro</option>
              </select>
            </div>
            <div><Label>Duração (minutos)</Label><Input value={lessonDuration} onChange={(e) => setLessonDuration(e.target.value)} type="number" className="bg-muted/30 border-border" /></div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowLessonForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveLesson} disabled={savingLesson}>{savingLesson ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Materials Dialog */}
      <Dialog open={showMaterials} onOpenChange={setShowMaterials}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">Materiais</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-48 overflow-y-auto">
            {materials.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum material</p>
            ) : (
              materials.map((mat) => (
                <div key={mat.id} className="flex items-center justify-between gap-2 p-2 bg-muted/30 rounded-lg">
                  <span className="text-sm text-foreground truncate">{mat.file_name}</span>
                  <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => deleteMaterial(mat.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
          <div className="space-y-2 border-t border-border pt-3">
            <Input value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="Nome do arquivo" className="bg-muted/30 border-border" />
            <Input value={matUrl} onChange={(e) => setMatUrl(e.target.value)} placeholder="URL do arquivo" className="bg-muted/30 border-border" />
            <Button onClick={addMaterial} className="w-full gap-2"><Plus className="h-4 w-4" /> Adicionar Material</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminModules;
