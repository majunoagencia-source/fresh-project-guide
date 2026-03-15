import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowLeft, FileText, GripVertical } from "lucide-react";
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

interface Props {
  courseId: string | null;
  onBack: () => void;
  onManageLessons: (moduleId: string) => void;
}

const SortableModuleRow = ({
  mod,
  onEdit,
  onDelete,
  onLessons,
}: {
  mod: Module;
  onEdit: () => void;
  onDelete: () => void;
  onLessons: () => void;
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

const AdminModules = ({ courseId, onBack, onManageLessons }: Props) => {
  const [modules, setModules] = useState<Module[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Module | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchData = async () => {
    if (!courseId) return;
    const [courseRes, modsRes] = await Promise.all([
      supabase.from("courses").select("title").eq("id", courseId).single(),
      supabase.from("course_modules").select("*").eq("course_id", courseId).order("sort_order"),
    ]);
    setCourseTitle(courseRes.data?.title || "");
    setModules(modsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [courseId]);

  const openAdd = () => { setEditing(null); setFormTitle(""); setShowForm(true); };
  const openEdit = (mod: Module) => { setEditing(mod); setFormTitle(mod.title); setShowForm(true); };

  const handleSave = async () => {
    if (!formTitle.trim() || !courseId) { toast.error("Título é obrigatório"); return; }
    setSaving(true);

    if (editing) {
      await supabase.from("course_modules").update({ title: formTitle.trim() }).eq("id", editing.id);
      toast.success("Módulo atualizado");
    } else {
      const sort_order = modules.length;
      await supabase.from("course_modules").insert({ title: formTitle.trim(), course_id: courseId, sort_order });
      toast.success("Módulo criado");
    }

    setSaving(false);
    setShowForm(false);
    fetchData();
  };

  const handleDelete = async (mod: Module) => {
    if (!confirm(`Remover módulo "${mod.title}"?`)) return;
    await supabase.from("course_modules").delete().eq("id", mod.id);
    toast.success("Módulo removido");
    fetchData();
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = modules.findIndex((m) => m.id === active.id);
    const newIndex = modules.findIndex((m) => m.id === over.id);
    const reordered = arrayMove(modules, oldIndex, newIndex);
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
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <p className="text-xs text-muted-foreground">Curso</p>
          <h1 className="text-2xl font-bold text-foreground">{courseTitle}</h1>
        </div>
        <Button onClick={openAdd} className="ml-auto gap-2"><Plus className="h-4 w-4" /> Criar Módulo</Button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="h-16 rounded-lg bg-card animate-pulse" />)}</div>
      ) : modules.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">Nenhum módulo neste curso</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={modules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {modules.map((mod) => (
                <SortableModuleRow
                  key={mod.id}
                  mod={mod}
                  onEdit={() => openEdit(mod)}
                  onDelete={() => handleDelete(mod)}
                  onLessons={() => onManageLessons(mod.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">{editing ? "Editar Módulo" : "Criar Módulo"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Título *</Label>
              <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminModules;
