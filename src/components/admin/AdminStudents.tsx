import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Search, Plus, Check, Ban, BookOpen, Pencil, Trash2, Upload, Calendar,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface Student {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  plan_type: string;
  plan_expires_at: string | null;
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

const planLabels: Record<string, string> = {
  free: "Gratuito",
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
  vitalicio: "Vitalício",
};

const AdminStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [filterPlan, setFilterPlan] = useState("all");

  // Add/Edit dialog
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formPlanType, setFormPlanType] = useState("free");
  const [formPlanExpires, setFormPlanExpires] = useState("");
  const [saving, setSaving] = useState(false);

  // Enrollment dialog
  const [enrollStudent, setEnrollStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<string[]>([]);
  const [savingEnroll, setSavingEnroll] = useState(false);

  // Bulk import dialog
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkPlanType, setBulkPlanType] = useState("mensal");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkDefaultPassword, setBulkDefaultPassword] = useState("CriArte2024!");
  const [bulkEnrollCourses, setBulkEnrollCourses] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState<"update" | "import">("import");

  const fetchStudents = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, name, email, phone, status, plan_type, plan_expires_at, created_at")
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
    const { error } = await supabase.from("profiles").delete().eq("id", student.id);
    if (error) {
      toast.error("Erro ao remover aluno. Pode ser necessário remover pelo Supabase.");
    } else {
      toast.success("Aluno removido");
      fetchStudents();
    }
  };

  const calcExpiration = (planType: string): string | null => {
    if (planType === "free" || planType === "vitalicio") return null;
    const now = new Date();
    if (planType === "mensal") now.setMonth(now.getMonth() + 1);
    if (planType === "semestral") now.setMonth(now.getMonth() + 6);
    if (planType === "anual") now.setFullYear(now.getFullYear() + 1);
    return now.toISOString();
  };

  const openEditForm = (student: Student) => {
    setEditingStudent(student);
    setFormName(student.name);
    setFormEmail(student.email || "");
    setFormPhone(student.phone || "");
    setFormPassword("");
    setFormPlanType(student.plan_type);
    setFormPlanExpires(student.plan_expires_at ? student.plan_expires_at.split("T")[0] : "");
    setShowForm(true);
  };

  const openAddForm = () => {
    setEditingStudent(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormPassword("");
    setFormPlanType("free");
    setFormPlanExpires("");
    setShowForm(true);
  };

  const handleSaveStudent = async () => {
    if (!formName.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }
    setSaving(true);

    if (editingStudent) {
      const updates: Record<string, any> = {
        name: formName.trim(),
        plan_type: formPlanType,
        plan_expires_at: formPlanExpires ? new Date(formPlanExpires).toISOString() : null,
      };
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
      if (!formEmail.trim() || !formPassword.trim()) {
        toast.error("Email e senha são obrigatórios para criar aluno");
        setSaving(false);
        return;
      }
      toast.info("Para criar alunos manualmente, use o painel do Supabase Auth ou convide pelo email.");
    }

    setSaving(false);
    setShowForm(false);
  };

  // Quick plan update
  const updatePlan = async (student: Student, planType: string) => {
    const expiresAt = calcExpiration(planType);
    const { error } = await supabase
      .from("profiles")
      .update({ plan_type: planType, plan_expires_at: expiresAt })
      .eq("id", student.id);
    if (error) {
      toast.error("Erro ao atualizar plano");
    } else {
      toast.success(`Plano atualizado para ${planLabels[planType]}`);
      fetchStudents();
    }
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

  // Bulk update/import
  const handleBulkAction = async () => {
    setBulkProcessing(true);

    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes("@"));

    if (lines.length === 0) {
      toast.error("Cole os emails das alunas, um por linha");
      setBulkProcessing(false);
      return;
    }

    if (bulkMode === "import") {
      // Use edge function for bulk import (no rate limit)
      const users = lines.map((line) => {
        // Support format: email or email,name or email,name,plan
        const parts = line.split(/[,;\t]/).map((p) => p.trim());
        return {
          email: parts[0],
          name: parts[1] || undefined,
          planType: parts[2] || bulkPlanType,
        };
      });

      try {
        const { data, error } = await supabase.functions.invoke("bulk-import-users", {
          body: {
            users,
            defaultPassword: bulkDefaultPassword,
            enrollCourseIds: bulkEnrollCourses,
          },
        });

        if (error) throw error;

        const msg = [];
        if (data.created > 0) msg.push(`${data.created} criado(s)`);
        if (data.updated > 0) msg.push(`${data.updated} atualizado(s)`);
        if (data.errors?.length > 0) msg.push(`${data.errors.length} erro(s)`);

        toast.success(msg.join(", "));

        if (data.errors?.length > 0) {
          console.warn("Bulk import errors:", data.errors);
          toast.warning(`Erros: ${data.errors.slice(0, 3).join("; ")}${data.errors.length > 3 ? "..." : ""}`);
        }
      } catch (err: any) {
        toast.error("Erro na importação: " + (err.message || "Tente novamente"));
      }
    } else {
      // Original bulk update (for existing users only)
      const emails = lines.map((l) => l.split(/[,;\t]/)[0].trim().toLowerCase());
      const expiresAt = calcExpiration(bulkPlanType);
      let updated = 0;
      let notFound = 0;

      for (const email of emails) {
        const { data } = await supabase
          .from("profiles")
          .update({
            plan_type: bulkPlanType,
            plan_expires_at: expiresAt,
            status: "aprovado",
            active: true,
          })
          .eq("email", email)
          .select("id");

        if (data && data.length > 0) updated++;
        else notFound++;
      }

      toast.success(`${updated} atualizada(s). ${notFound > 0 ? `${notFound} não encontrada(s).` : ""}`);
    }

    setBulkProcessing(false);
    setShowBulkImport(false);
    setBulkText("");
    fetchStudents();
  };

  const isExpired = (student: Student) => {
    if (!student.plan_expires_at) return false;
    return new Date(student.plan_expires_at) < new Date();
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("pt-BR");
  };

  const filtered = students.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      (u.email && u.email.toLowerCase().includes(search.toLowerCase())) ||
      u.status.toLowerCase().includes(search.toLowerCase());
    const matchesPlan = filterPlan === "all" || u.plan_type === filterPlan;
    return matchesSearch && matchesPlan;
  });

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold text-foreground">Alunos</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowBulkImport(true)} className="gap-2">
            <Upload className="h-4 w-4" />
            Atualizar em Massa
          </Button>
          <Button onClick={openAddForm} className="gap-2">
            <Plus className="h-4 w-4" />
            Adicionar
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Pendentes", count: students.filter((u) => u.status === "pendente").length, color: "text-yellow-400" },
          { label: "Ativos", count: students.filter((u) => u.status === "aprovado").length, color: "text-green-400" },
          { label: "Bloqueados", count: students.filter((u) => u.status === "bloqueado").length, color: "text-red-400" },
          { label: "Expirados", count: students.filter((u) => isExpired(u)).length, color: "text-orange-400" },
          { label: "Total", count: students.length, color: "text-foreground" },
        ].map((stat) => (
          <div key={stat.label} className="bg-card rounded-lg p-3 border border-border text-center">
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.count}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="flex gap-3 flex-col sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card border-border h-11"
          />
        </div>
        <Select value={filterPlan} onValueChange={setFilterPlan}>
          <SelectTrigger className="w-full sm:w-40 bg-card border-border">
            <SelectValue placeholder="Plano" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos planos</SelectItem>
            <SelectItem value="free">Gratuito</SelectItem>
            <SelectItem value="mensal">Mensal</SelectItem>
            <SelectItem value="semestral">Semestral</SelectItem>
            <SelectItem value="anual">Anual</SelectItem>
            <SelectItem value="vitalicio">Vitalício</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Student List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((student) => (
            <div key={student.id} className={`bg-card border rounded-xl p-4 ${isExpired(student) ? "border-orange-500/40" : "border-border"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground text-sm truncate">{student.name}</p>
                  {student.email && <p className="text-xs text-muted-foreground truncate">{student.email}</p>}
                  {student.phone && <p className="text-xs text-muted-foreground">{student.phone}</p>}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`inline-block text-xs px-2 py-0.5 rounded-full ${statusColors[student.status] || ""}`}>
                      {student.status}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {planLabels[student.plan_type] || student.plan_type}
                    </span>
                    {student.plan_expires_at && (
                      <span className={`text-xs flex items-center gap-1 ${isExpired(student) ? "text-orange-400" : "text-muted-foreground"}`}>
                        <Calendar className="h-3 w-3" />
                        {isExpired(student) ? "Expirou" : "Expira"}: {formatDate(student.plan_expires_at)}
                      </span>
                    )}
                  </div>
                </div>
                {/* Quick plan change */}
                <Select value={student.plan_type} onValueChange={(v) => updatePlan(student, v)}>
                  <SelectTrigger className="w-28 h-8 text-xs bg-muted/30 border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Gratuito</SelectItem>
                    <SelectItem value="mensal">Mensal</SelectItem>
                    <SelectItem value="semestral">Semestral</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                    <SelectItem value="vitalicio">Vitalício</SelectItem>
                  </SelectContent>
                </Select>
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Plano</Label>
                <Select value={formPlanType} onValueChange={(v) => {
                  setFormPlanType(v);
                  if (v !== "free" && v !== "vitalicio" && !formPlanExpires) {
                    const exp = calcExpiration(v);
                    if (exp) setFormPlanExpires(exp.split("T")[0]);
                  }
                }}>
                  <SelectTrigger className="bg-muted/30 border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Gratuito</SelectItem>
                    <SelectItem value="mensal">Mensal</SelectItem>
                    <SelectItem value="semestral">Semestral</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                    <SelectItem value="vitalicio">Vitalício</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Expira em</Label>
                <Input
                  type="date"
                  value={formPlanExpires}
                  onChange={(e) => setFormPlanExpires(e.target.value)}
                  className="bg-muted/30 border-border"
                  disabled={formPlanType === "free" || formPlanType === "vitalicio"}
                />
              </div>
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

      {/* Bulk Import Dialog */}
      <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">Importar / Atualizar Alunos em Massa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Mode selector */}
            <div className="flex gap-2">
              <Button
                variant={bulkMode === "import" ? "default" : "outline"}
                size="sm"
                onClick={() => setBulkMode("import")}
                className="flex-1"
              >
                <Upload className="h-4 w-4 mr-1" />
                Importar Novos
              </Button>
              <Button
                variant={bulkMode === "update" ? "default" : "outline"}
                size="sm"
                onClick={() => setBulkMode("update")}
                className="flex-1"
              >
                <Pencil className="h-4 w-4 mr-1" />
                Atualizar Existentes
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">
              {bulkMode === "import"
                ? "Cria contas novas para emails que não existem e atualiza os que já existem. Sem limite de quantidade!"
                : "Atualiza o plano de alunas já cadastradas."}
            </p>

            <div>
              <Label>Tipo de Plano</Label>
              <Select value={bulkPlanType} onValueChange={setBulkPlanType}>
                <SelectTrigger className="bg-muted/30 border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensal">Mensal (30 dias)</SelectItem>
                  <SelectItem value="semestral">Semestral (6 meses)</SelectItem>
                  <SelectItem value="anual">Anual (12 meses)</SelectItem>
                  <SelectItem value="vitalicio">Vitalício (sem expiração)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {bulkMode === "import" && (
              <>
                <div>
                  <Label>Senha padrão</Label>
                  <Input
                    value={bulkDefaultPassword}
                    onChange={(e) => setBulkDefaultPassword(e.target.value)}
                    className="bg-muted/30 border-border"
                    placeholder="Senha para novos usuários"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Todos os novos usuários receberão esta senha. Podem alterar depois.</p>
                </div>

                <div>
                  <Label>Matricular nos cursos</Label>
                  <div className="space-y-2 mt-2 max-h-32 overflow-y-auto">
                    {courses.map((course) => (
                      <label key={course.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={bulkEnrollCourses.includes(course.id)}
                          onCheckedChange={() =>
                            setBulkEnrollCourses((prev) =>
                              prev.includes(course.id) ? prev.filter((id) => id !== course.id) : [...prev, course.id]
                            )
                          }
                        />
                        {course.title}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <Label>Emails (um por linha)</Label>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={bulkMode === "import"
                  ? "aluna1@email.com\naluna2@email.com, Maria\naluna3@email.com, Ana, anual"
                  : "aluna1@email.com\naluna2@email.com"}
                className="w-full min-h-[200px] p-3 rounded-lg bg-muted/30 border border-border text-sm text-foreground resize-y"
                disabled={bulkProcessing}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {bulkText.split("\n").filter((l) => l.trim().includes("@")).length} email(s) detectado(s)
                {bulkMode === "import" && " • Formato: email ou email,nome ou email,nome,plano"}
              </p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowBulkImport(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleBulkAction} disabled={bulkProcessing}>
                {bulkProcessing ? "Processando..." : bulkMode === "import" ? "Importar Todos" : "Atualizar Todos"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminStudents;
