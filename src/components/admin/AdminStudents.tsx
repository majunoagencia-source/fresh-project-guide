import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Search, Plus, Check, Ban, BookOpen, Pencil, Trash2, Key, X,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface Student {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  plan_type: string;
  created_at: string;
}

interface Course {
  id: string;
  title: string;
}

const statusColors: Record<string, string> = {
  pendente: "bg-yellow-500/20 text-yellow-400",
  aprovado: "bg-green-500/20 text-green-400",
  bloqueado: "bg-red-500/20 text-red-400",
};

const AdminStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Add/Edit dialog
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [saving, setSaving] = useState(false);

  // Enrollment dialog
  const [enrollStudent, setEnrollStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<string[]>([]);
  const [savingEnroll, setSavingEnroll] = useState(false);

  const fetchStudents = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, name, email, phone, status, plan_type, created_at")
      .order("created_at", { ascending: false });
    setStudents((data as Student[]) || []);
    setLoading(false);
  };

  const fetchCourses = async () => {
    const { data } = await supabase.from("courses").select("id, title").order("title");
    setCourses(data || []);
  };

  useEffect(() => {
    fetchStudents();
    fetchCourses();
  }, []);

  const updateStatus = async (userId: string, status: string) => {
    const { error } = await supabase
      .from("profiles")
      .update({ status, active: status === "aprovado" })
      .eq("id", userId);
    if (error) {
      toast.error("Erro ao atualizar status");
    } else {
      toast.success(`Aluno ${status}`);
      fetchStudents();
    }
  };

  const deleteStudent = async (student: Student) => {
    if (!confirm(`Remover aluno "${student.name}"? Essa ação não pode ser desfeita.`)) return;
    // We can only delete the profile. Auth user deletion requires admin API.
    const { error } = await supabase.from("profiles").delete().eq("id", student.id);
    if (error) {
      toast.error("Erro ao remover aluno. Pode ser necessário remover pelo Supabase.");
    } else {
      toast.success("Aluno removido");
      fetchStudents();
    }
  };

  const openEditForm = (student: Student) => {
    setEditingStudent(student);
    setFormName(student.name);
    setFormEmail(student.email || "");
    setFormPhone(student.phone || "");
    setFormPassword("");
    setShowForm(true);
  };

  const openAddForm = () => {
    setEditingStudent(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormPassword("");
    setShowForm(true);
  };

  const handleSaveStudent = async () => {
    if (!formName.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }
    setSaving(true);

    if (editingStudent) {
      // Update profile
      const updates: Record<string, string> = { name: formName.trim() };
      if (formPhone) updates.phone = formPhone.trim();
      if (formEmail) updates.email = formEmail.trim();

      const { error } = await supabase.from("profiles").update(updates).eq("id", editingStudent.id);
      if (error) {
        toast.error("Erro ao atualizar aluno");
      } else {
        toast.success("Aluno atualizado");
        fetchStudents();
      }
    } else {
      // Create new student via Supabase auth
      if (!formEmail.trim() || !formPassword.trim()) {
        toast.error("Email e senha são obrigatórios para criar aluno");
        setSaving(false);
        return;
      }
      toast.info("Para criar alunos manualmente, use o painel do Supabase Auth ou o assistente de IA.");
    }

    setSaving(false);
    setShowForm(false);
  };

  // Enrollment management
  const openEnrollments = async (student: Student) => {
    setEnrollStudent(student);
    const { data } = await supabase
      .from("enrollments")
      .select("course_id")
      .eq("user_id", student.id);
    setEnrollments((data || []).map((e) => e.course_id));
  };

  const toggleEnrollment = (courseId: string) => {
    setEnrollments((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const saveEnrollments = async () => {
    if (!enrollStudent) return;
    setSavingEnroll(true);

    await supabase.from("enrollments").delete().eq("user_id", enrollStudent.id);

    if (enrollments.length > 0) {
      const rows = enrollments.map((course_id) => ({
        user_id: enrollStudent.id,
        course_id,
      }));
      await supabase.from("enrollments").insert(rows);
    }

    toast.success("Acessos atualizados");
    setSavingEnroll(false);
    setEnrollStudent(null);
  };

  const filtered = students.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      (u.email && u.email.toLowerCase().includes(search.toLowerCase())) ||
      u.status.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">Alunos</h1>
        <Button onClick={openAddForm} className="gap-2">
          <Plus className="h-4 w-4" />
          Adicionar
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Pendentes", count: students.filter((u) => u.status === "pendente").length, color: "text-yellow-400" },
          { label: "Ativos", count: students.filter((u) => u.status === "aprovado").length, color: "text-green-400" },
          { label: "Bloqueados", count: students.filter((u) => u.status === "bloqueado").length, color: "text-red-400" },
        ].map((stat) => (
          <div key={stat.label} className="bg-card rounded-lg p-3 border border-border text-center">
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.count}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-card border-border h-11"
        />
      </div>

      {/* Student List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((student) => (
            <div key={student.id} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground text-sm truncate">{student.name}</p>
                  {student.email && <p className="text-xs text-muted-foreground truncate">{student.email}</p>}
                  {student.phone && <p className="text-xs text-muted-foreground">{student.phone}</p>}
                  <span className={`inline-block text-xs px-2 py-0.5 rounded-full mt-1 ${statusColors[student.status] || ""}`}>
                    {student.status}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {student.status !== "aprovado" && (
                  <Button size="sm" className="h-8 text-xs gap-1" onClick={() => updateStatus(student.id, "aprovado")}>
                    <Check className="h-3 w-3" /> Aprovar
                  </Button>
                )}
                {student.status !== "bloqueado" && (
                  <Button size="sm" variant="destructive" className="h-8 text-xs gap-1" onClick={() => updateStatus(student.id, "bloqueado")}>
                    <Ban className="h-3 w-3" /> Bloquear
                  </Button>
                )}
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => openEnrollments(student)}>
                  <BookOpen className="h-3 w-3" /> Cursos
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => openEditForm(student)}>
                  <Pencil className="h-3 w-3" /> Editar
                </Button>
                <Button size="sm" variant="ghost" className="h-8 text-xs gap-1 text-destructive hover:text-destructive" onClick={() => deleteStudent(student)}>
                  <Trash2 className="h-3 w-3" /> Remover
                </Button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Nenhum aluno encontrado</p>
          )}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editingStudent ? "Editar Aluno" : "Adicionar Aluno"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label>Email *</Label>
              <Input value={formEmail} onChange={(e) => setFormEmail(e.target.value)} type="email" className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            {!editingStudent && (
              <div>
                <Label>Senha *</Label>
                <Input value={formPassword} onChange={(e) => setFormPassword(e.target.value)} type="password" className="bg-muted/30 border-border" />
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveStudent} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enrollment Dialog */}
      <Dialog open={!!enrollStudent} onOpenChange={() => setEnrollStudent(null)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Cursos de {enrollStudent?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {courses.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum curso cadastrado</p>
            ) : (
              courses.map((course) => (
                <label key={course.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer">
                  <Checkbox
                    checked={enrollments.includes(course.id)}
                    onCheckedChange={() => toggleEnrollment(course.id)}
                  />
                  <span className="text-sm text-foreground">{course.title}</span>
                </label>
              ))
            )}
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setEnrollStudent(null)}>Cancelar</Button>
            <Button className="flex-1" onClick={saveEnrollments} disabled={savingEnroll}>
              {savingEnroll ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminStudents;
