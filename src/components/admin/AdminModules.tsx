import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowLeft, FileText, GripVertical, Video, Download, Eye, X, ImageIcon, Upload } from "lucide-react";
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
  cover_image: string | null;
}

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  video_url_2: string;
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

/* ── Sortable Module Row ── */
const SortableModuleRow = ({
  mod, onEdit, onDelete, onLessons, onUploadCover,
}: {
  mod: Module; onEdit: () => void; onDelete: () => void; onLessons: () => void; onUploadCover: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: mod.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground">
        <GripVertical className="h-5 w-5" />
      </button>
      {mod.cover_image ? (
        <img src={mod.cover_image} alt={mod.title} className="h-12 w-12 rounded-lg object-cover shrink-0" />
      ) : (
        <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <ImageIcon className="h-5 w-5 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground text-sm truncate">{mod.title}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onUploadCover} title="Enviar capa">
          <Upload className="h-3 w-3" />
        </Button>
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

/* ── Sortable Lesson Row ── */
const SortableLessonRow = ({
  lesson, onEdit, onDelete, onPreview,
}: {
  lesson: Lesson; onEdit: () => void; onDelete: () => void; onPreview: () => void;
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
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onPreview} title="Visualizar">
          <Eye className="h-3 w-3" />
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

/* ── Main Component ── */
const AdminModules = ({ courseId, onBack, onManageLessons }: Props) => {
  const [modules, setModules] = useState<Module[]>([]);
  const [standaloneLessons, setStandaloneLessons] = useState<Lesson[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCover, setCourseCover] = useState("");
  const [editingCover, setEditingCover] = useState(false);
  const [coverInput, setCoverInput] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    const ext = file.name.split('.').pop();
    const fileName = `${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar imagem"); setUploadingCover(false); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    const url = urlData.publicUrl;
    await supabase.from("courses").update({ cover_image: url }).eq("id", courseId!);
    setCourseCover(url);
    setCoverInput(url);
    setUploadingCover(false);
    setEditingCover(false);
    toast.success("Capa atualizada!");
  };
  const [loading, setLoading] = useState(true);

  // Module form
  const [showModForm, setShowModForm] = useState(false);
  const [editingMod, setEditingMod] = useState<Module | null>(null);
  const [modFormTitle, setModFormTitle] = useState("");
  const [savingMod, setSavingMod] = useState(false);
  const modCoverFileRef = useRef<HTMLInputElement>(null);
  const [pendingModCoverId, setPendingModCoverId] = useState<string | null>(null);

  const handleModCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingModCoverId) return;
    const ext = file.name.split('.').pop();
    const fileName = `module-${pendingModCoverId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar imagem"); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    await supabase.from("course_modules").update({ cover_image: urlData.publicUrl } as any).eq("id", pendingModCoverId);
    toast.success("Capa do módulo atualizada!");
    setPendingModCoverId(null);
    fetchData();
  };

  const triggerModCoverUpload = (modId: string) => {
    setPendingModCoverId(modId);
    setTimeout(() => modCoverFileRef.current?.click(), 100);
  };

  // Lesson form (unified with materials)
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDesc, setLessonDesc] = useState("");
  const [lessonVideo, setLessonVideo] = useState("");
  const [lessonVideo2, setLessonVideo2] = useState("");
  const [lessonProvider, setLessonProvider] = useState("youtube");
  const [lessonDuration, setLessonDuration] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);

  // Materials (inside lesson form)
  const [materials, setMaterials] = useState<Material[]>([]);
  const [matName, setMatName] = useState("");
  const [matUrl, setMatUrl] = useState("");
  const [loadingMaterials, setLoadingMaterials] = useState(false);

  // Preview
  const [showPreview, setShowPreview] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);
  const [previewMaterials, setPreviewMaterials] = useState<Material[]>([]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchData = async () => {
    if (!courseId) return;
    const [courseRes, modsRes, lessonsRes] = await Promise.all([
      supabase.from("courses").select("title, cover_image").eq("id", courseId).single(),
      supabase.from("course_modules").select("*").eq("course_id", courseId).order("sort_order"),
      supabase.from("lessons").select("*").eq("course_id", courseId).is("module_id", null).order("position"),
    ]);
    setCourseTitle(courseRes.data?.title || "");
    setCourseCover(courseRes.data?.cover_image || "");
    setModules(modsRes.data || []);
    setStandaloneLessons(lessonsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [courseId]);

  const fetchMaterials = async (lessonId: string) => {
    setLoadingMaterials(true);
    const { data } = await supabase.from("lesson_materials").select("id, file_name, file_url, lesson_id").eq("lesson_id", lessonId);
    setMaterials(data || []);
    setLoadingMaterials(false);
  };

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

  // Lesson CRUD (unified form with materials)
  const openAddLesson = () => {
    setEditingLesson(null);
    setLessonTitle(""); setLessonDesc(""); setLessonVideo(""); setLessonVideo2(""); setLessonProvider("youtube"); setLessonDuration("");
    setMaterials([]); setMatName(""); setMatUrl("");
    setShowLessonForm(true);
  };

  const openEditLesson = async (lesson: Lesson) => {
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonDesc(lesson.description || "");
    setLessonVideo(lesson.video_url);
    setLessonVideo2((lesson as any).video_url_2 || "");
    setLessonProvider(lesson.video_provider);
    setLessonDuration(lesson.duration_minutes?.toString() || "");
    setMatName(""); setMatUrl("");
    setShowLessonForm(true);
    await fetchMaterials(lesson.id);
  };

  const handleSaveLesson = async () => {
    if (!lessonTitle.trim() || !courseId) { toast.error("Título é obrigatório"); return; }
    setSavingLesson(true);
    const payload = {
      title: lessonTitle.trim(),
      description: lessonDesc.trim() || null,
      video_url: lessonVideo.trim(),
      video_url_2: lessonVideo2.trim(),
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

  // Materials (inside lesson form)
  const addMaterial = async () => {
    if (!matName.trim() || !matUrl.trim() || !editingLesson) { toast.error("Nome e URL são obrigatórios"); return; }
    await supabase.from("lesson_materials").insert({ lesson_id: editingLesson.id, file_name: matName.trim(), file_url: matUrl.trim() });
    toast.success("Material adicionado");
    setMatName(""); setMatUrl("");
    await fetchMaterials(editingLesson.id);
  };

  const deleteMaterial = async (matId: string) => {
    if (!editingLesson) return;
    await supabase.from("lesson_materials").delete().eq("id", matId);
    toast.success("Material removido");
    await fetchMaterials(editingLesson.id);
  };

  // Preview
  const openPreview = async (lesson: Lesson) => {
    setPreviewLesson(lesson);
    const { data } = await supabase.from("lesson_materials").select("id, file_name, file_url, lesson_id").eq("lesson_id", lesson.id);
    setPreviewMaterials(data || []);
    setShowPreview(true);
  };

  const getEmbedUrl = (url: string, provider: string) => {
    if (provider === "youtube") {
      const match = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      return match ? `https://www.youtube.com/embed/${match[1]}` : null;
    }
    if (provider === "vimeo") {
      const match = url.match(/vimeo\.com\/(\d+)/);
      return match ? `https://player.vimeo.com/video/${match[1]}` : null;
    }
    return null;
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

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <ImageIcon className="h-4 w-4" /> Imagem de Capa
        </h2>
        {courseCover && (
          <img src={courseCover} alt="Capa do curso" className="w-full max-w-xs rounded-lg object-cover aspect-video" />
        )}
        <input type="file" accept="image/*" ref={coverFileRef} className="hidden" onChange={handleCoverUpload} />
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" className="gap-2" onClick={() => coverFileRef.current?.click()} disabled={uploadingCover}>
            <Upload className="h-3 w-3" /> {uploadingCover ? "Enviando..." : "Enviar do dispositivo"}
          </Button>
          {editingCover ? (
            <>
              <Input value={coverInput} onChange={(e) => setCoverInput(e.target.value)} placeholder="Ou cole a URL aqui" className="bg-muted/30 border-border flex-1 min-w-[200px]" />
              <Button size="sm" onClick={async () => {
                await supabase.from("courses").update({ cover_image: coverInput.trim() || null }).eq("id", courseId!);
                toast.success("Capa atualizada");
                setCourseCover(coverInput.trim());
                setEditingCover(false);
              }}>Salvar</Button>
              <Button size="sm" variant="outline" onClick={() => setEditingCover(false)}>Cancelar</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" className="gap-2" onClick={() => { setCoverInput(courseCover); setEditingCover(true); }}>
              <Pencil className="h-3 w-3" /> Colar URL
            </Button>
          )}
        </div>
      </div>

      <input type="file" accept="image/*" ref={modCoverFileRef} className="hidden" onChange={handleModCoverUpload} />

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-card animate-pulse" />)}</div>
      ) : (
        <>
          {modules.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Módulos</h2>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndMod}>
                <SortableContext items={modules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {modules.map((mod) => (
                      <SortableModuleRow
                        key={mod.id} mod={mod}
                        onEdit={() => openEditMod(mod)}
                        onDelete={() => handleDeleteMod(mod)}
                        onLessons={() => onManageLessons(mod.id)}
                        onUploadCover={() => triggerModCoverUpload(mod.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}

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
                        key={lesson.id} lesson={lesson}
                        onEdit={() => openEditLesson(lesson)}
                        onDelete={() => handleDeleteLesson(lesson)}
                        onPreview={() => openPreview(lesson)}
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

      {/* Lesson Form Dialog (unified with Materials) */}
      <Dialog open={showLessonForm} onOpenChange={setShowLessonForm}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editingLesson ? "Editar Aula" : "Criar Aula"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            {/* Basic info */}
            <div><Label>Título *</Label><Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} className="bg-muted/30 border-border" /></div>
            <div><Label>Descrição</Label><Textarea value={lessonDesc} onChange={(e) => setLessonDesc(e.target.value)} className="bg-muted/30 border-border min-h-[80px]" /></div>
            <div><Label>URL do Vídeo 1</Label><Input value={lessonVideo} onChange={(e) => setLessonVideo(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div><Label>URL do Vídeo 2 (opcional)</Label><Input value={lessonVideo2} onChange={(e) => setLessonVideo2(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-muted/30 border-border" /></div>
            <div>
              <Label>Provedor</Label>
              <select value={lessonProvider} onChange={(e) => setLessonProvider(e.target.value)} className="w-full h-10 rounded-md border border-border bg-muted/30 px-3 text-sm text-foreground">
                <option value="youtube">YouTube</option>
                <option value="vimeo">Vimeo</option>
                <option value="other">Outro</option>
              </select>
            </div>
            <div><Label>Duração (minutos)</Label><Input value={lessonDuration} onChange={(e) => setLessonDuration(e.target.value)} type="number" className="bg-muted/30 border-border" /></div>

            {/* Materials section (only when editing existing lesson) */}
            {editingLesson && (
              <div className="border-t border-border pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Download className="h-4 w-4" /> Materiais para Download
                </h3>

                {loadingMaterials ? (
                  <p className="text-xs text-muted-foreground">Carregando...</p>
                ) : materials.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum material adicionado</p>
                ) : (
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {materials.map((mat) => (
                      <div key={mat.id} className="flex items-center justify-between gap-2 p-2 bg-muted/30 rounded-lg">
                        <span className="text-sm text-foreground truncate">{mat.file_name}</span>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive shrink-0" onClick={() => deleteMaterial(mat.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Input value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="Nome do arquivo" className="bg-muted/30 border-border flex-1" />
                  <Input value={matUrl} onChange={(e) => setMatUrl(e.target.value)} placeholder="URL do arquivo" className="bg-muted/30 border-border flex-1" />
                  <Button size="sm" onClick={addMaterial} className="shrink-0 gap-1"><Plus className="h-3 w-3" /> Add</Button>
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowLessonForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveLesson} disabled={savingLesson}>{savingLesson ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground flex items-center gap-2"><Eye className="h-5 w-5" /> Visualização da Aula</DialogTitle></DialogHeader>
          {previewLesson && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-foreground">{previewLesson.title}</h2>

              {[previewLesson.video_url, (previewLesson as any).video_url_2].filter(Boolean).map((url, idx) => {
                const embedUrl = getEmbedUrl(url, previewLesson.video_provider);
                return (
                  <div key={idx}>
                    <p className="text-xs text-muted-foreground mb-1">Vídeo {idx + 1}</p>
                    {embedUrl ? (
                      <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                        <iframe src={embedUrl} className="w-full h-full" allowFullScreen allow="autoplay; encrypted-media" />
                      </div>
                    ) : (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                        🎥 Abrir vídeo externamente
                      </a>
                    )}
                  </div>
                );
              })}

              {previewLesson.description && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-1">Descrição</h3>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{previewLesson.description}</p>
                </div>
              )}

              {previewLesson.duration_minutes && (
                <p className="text-xs text-muted-foreground">⏱ Duração: {previewLesson.duration_minutes} minutos</p>
              )}

              {previewMaterials.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-2">📎 Materiais</h3>
                  <div className="space-y-2">
                    {previewMaterials.map((mat) => (
                      <a key={mat.id} href={mat.file_url} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2 bg-muted/30 rounded-lg text-sm text-primary hover:underline">
                        <Download className="h-4 w-4" /> {mat.file_name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminModules;
