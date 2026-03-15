import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Layers, GripVertical, Upload, ImageIcon } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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

const SortableCourseRow = ({
  course,
  onEdit,
  onDelete,
  onModules,
}: {
  course: Course;
  onEdit: () => void;
  onDelete: () => void;
  onModules: () => void;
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

  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formImage, setFormImage] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const ext = file.name.split('.').pop();
    const fileName = `${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("course-covers").upload(fileName, file);
    if (error) { toast.error("Erro ao enviar imagem"); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("course-covers").getPublicUrl(fileName);
    setFormImage(urlData.publicUrl);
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

  const openAdd = () => {
    setEditing(null);
    setFormTitle("");
    setFormDesc("");
    setFormImage("");
    setFormCategory("");
    setShowForm(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    setFormTitle(course.title);
    setFormDesc(course.description || "");
    setFormImage(course.cover_image || "");
    setFormCategory(course.category || "");
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim()) { toast.error("Título é obrigatório"); return; }
    setSaving(true);

    const payload = {
      title: formTitle.trim(),
      description: formDesc.trim() || null,
      cover_image: formImage.trim() || null,
      category: formCategory.trim() || null,
    };

    if (editing) {
      const { error } = await supabase.from("courses").update(payload).eq("id", editing.id);
      if (error) toast.error("Erro ao atualizar"); else toast.success("Curso atualizado");
    } else {
      const position = courses.length;
      const { error } = await supabase.from("courses").insert({ ...payload, position });
      if (error) toast.error("Erro ao criar"); else toast.success("Curso criado");
    }

    setSaving(false);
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

    // Persist new positions
    await Promise.all(
      reordered.map((c, i) => supabase.from("courses").update({ position: i }).eq("id", c.id))
    );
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

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editing ? "Editar Curso" : "Criar Curso"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Título *</Label>
              <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={formDesc} onChange={(e) => setFormDesc(e.target.value)} className="bg-muted/30 border-border min-h-[80px]" />
            </div>
            <div>
              <Label>Imagem de Capa</Label>
              {formImage && (
                <img src={formImage} alt="Capa" className="w-full max-w-[200px] rounded-lg object-cover aspect-video mb-2" />
              )}
              <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  <Upload className="h-3 w-3" /> {uploading ? "Enviando..." : "Enviar Imagem"}
                </Button>
              </div>
              <Input value={formImage} onChange={(e) => setFormImage(e.target.value)} placeholder="Ou cole a URL aqui" className="bg-muted/30 border-border mt-2 text-xs" />
            </div>
            <div>
              <Label>Categoria</Label>
              <Input value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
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
