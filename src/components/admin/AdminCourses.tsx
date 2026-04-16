import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Layers, GripVertical, Upload, ImageIcon, AlertCircle, Users } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { usePersistedForm } from "@/hooks/usePersistedForm";

interface Course {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  category: string | null;
  position: number;
  published: boolean;
}

interface Props {
  onManageModules: (courseId: string) => void;
}

const FORM_DEFAULTS = { title: "", desc: "", image: "", category: "", autoEnroll: false };

const SortableCourseRow = ({
  course, onEdit, onDelete, onModules,
}: {
  course: Course; onEdit: () => void; onDelete: () => void; onModules: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: course.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground hover:text-foreground">
        <GripVertical className="h-5 w-5" />
      </button>
      {course.cover_image && (
        <img src={course.cover_image} alt="" className="h-14 w-14 rounded-lg object-cover shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground text-sm truncate">{course.title}</p>
        {course.description && (
          <p className="text-xs text-muted-foreground truncate">{course.description}</p>
        )}
        {course.category && (
          <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary mt-1">{course.category}</span>
        )}
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={onModules}>
          <Layers className="h-3 w-3" /> Módulos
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

const AdminCourses = ({ onManageModules }: Props) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { values: form, setField, resetForm, hasDraft } = usePersistedForm("admin_course", FORM_DEFAULTS);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const ext = file.name.split('.').pop();
    const fileName = `${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar imagem"); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    setField("image", urlData.publicUrl);
    setUploading(false);
    toast.success("Imagem enviada!");
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchCourses = async () => {
    const { data } = await supabase.from("courses").select("*").order("position");
    setCourses(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchCourses(); }, []);

  // Clear any stale draft on mount instead of auto-opening the modal
  useEffect(() => {
    resetForm(FORM_DEFAULTS);
  }, []);

  const openAdd = () => {
    setEditing(null);
    resetForm(FORM_DEFAULTS);
    setShowForm(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    resetForm({ title: course.title, desc: course.description || "", image: course.cover_image || "", category: course.category || "", autoEnroll: false });
    setShowForm(true);
  };

  const handleCancel = () => {
    resetForm(FORM_DEFAULTS);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error("Título é obrigatório"); return; }
    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.desc.trim() || null,
      cover_image: form.image.trim() || null,
      category: form.category.trim() || null,
    };

    let savedCourseId: string | null = null;

    if (editing) {
      const { error } = await supabase.from("courses").update(payload).eq("id", editing.id);
      if (error) { toast.error("Erro ao atualizar"); setSaving(false); return; }
      toast.success("Curso atualizado");
      savedCourseId = editing.id;
    } else {
      const position = courses.length;
      const { data, error } = await supabase.from("courses").insert({ ...payload, position }).select("id").single();
      if (error) { toast.error("Erro ao criar"); setSaving(false); return; }
      toast.success("Curso criado");
      savedCourseId = data.id;
    }

    // Auto-enroll active members if toggled
    if (form.autoEnroll && savedCourseId) {
      toast.info("Matriculando membros ativos...");
      try {
        const { data: result, error } = await supabase.functions.invoke("auto-enroll-active", {
          body: { course_id: savedCourseId },
        });
        if (error) {
          toast.error("Erro ao matricular: " + error.message);
        } else {
          toast.success(`Matrícula automática: ${result.enrolled} novos, ${result.skipped} já matriculados (${result.total_active} ativos)`);
        }
      } catch (e: any) {
        toast.error("Erro na matrícula automática");
      }
    }

    setSaving(false);
    resetForm(FORM_DEFAULTS);
    setShowForm(false);
    fetchCourses();
  };

  const handleDelete = async (course: Course) => {
    if (!confirm(`Remover curso "${course.title}"?`)) return;
    const { error } = await supabase.from("courses").delete().eq("id", course.id);
    if (error) toast.error("Erro ao remover"); else { toast.success("Curso removido"); fetchCourses(); }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = courses.findIndex((c) => c.id === active.id);
    const newIndex = courses.findIndex((c) => c.id === over.id);
    const reordered = arrayMove(courses, oldIndex, newIndex);
    setCourses(reordered);
    await Promise.all(reordered.map((c, i) => supabase.from("courses").update({ position: i }).eq("id", c.id)));
    toast.success("Ordem atualizada");
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">Cursos</h1>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="h-4 w-4" /> Criar Curso
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}
        </div>
      ) : courses.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">Nenhum curso cadastrado</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={courses.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {courses.map((course) => (
                <SortableCourseRow
                  key={course.id}
                  course={course}
                  onEdit={() => openEdit(course)}
                  onDelete={() => handleDelete(course)}
                  onModules={() => onManageModules(course.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <Dialog open={showForm} onOpenChange={(open) => { if (!open) handleCancel(); }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editing ? "Editar Curso" : "Criar Curso"}
            </DialogTitle>
          </DialogHeader>
          {hasDraft && (
            <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Rascunho restaurado automaticamente
            </div>
          )}
          <div className="space-y-4">
            <div>
              <Label>Título *</Label>
              <Input value={form.title} onChange={(e) => setField("title", e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={form.desc} onChange={(e) => setField("desc", e.target.value)} className="bg-muted/30 border-border min-h-[80px]" />
            </div>
            <div>
              <Label>Imagem de Capa</Label>
              {form.image && (
                <img src={form.image} alt="Capa" className="w-full max-w-[200px] rounded-lg object-cover aspect-video mb-2" />
              )}
              <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  <Upload className="h-3 w-3" /> {uploading ? "Enviando..." : "Enviar Imagem"}
                </Button>
              </div>
              <Input value={form.image} onChange={(e) => setField("image", e.target.value)} placeholder="Ou cole a URL aqui" className="bg-muted/30 border-border mt-2 text-xs" />
            </div>
            <div>
              <Label>Categoria</Label>
              <Input value={form.category} onChange={(e) => setField("category", e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 bg-muted/20">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <Label className="text-sm font-medium">Liberar para membros ativos</Label>
                  <p className="text-xs text-muted-foreground">Matricula automaticamente todos os membros com plano ativo</p>
                </div>
              </div>
              <Switch checked={form.autoEnroll} onCheckedChange={(v) => setField("autoEnroll", v)} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCancel}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSave} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminCourses;
