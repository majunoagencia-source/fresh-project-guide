import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowLeft, FileText, GripVertical, ImageIcon, Upload, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { usePersistedForm } from "@/hooks/usePersistedForm";

interface Module {
  id: string;
  title: string;
  description: string | null;
  sort_order: number;
  course_id: string;
  cover_image: string | null;
}

interface Props {
  courseId: string | null;
  onBack: () => void;
  onManageLessons: (moduleId: string) => void;
}

const MOD_FORM_DEFAULTS = { title: "", desc: "" };

const SortableModuleRow = ({
  mod, onEdit, onDelete, onLessons, onUploadCover,
}: {
  mod: Module; onEdit: () => void; onDelete: () => void; onLessons: () => void; onUploadCover: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: mod.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground touch-none">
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
        {mod.description && <p className="text-xs text-muted-foreground truncate mt-0.5">{mod.description}</p>}
      </div>
      <div className="flex gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1 px-2 sm:px-3" onClick={onUploadCover} title="Enviar capa">
          <Upload className="h-3 w-3" />
          <span className="hidden sm:inline">Capa</span>
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1 px-2 sm:px-3" onClick={onLessons}>
          <FileText className="h-3 w-3" />
          <span className="hidden sm:inline">Aulas</span>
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

const AdminModules = ({ courseId, onBack, onManageLessons }: Props) => {
  const [modules, setModules] = useState<Module[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCover, setCourseCover] = useState("");
  const [editingCover, setEditingCover] = useState(false);
  const [coverInput, setCoverInput] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);

  const [showModForm, setShowModForm] = useState(false);
  const [editingMod, setEditingMod] = useState<Module | null>(null);
  const [savingMod, setSavingMod] = useState(false);
  const modCoverFileRef = useRef<HTMLInputElement>(null);
  const [pendingModCoverId, setPendingModCoverId] = useState<string | null>(null);

  const { values: modForm, setField, resetForm: resetModForm, hasDraft } = usePersistedForm("admin_module", MOD_FORM_DEFAULTS);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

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

  const fetchData = async () => {
    if (!courseId) return;
    const [courseRes, modsRes] = await Promise.all([
      supabase.from("courses").select("title, cover_image").eq("id", courseId).single(),
      supabase.from("course_modules").select("*").eq("course_id", courseId).order("sort_order"),
    ]);
    setCourseTitle(courseRes.data?.title || "");
    setCourseCover(courseRes.data?.cover_image || "");
    setModules(modsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [courseId]);

  // Restore draft on mount
  useEffect(() => {
    if (hasDraft && !showModForm) {
      setShowModForm(true);
    }
  }, []);

  const openAddMod = () => {
    setEditingMod(null);
    resetModForm(MOD_FORM_DEFAULTS);
    setShowModForm(true);
  };

  const openEditMod = (mod: Module) => {
    setEditingMod(mod);
    resetModForm({ title: mod.title, desc: mod.description || "" });
    setShowModForm(true);
  };

  const handleCancelMod = () => {
    resetModForm(MOD_FORM_DEFAULTS);
    setShowModForm(false);
  };

  const handleSaveMod = async () => {
    if (!modForm.title.trim() || !courseId) { toast.error("Título é obrigatório"); return; }
    setSavingMod(true);
    if (editingMod) {
      await supabase.from("course_modules").update({ title: modForm.title.trim(), description: modForm.desc.trim() || null } as any).eq("id", editingMod.id);
      toast.success("Módulo atualizado");
    } else {
      await supabase.from("course_modules").insert({ title: modForm.title.trim(), description: modForm.desc.trim() || null, course_id: courseId, sort_order: modules.length } as any);
      toast.success("Módulo criado");
    }
    setSavingMod(false);
    resetModForm(MOD_FORM_DEFAULTS);
    setShowModForm(false);
    fetchData();
  };

  const handleDeleteMod = async (mod: Module) => {
    if (!confirm(`Remover módulo "${mod.title}"? As aulas dentro dele também serão removidas.`)) return;
    await supabase.from("lessons").delete().eq("module_id", mod.id);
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

  if (!courseId) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <p className="text-muted-foreground">Selecione um curso primeiro.</p>
        <Button variant="outline" onClick={onBack} className="mt-4 gap-2"><ArrowLeft className="h-4 w-4" /> Voltar</Button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Curso</p>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{courseTitle}</h1>
        </div>
        <div className="ml-auto">
          <Button onClick={openAddMod} className="gap-2"><Plus className="h-4 w-4" /> <span className="hidden sm:inline">Criar</span> Módulo</Button>
        </div>
      </div>

      {/* Course cover */}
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
            <Upload className="h-3 w-3" /> {uploadingCover ? "Enviando..." : "Enviar imagem"}
          </Button>
          {editingCover ? (
            <>
              <Input value={coverInput} onChange={(e) => setCoverInput(e.target.value)} placeholder="Cole a URL aqui" className="bg-muted/30 border-border flex-1 min-w-[200px]" />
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
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Módulos ({modules.length})</h2>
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
          {modules.length === 0 && (
            <p className="text-center text-muted-foreground py-12">Nenhum módulo neste curso. Clique em "Criar Módulo" para começar.</p>
          )}
        </>
      )}

      <Dialog open={showModForm} onOpenChange={(open) => { if (!open) handleCancelMod(); }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">{editingMod ? "Editar Módulo" : "Criar Módulo"}</DialogTitle></DialogHeader>
          {hasDraft && (
            <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Rascunho restaurado automaticamente
            </div>
          )}
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium text-foreground">Título *</Label>
              <Input value={modForm.title} onChange={(e) => setField("title", e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label className="text-sm font-medium text-foreground">Descrição</Label>
              <Textarea value={modForm.desc} onChange={(e) => setField("desc", e.target.value)} className="bg-muted/30 border-border min-h-[80px]" placeholder="Descrição do módulo (opcional)" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCancelMod}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveMod} disabled={savingMod}>{savingMod ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminModules;
