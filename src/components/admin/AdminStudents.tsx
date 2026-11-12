import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Search, Plus, Check, Ban, BookOpen, Pencil, Trash2, Upload, Calendar,
  KeyRound, CheckSquare, Users, Filter, ChevronDown, Shield, ShieldOff, MessageCircle,
  Eye,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Student {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  status: string;
  active: boolean;
  plan_type: string;
  plan_expires_at: string | null;
  created_at: string;
}

interface Course {
  id: string;
  title: string;
}

interface StudentStats {
  pending: number;
  active: number;
  expired: number;
  blocked: number;
  total: number;
}

const statusColors: Record<string, string> = {
  pendente: "bg-yellow-500/20 text-yellow-400",
  aprovado: "bg-green-500/20 text-green-400",
  bloqueado: "bg-red-500/20 text-red-400",
};

const KNOWN_COURSE_IDS: Record<string, string> = {
  "3e1e928a-68d0-4c70-a39a-504bd547dc67": "Curso Bíblia",
  "a1000000-0000-0000-0000-000000000002": "Curso Canva",
  "a1000000-0000-0000-0000-000000000001": "Arquivos",
};

const planLabels: Record<string, string> = {
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
  free: "Sem plano",
  none: "Sem plano",
};

const calcExpiration = (planType: string): string | null => {
  const now = new Date();
  if (planType === "semestral") now.setMonth(now.getMonth() + 6);
  else if (planType === "anual") now.setFullYear(now.getFullYear() + 1);
  else return null;
  // Use noon UTC to avoid timezone day-shift
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T12:00:00.000Z`;
};

const formatPlanDate = (dateStr: string | null) => {
  if (!dateStr) return "—";
  const isoDate = dateStr.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!isoDate) return new Date(dateStr).toLocaleDateString("pt-BR");
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
};

const AdminStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState<StudentStats>({ pending: 0, active: 0, expired: 0, blocked: 0, total: 0 });
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [filterPlan, setFilterPlan] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSubscription, setFilterSubscription] = useState("all");
  const [filterCourse, setFilterCourse] = useState("all");
  const [courseEnrollments, setCourseEnrollments] = useState<Record<string, string[]>>({});

  // Pagination
  const [page, setPage] = useState(0);
  const [pageSize] = useState(50);
  const [hasMore, setHasMore] = useState(true);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Add/Edit dialog
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formWhatsapp, setFormWhatsapp] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formPlanType, setFormPlanType] = useState("semestral");
  const [formPlanExpires, setFormPlanExpires] = useState("");
  const [formIsCortesia, setFormIsCortesia] = useState(false);
  const [formCortesiaBase, setFormCortesiaBase] = useState<"semestral" | "anual">("semestral");
  const [formStatus, setFormStatus] = useState("aprovado");
  const [formEnrollCourses, setFormEnrollCourses] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Enrollment dialog
  const [enrollStudent, setEnrollStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<string[]>([]);
  const [savingEnroll, setSavingEnroll] = useState(false);

  // Bulk import dialog
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkPlanType, setBulkPlanType] = useState("semestral");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkDefaultPassword, setBulkDefaultPassword] = useState("CriArte2024!");
  const [bulkEnrollCourses, setBulkEnrollCourses] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState<"update" | "import">("import");

  // Bulk action dialogs
  const [bulkActionDialog, setBulkActionDialog] = useState<string | null>(null);
  const [bulkCourseId, setBulkCourseId] = useState("");
  const [bulkPlanChange, setBulkPlanChange] = useState("semestral");
  const [bulkActing, setBulkActing] = useState(false);

  // Confirm dialogs
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmResetPassword, setConfirmResetPassword] = useState<Student | null>(null);

  // Access audit modal
  const [accessStudent, setAccessStudent] = useState<Student | null>(null);
  const [accessPurchases, setAccessPurchases] = useState<{ course_id: string; lifetime: boolean; expires_at: string | null; purchase_type: string }[]>([]);

  const fetchStudents = async (isInitial = false) => {
    const nowIso = new Date().toISOString();
    setLoading(true);

    try {
      const currentPage = isInitial ? 0 : page;
      const from = currentPage * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from("profiles")
        .select("id, name, email, phone, whatsapp_number, status, active, plan_type, plan_expires_at, created_at")
        .order("created_at", { ascending: false })
        .range(from, to);

      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
      }

      // Contadores globais só na primeira página e sem busca (não mudam ao paginar/buscar).
      const needStats = isInitial && !search;
      const none = Promise.resolve({ count: null as number | null });
      const [studentsRes, totalRes, activeRes, expiredRes, blockedRes] = await Promise.all([
        query,
        !needStats ? none : supabase.from("profiles").select("id", { count: "exact", head: true }),
        !needStats ? none : supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "aprovado").gte("plan_expires_at", nowIso),
        !needStats ? none : supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "aprovado").lt("plan_expires_at", nowIso),
        !needStats ? none : supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "bloqueado"),
      ]);

      if (studentsRes.error) throw studentsRes.error;

      const newStudents = (studentsRes.data as Student[]) || [];
      setStudents(isInitial ? newStudents : [...students, ...newStudents]);
      setHasMore(newStudents.length === pageSize);
      if (isInitial) setPage(0);

      if (needStats) {
      const total = totalRes.count || 0;
      const active = activeRes.count || 0;
      const expired = expiredRes.count || 0;
      const blocked = blockedRes.count || 0;

      setStats({
        total,
        active,
        expired,
        blocked,
        pending: Math.max(0, total - active - expired - blocked),
      });
      }
    } catch (err) {
      console.error("Error fetching students:", err);
      toast.error("Erro ao carregar alunos");
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    const { data } = await supabase.from("courses").select("id, title").order("title");
    setCourses(data || []);
  };

  const fetchAllEnrollments = async () => {
    const { data } = await supabase.from("enrollments").select("user_id, course_id");
    const map: Record<string, string[]> = {};
    (data || []).forEach((e) => {
      if (!map[e.user_id]) map[e.user_id] = [];
      map[e.user_id].push(e.course_id);
    });
    setCourseEnrollments(map);
  };

  // Cursos e matrículas não dependem da busca: carregar uma vez (e após edições).
  useEffect(() => {
    fetchCourses();
    fetchAllEnrollments();
  }, []);

  useEffect(() => {
    fetchStudents(true);
  }, [search]);

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1);
    }
  };

  useEffect(() => {
    if (page > 0) {
      fetchStudents(false);
    }
  }, [page]);

  const isExpired = (student: Student) => {
    if (student.status !== "aprovado" || !student.plan_expires_at) return false;
    return new Date(student.plan_expires_at) < new Date();
  };

  const getSubscriptionStatus = (student: Student) => {
    if (!student.plan_expires_at) return "sem_plano";
    return new Date(student.plan_expires_at) < new Date() ? "vencida" : "ativa";
  };

  const getClassification = (u: Student) => {
    if (u.status === "bloqueado") return "bloqueado";
    if (u.status === "aprovado" && u.plan_expires_at && new Date(u.plan_expires_at) >= new Date()) return "ativo";
    if (u.status === "aprovado" && u.plan_expires_at && new Date(u.plan_expires_at) < new Date()) return "expirado";
    return "pendente";
  };

  const isPaidPlan = (pt: string) => ["mensal", "semestral", "anual"].includes(pt);
  const isAvulso = (u: Student) => !isPaidPlan(u.plan_type) && (courseEnrollments[u.id]?.length || 0) > 0;

  const filtered = useMemo(() => {
    return students.filter((u) => {
      const matchesSearch =
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        (u.email && u.email.toLowerCase().includes(search.toLowerCase()));

      let matchesPlan = true;
      if (filterPlan === "mensal" || filterPlan === "semestral" || filterPlan === "anual") {
        matchesPlan = u.plan_type === filterPlan;
      } else if (filterPlan === "avulso") {
        matchesPlan = isAvulso(u);
      } else if (filterPlan.startsWith("course:")) {
        const cid = filterPlan.replace("course:", "");
        matchesPlan = (courseEnrollments[u.id] || []).includes(cid);
      }

      const classification = getClassification(u);
      const matchesStatus = filterStatus === "all" || filterStatus === u.status || filterStatus === classification;
      const matchesCourse = filterCourse === "all" || (courseEnrollments[u.id] || []).includes(filterCourse);
      const matchesSubscription = filterSubscription === "all" || getSubscriptionStatus(u) === filterSubscription;
      return matchesSearch && matchesPlan && matchesStatus && matchesCourse && matchesSubscription;
    });
  }, [students, search, filterPlan, filterStatus, filterSubscription, filterCourse, courseEnrollments]);

  const getCourseName = (courseId: string) => {
    if (KNOWN_COURSE_IDS[courseId]) return KNOWN_COURSE_IDS[courseId];
    const c = courses.find((c) => c.id === courseId);
    return c?.title || courseId.slice(0, 8);
  };

  const openAccessAudit = async (student: Student) => {
    setAccessStudent(student);
    const { data } = await supabase
      .from("course_purchases")
      .select("course_id, lifetime, expires_at, purchase_type")
      .eq("user_id", student.id);
    setAccessPurchases(data || []);
  };

  const openWhatsApp = (student: Student) => {
    const number = student.whatsapp_number || student.phone;
    if (!number) {
      toast.error("Aluno sem número de WhatsApp cadastrado");
      return;
    }
    const cleanNumber = number.replace(/\D/g, "");
    const message = encodeURIComponent(
      `Olá, tudo bem?\n\nIdentificamos que sua assinatura na plataforma Criar Arte com Propósito está vencida.\n\nPara continuar acessando os cursos, renove seu plano no link abaixo:\n\nhttps://criartecomproposito.com.br/planos\n\nCaso já tenha realizado o pagamento, desconsidere esta mensagem.`
    );
    window.open(`https://wa.me/${cleanNumber}?text=${message}`, "_blank");
  };

  const openBulkWhatsApp = () => {
    const expiredStudents = filtered.filter((s) => isExpired(s) && (s.whatsapp_number || s.phone));
    if (expiredStudents.length === 0) {
      toast.error("Nenhum aluno vencido com WhatsApp cadastrado");
      return;
    }
    // Open up to 10 at a time to avoid popup blockers
    const batch = expiredStudents.slice(0, 10);
    batch.forEach((s) => openWhatsApp(s));
    if (expiredStudents.length > 10) {
      toast.info(`Abrindo ${batch.length} de ${expiredStudents.length} — repita para os próximos`);
    } else {
      toast.success(`${batch.length} conversa(s) aberta(s)`);
    }
  };

  // Selection helpers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const selectedStudents = filtered.filter((s) => selectedIds.has(s.id));

  // ── Individual actions ──
  const updateStatus = async (userId: string, status: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: {
          action: "update_user",
          userId,
          updates: { status, active: status === "aprovado" },
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(`Aluno ${status}`);
      await fetchStudents();
    } catch (err: any) {
      toast.error("Erro ao atualizar status: " + (err.message || "Tente novamente"));
    }
  };

  const handleResetPassword = async (student: Student) => {
    if (!student.email) { toast.error("Aluno sem email"); return; }
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: { action: "reset_password", email: student.email },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(`Email de redefinição enviado para ${student.email}`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Tente novamente"));
    }
    setConfirmResetPassword(null);
  };

  const handleDeleteStudent = async (student: Student) => {
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: { action: "delete_users", userIds: [student.id] },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success("Aluno removido");
      fetchStudents();
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Tente novamente"));
    }
    setConfirmDelete(null);
  };

  const updatePlan = async (student: Student, planType: string) => {
    const expiresAt = calcExpiration(planType);

    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: {
          action: "update_user",
          userId: student.id,
          updates: { plan_type: planType, plan_expires_at: expiresAt },
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(`Plano → ${planLabels[planType]}`);
      await fetchStudents();
    } catch (err: any) {
      toast.error("Erro ao atualizar plano: " + (err.message || "Tente novamente"));
    }
  };

  // ── Create / Edit ──
  const openAddForm = () => {
    setEditingStudent(null);
    setFormName(""); setFormEmail(""); setFormPhone(""); setFormWhatsapp(""); setFormPassword("");
    setFormPlanType("semestral"); setFormPlanExpires(""); setFormStatus("aprovado");
    setFormIsCortesia(false); setFormCortesiaBase("semestral");
    setFormEnrollCourses([]);
    setShowForm(true);
  };

  const openEditForm = async (student: Student) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, name, email, phone, whatsapp_number, status, active, plan_type, plan_expires_at, created_at")
      .eq("id", student.id)
      .single();

    if (error || !data) {
      toast.error("Erro ao carregar dados atualizados do aluno");
      return;
    }

    const latestStudent = data as Student;

    setEditingStudent(latestStudent);
    setFormName(latestStudent.name);
    setFormEmail(latestStudent.email || "");
    setFormPhone(latestStudent.phone || "");
    setFormWhatsapp(latestStudent.whatsapp_number || "");
    setFormPassword("");
    setFormPlanType(["mensal", "semestral", "anual", "free"].includes(latestStudent.plan_type) ? latestStudent.plan_type : "free");
      setFormPlanExpires(latestStudent.plan_expires_at?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "");
    setFormStatus(latestStudent.status);
    setFormIsCortesia(false);
    setFormCortesiaBase(latestStudent.plan_type === "anual" ? "anual" : "semestral");
    setFormEnrollCourses(courseEnrollments[latestStudent.id] || []);
    setShowForm(true);
  };

  const handleSaveStudent = async () => {
    if (!formName.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }

    // Resolve cortesia → plano-base + data obrigatória
    const effectivePlanType = formIsCortesia ? formCortesiaBase : formPlanType;
    if (formIsCortesia && !formPlanExpires) {
      toast.error("Cortesia / Acesso manual exige uma data de expiração.");
      return;
    }

    setSaving(true);

    try {
      if (editingStudent) {
        const updates: Record<string, any> = {
          name: formName.trim(),
          phone: formPhone.trim() || null,
          whatsapp_number: formWhatsapp.trim() || null,
          status: formStatus,
          active: formStatus === "aprovado",
        };

        // Só envia plan_type/plan_expires_at quando o admin de fato alterou.
        // Preserva mensal legado sem reenviar plan_type="mensal".
        const originalPlan = editingStudent.plan_type;
        const originalDate = editingStudent.plan_expires_at?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "";
        const planChanged = effectivePlanType !== originalPlan;
        const dateChanged = (formPlanExpires || "") !== originalDate;

        if (planChanged) {
          updates.plan_type = effectivePlanType;
          updates.plan_expires_at = effectivePlanType === "free"
            ? null
            : (formPlanExpires ? `${formPlanExpires}T12:00:00.000Z` : calcExpiration(effectivePlanType));
        } else if (dateChanged && effectivePlanType !== "free") {
          updates.plan_expires_at = formPlanExpires ? `${formPlanExpires}T12:00:00.000Z` : null;
        }

        const { data, error } = await supabase.functions.invoke("admin-manage-user", {
          body: {
            action: "update_user",
            userId: editingStudent.id,
            updates,
          },
        });

        // Surface real error message instead of "non-2xx"
        if (error) {
          let detail = error.message;
          try {
            const ctx: any = (error as any).context;
            const txt = ctx?.body ? (typeof ctx.body === "string" ? ctx.body : await ctx.text?.()) : null;
            if (txt) {
              const j = JSON.parse(txt);
              if (j?.error) detail = j.error;
            }
          } catch {}
          throw new Error(detail);
        }
        if (data?.error) throw new Error(data.error);

        // Sync enrollments
        await supabase.from("enrollments").delete().eq("user_id", editingStudent.id);
        if (formEnrollCourses.length > 0) {
          await supabase.from("enrollments").insert(
            formEnrollCourses.map((cid) => ({ user_id: editingStudent.id, course_id: cid }))
          );
        }

        // Sync course_purchases (individual access)
        await supabase.from("course_purchases").delete().eq("user_id", editingStudent.id).eq("purchase_type", "admin");
        if (formEnrollCourses.length > 0) {
          await supabase.from("course_purchases").insert(
            formEnrollCourses.map((cid) => ({
              user_id: editingStudent.id,
              course_id: cid,
              lifetime: true,
              purchase_type: "admin",
            }))
          );
        }

        toast.success("Aluno atualizado");
        await Promise.all([fetchStudents(true), fetchAllEnrollments()]);
        setShowForm(false);
        return;
      }

      if (!formEmail.trim() || !formPassword.trim()) {
        toast.error("Email e senha são obrigatórios para criar aluno");
        return;
      }

      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: {
          action: "create_user",
          email: formEmail.trim(),
          password: formPassword,
          name: formName.trim(),
          planType: effectivePlanType,
          status: formStatus,
          enrollCourseIds: formEnrollCourses,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Cortesia: força a data customizada após criação (override já é aplicado pelo backend)
      if (formIsCortesia && data?.userId && formPlanExpires) {
        const expIso = `${formPlanExpires}T12:00:00.000Z`;
        const { error: upErr } = await supabase.functions.invoke("admin-manage-user", {
          body: {
            action: "update_user",
            userId: data.userId,
            updates: { plan_type: effectivePlanType, plan_expires_at: expIso, status: formStatus, active: formStatus === "aprovado" },
          },
        });
        if (upErr) throw upErr;
      }

      toast.success(formIsCortesia ? "Aluno criado como Cortesia!" : "Aluno criado com sucesso!");
      await Promise.all([fetchStudents(true), fetchAllEnrollments()]);
      setShowForm(false);
    } catch (err: any) {
      toast.error("Erro ao salvar: " + (err.message || "Tente novamente"));
    } finally {
      setSaving(false);
    }
  };

  // ── Enrollment dialog ──
  const openEnrollments = async (student: Student) => {
    setEnrollStudent(student);
    // Merge enrollments + course_purchases to show all access sources
    const [{ data: enrollData }, { data: purchaseData }] = await Promise.all([
      supabase.from("enrollments").select("course_id").eq("user_id", student.id),
      supabase.from("course_purchases").select("course_id").eq("user_id", student.id),
    ]);
    const courseIds = new Set([
      ...(enrollData || []).map((e) => e.course_id),
      ...(purchaseData || []).map((p) => p.course_id),
    ]);
    setEnrollments(Array.from(courseIds));
  };

  const toggleEnrollment = (courseId: string) => {
    setEnrollments((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const saveEnrollments = async () => {
    if (!enrollStudent) return;
    setSavingEnroll(true);

    // Sync enrollments
    await supabase.from("enrollments").delete().eq("user_id", enrollStudent.id);
    if (enrollments.length > 0) {
      await supabase.from("enrollments").insert(
        enrollments.map((course_id) => ({ user_id: enrollStudent.id, course_id }))
      );
    }

    // Sync course_purchases — remove all admin/auto-enroll, then re-insert selected
    await supabase.from("course_purchases").delete().eq("user_id", enrollStudent.id).in("purchase_type", ["admin", "auto-enroll"]);
    if (enrollments.length > 0) {
      await supabase.from("course_purchases").insert(
        enrollments.map((course_id) => ({
          user_id: enrollStudent.id,
          course_id,
          lifetime: true,
          purchase_type: "admin",
        }))
      );
    }

    toast.success("Acessos atualizados");
    setSavingEnroll(false);
    setEnrollStudent(null);
    fetchAllEnrollments();
  };

  // ── Bulk actions ──
  const executeBulkAction = async () => {
    if (selectedIds.size === 0) return;
    setBulkActing(true);
    const ids = Array.from(selectedIds);

    try {
      switch (bulkActionDialog) {
        case "block": {
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: { action: "bulk_update", userIds: ids, updates: { status: "bloqueado", active: false } },
          });
          if (error) throw error;
          toast.success(`${data.updated} aluno(s) bloqueado(s)`);
          break;
        }
        case "unblock": {
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: { action: "bulk_update", userIds: ids, updates: { status: "aprovado", active: true } },
          });
          if (error) throw error;
          toast.success(`${data.updated} aluno(s) desbloqueado(s)`);
          break;
        }
        case "change_plan": {
          const exp = calcExpiration(bulkPlanChange);
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: { action: "bulk_update", userIds: ids, updates: { plan_type: bulkPlanChange, plan_expires_at: exp } },
          });
          if (error) throw error;
          toast.success(`${data.updated} aluno(s) com plano atualizado`);
          break;
        }
        case "add_course": {
          if (!bulkCourseId) { toast.error("Selecione um curso"); setBulkActing(false); return; }
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: { action: "bulk_enroll", userIds: ids, courseId: bulkCourseId, remove: false },
          });
          if (error) throw error;
          toast.success(`${data.success} aluno(s) matriculado(s)`);
          fetchAllEnrollments();
          break;
        }
        case "remove_course": {
          if (!bulkCourseId) { toast.error("Selecione um curso"); setBulkActing(false); return; }
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: { action: "bulk_enroll", userIds: ids, courseId: bulkCourseId, remove: true },
          });
          if (error) throw error;
          toast.success(`${data.success} aluno(s) removido(s) do curso`);
          fetchAllEnrollments();
          break;
        }
        case "reset_passwords": {
          let success = 0, errors = 0;
          for (const s of selectedStudents) {
            if (!s.email) { errors++; continue; }
            try {
              const { data, error } = await supabase.functions.invoke("admin-manage-user", {
                body: { action: "reset_password", email: s.email },
              });
              if (error || data?.error) errors++;
              else success++;
            } catch { errors++; }
          }
          toast.success(`${success} email(s) enviado(s)${errors > 0 ? `, ${errors} erro(s)` : ""}`);
          break;
        }
      }
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Tente novamente"));
    }

    setBulkActing(false);
    setBulkActionDialog(null);
    setBulkCourseId("");
    setSelectedIds(new Set());
    fetchStudents();
  };

  const handleBulkDelete = async () => {
    setBulkActing(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: { action: "delete_users", userIds: Array.from(selectedIds) },
      });
      if (error) throw error;
      toast.success(`${data.deleted} aluno(s) removido(s)${data.errors?.length > 0 ? `, ${data.errors.length} erro(s)` : ""}`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Tente novamente"));
    }
    setBulkActing(false);
    setConfirmBulkDelete(false);
    setSelectedIds(new Set());
    fetchStudents();
  };

  // ── Bulk import ──
  const handleBulkAction = async () => {
    setBulkProcessing(true);
    const lines = bulkText.split("\n").map((l) => l.trim()).filter((l) => l.includes("@"));

    if (lines.length === 0) {
      toast.error("Cole os emails das alunas, um por linha");
      setBulkProcessing(false);
      return;
    }

    if (bulkMode === "import") {
      const users = lines.map((line) => {
        const parts = line.split(/[,;\t]/).map((p) => p.trim());
        const rawPlan = parts[2]?.toLowerCase();
        const rawStatus = parts[3]?.toLowerCase();
        const normalizedPlan = ["mensal", "semestral", "anual"].includes(rawPlan || "") ? rawPlan : bulkPlanType;
        const normalizedStatus = ["aprovado", "pendente", "bloqueado"].includes(rawStatus || "") ? rawStatus : undefined;

        return {
          email: parts[0],
          name: parts[1] || undefined,
          planType: normalizedPlan,
          status: normalizedStatus,
        };
      });

      try {
        const { data, error } = await supabase.functions.invoke("bulk-import-users", {
          body: { users, defaultPassword: bulkDefaultPassword, enrollCourseIds: bulkEnrollCourses },
        });
        if (error) throw error;
        const msg = [];
        if (data.created > 0) msg.push(`${data.created} criado(s)`);
        if (data.updated > 0) msg.push(`${data.updated} atualizado(s)`);
        if (data.errors?.length > 0) msg.push(`${data.errors.length} erro(s)`);
        toast.success(msg.join(", "));
        if (data.errors?.length > 0) {
          toast.warning(`Erros: ${data.errors.slice(0, 3).join("; ")}${data.errors.length > 3 ? "..." : ""}`);
        }
      } catch (err: any) {
        toast.error("Erro na importação: " + (err.message || "Tente novamente"));
      }
    } else {
      const emails = lines.map((l) => l.split(/[,;\t]/)[0].trim().toLowerCase());
      const expiresAt = calcExpiration(bulkPlanType);

      try {
        const { data: matchingProfiles, error: lookupError } = await supabase
          .from("profiles")
          .select("id, email")
          .in("email", emails);

        if (lookupError) throw lookupError;

        const userIds = (matchingProfiles || []).map((profile) => profile.id);
        const foundEmails = new Set(
          (matchingProfiles || [])
            .map((profile) => profile.email?.toLowerCase())
            .filter((email): email is string => Boolean(email))
        );

        if (userIds.length > 0) {
          const { data, error } = await supabase.functions.invoke("admin-manage-user", {
            body: {
              action: "bulk_update",
              userIds,
              updates: {
                plan_type: bulkPlanType,
                plan_expires_at: expiresAt,
                status: "aprovado",
                active: true,
              },
            },
          });

          if (error) throw error;
          if (data?.error) throw new Error(data.error);
        }

        const notFound = emails.filter((email) => !foundEmails.has(email)).length;
        toast.success(`${userIds.length} atualizada(s).${notFound > 0 ? ` ${notFound} não encontrada(s).` : ""}`);
      } catch (err: any) {
        toast.error("Erro na atualização em lote: " + (err.message || "Tente novamente"));
      }
    }

    setBulkProcessing(false);
    setShowBulkImport(false);
    setBulkText("");
    fetchStudents();
    fetchAllEnrollments();
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Users className="h-6 w-6" /> Alunos
        </h1>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="gap-2" onClick={openBulkWhatsApp}>
            <MessageCircle className="h-4 w-4" /> Cobrar Vencidos
          </Button>
          <Button variant="outline" onClick={() => setShowBulkImport(true)} size="sm" className="gap-2">
            <Upload className="h-4 w-4" /> Importar
          </Button>
          <Button onClick={openAddForm} size="sm" className="gap-2">
            <Plus className="h-4 w-4" /> Adicionar
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Pendentes", count: stats.pending, color: "text-yellow-400" },
          { label: "Ativos", count: stats.active, color: "text-green-400" },
          { label: "Bloqueados", count: stats.blocked, color: "text-red-400" },
          { label: "Expirados", count: stats.expired, color: "text-orange-400" },
          { label: "Total", count: stats.total, color: "text-foreground" },
        ].map((stat) => (
          <div key={stat.label} className="bg-card rounded-lg p-3 border border-border text-center">
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.count}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex gap-3 flex-col sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome ou email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-card border-border h-10" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-36 bg-card border-border">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="ativo">Ativo</SelectItem>
            <SelectItem value="expirado">Expirado</SelectItem>
            <SelectItem value="bloqueado">Bloqueado</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterPlan} onValueChange={setFilterPlan}>
          <SelectTrigger className="w-full sm:w-44 bg-card border-border">
            <SelectValue placeholder="Plano" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos planos</SelectItem>
            <SelectItem value="mensal">Mensal</SelectItem>
            <SelectItem value="semestral">Semestral</SelectItem>
            <SelectItem value="anual">Anual</SelectItem>
            <SelectItem value="avulso">Produtos avulsos</SelectItem>
            {Object.entries(KNOWN_COURSE_IDS).map(([id, label]) => (
              <SelectItem key={id} value={`course:${id}`}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterSubscription} onValueChange={setFilterSubscription}>
          <SelectTrigger className="w-full sm:w-40 bg-card border-border">
            <SelectValue placeholder="Assinatura" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas assinaturas</SelectItem>
            <SelectItem value="ativa">Ativa</SelectItem>
            <SelectItem value="vencida">Vencida</SelectItem>
            <SelectItem value="sem_plano">Sem plano</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterCourse} onValueChange={setFilterCourse}>
          <SelectTrigger className="w-full sm:w-44 bg-card border-border">
            <SelectValue placeholder="Curso" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos cursos</SelectItem>
            {courses.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 flex items-center justify-between flex-wrap gap-2">
          <span className="text-sm font-medium text-foreground">
            {selectedIds.size} aluno(s) selecionado(s)
          </span>
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("block")}>
              <Ban className="h-3 w-3" /> Bloquear
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("unblock")}>
              <ShieldOff className="h-3 w-3" /> Desbloquear
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("change_plan")}>
              <Shield className="h-3 w-3" /> Alterar Plano
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("add_course")}>
              <BookOpen className="h-3 w-3" /> Adicionar Curso
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("remove_course")}>
              <BookOpen className="h-3 w-3" /> Remover Curso
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setBulkActionDialog("reset_passwords")}>
              <KeyRound className="h-3 w-3" /> Redefinir Senhas
            </Button>
            <Button size="sm" variant="destructive" className="h-8 text-xs gap-1" onClick={() => setConfirmBulkDelete(true)}>
              <Trash2 className="h-3 w-3" /> Excluir
            </Button>
          </div>
        </div>
      )}

      {/* Student List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-2">
          {/* Select all header */}
          {filtered.length > 0 && (
            <div className="flex items-center gap-3 px-4 py-2">
              <Checkbox
                checked={selectedIds.size === filtered.length && filtered.length > 0}
                onCheckedChange={toggleSelectAll}
              />
              <span className="text-xs text-muted-foreground">Selecionar todos ({filtered.length})</span>
            </div>
          )}

          {filtered.map((student) => (
            <div key={student.id} className={`bg-card border rounded-xl p-4 transition-colors ${isExpired(student) ? "border-orange-500/40" : selectedIds.has(student.id) ? "border-primary/50 bg-primary/5" : "border-border"}`}>
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={selectedIds.has(student.id)}
                  onCheckedChange={() => toggleSelect(student.id)}
                  className="mt-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground text-sm truncate">{student.name}</p>
                  {student.email && <p className="text-xs text-muted-foreground truncate">{student.email}</p>}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`inline-block text-xs px-2 py-0.5 rounded-full ${statusColors[student.status] || "bg-muted text-muted-foreground"}`}>
                      {student.status}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {planLabels[student.plan_type] || student.plan_type}
                    </span>
                    {student.plan_expires_at && (
                      <span className={`text-xs flex items-center gap-1 ${isExpired(student) ? "text-orange-400" : "text-muted-foreground"}`}>
                        <Calendar className="h-3 w-3" />
                        {isExpired(student) ? "Expirou" : "Expira"}: {formatPlanDate(student.plan_expires_at)}
                      </span>
                    )}
                  </div>
                  {/* Enrolled courses */}
                  {(courseEnrollments[student.id]?.length || 0) > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Cursos: {courseEnrollments[student.id].map((cid) => getCourseName(cid)).join(", ")}
                    </p>
                  )}
                </div>
                {/* Quick plan */}
                <Select value={["mensal", "semestral", "anual", "free"].includes(student.plan_type) ? student.plan_type : "free"} onValueChange={(v) => updatePlan(student, v)}>
                  <SelectTrigger className="w-28 h-8 text-xs bg-muted/30 border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Sem plano</SelectItem>
                    <SelectItem value="mensal">Mensal</SelectItem>
                    <SelectItem value="semestral">Semestral</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-2 mt-3 ml-7">
                {student.status !== "aprovado" && (
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={() => updateStatus(student.id, "aprovado")}>
                    <Check className="h-3 w-3" /> Aprovar
                  </Button>
                )}
                {student.status !== "bloqueado" && (
                  <Button size="sm" variant="destructive" className="h-7 text-xs gap-1" onClick={() => updateStatus(student.id, "bloqueado")}>
                    <Ban className="h-3 w-3" /> Bloquear
                  </Button>
                )}
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openAccessAudit(student)}>
                  <Eye className="h-3 w-3" /> Conteúdos
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openEnrollments(student)}>
                  <BookOpen className="h-3 w-3" /> Cursos
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openEditForm(student)}>
                  <Pencil className="h-3 w-3" /> Editar
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setConfirmResetPassword(student)}>
                  <KeyRound className="h-3 w-3" /> Redefinir Senha
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600 hover:text-green-700" onClick={() => openWhatsApp(student)}>
                  <MessageCircle className="h-3 w-3" /> WhatsApp
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(student)}>
                  <Trash2 className="h-3 w-3" /> Remover
                </Button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Nenhum aluno encontrado</p>
          )}

          {hasMore && (
            <div className="flex justify-center pt-4 pb-8">
              <Button 
                variant="outline" 
                onClick={loadMore} 
                disabled={loading}
                className="gap-2"
              >
                {loading ? "Carregando..." : "Carregar mais alunos"}
                {!loading && <ChevronDown className="h-4 w-4" />}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ── Add/Edit Dialog ── */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open && !saving) setShowForm(false); }}>
        <DialogContent
          className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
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
              <Label>Email {!editingStudent && "*"}</Label>
              <Input value={formEmail} onChange={(e) => setFormEmail(e.target.value)} type="email" className="bg-muted/30 border-border" disabled={!!editingStudent} />
            </div>
            {!editingStudent && (
              <div>
                <Label>Senha *</Label>
                <Input value={formPassword} onChange={(e) => setFormPassword(e.target.value)} type="password" className="bg-muted/30 border-border" placeholder="Mínimo 6 caracteres" />
              </div>
            )}
            <div>
              <Label>Telefone</Label>
              <Input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} className="bg-muted/30 border-border" />
            </div>
            <div>
              <Label>WhatsApp</Label>
              <Input value={formWhatsapp} onChange={(e) => setFormWhatsapp(e.target.value)} className="bg-muted/30 border-border" placeholder="5537999999999" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Plano</Label>
                <Select
                  value={formIsCortesia ? "cortesia" : formPlanType}
                  onValueChange={(v) => {
                    if (v === "cortesia") {
                      setFormIsCortesia(true);
                      setFormPlanType(formCortesiaBase);
                      if (!formPlanExpires) {
                        const exp = calcExpiration(formCortesiaBase);
                        if (exp) setFormPlanExpires(exp.split("T")[0]);
                      }
                      return;
                    }
                    setFormIsCortesia(false);
                    setFormPlanType(v);
                    if (v === "free") {
                      setFormPlanExpires("");
                    } else if (!formPlanExpires) {
                      const exp = calcExpiration(v);
                      if (exp) setFormPlanExpires(exp.split("T")[0]);
                    }
                  }}
                >
                  <SelectTrigger className="bg-muted/30 border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Sem plano</SelectItem>
                    <SelectItem value="cortesia">Cortesia / Acesso manual</SelectItem>
                    <SelectItem value="mensal">Mensal (legado)</SelectItem>
                    <SelectItem value="semestral">Semestral</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Expira em {formIsCortesia && <span className="text-primary">*</span>}</Label>
                <Input
                  type="date"
                  value={formPlanType === "free" && !formIsCortesia ? "" : formPlanExpires}
                  onChange={(e) => setFormPlanExpires(e.target.value)}
                  disabled={formPlanType === "free" && !formIsCortesia}
                  className="bg-muted/30 border-border disabled:opacity-50"
                />
              </div>
            </div>
            {formIsCortesia && (
              <div className="rounded-md border border-primary/30 bg-primary/5 p-3 space-y-2">
                <p className="text-xs text-foreground">
                  <strong>Cortesia / Acesso manual:</strong> libera acesso pago temporário sem cobrança. Será gravado como plano <strong>{formCortesiaBase}</strong> com data customizada e marca <code>subscription_override=true</code> (não será bloqueado pelo cron automaticamente).
                </p>
                <div>
                  <Label className="text-xs">Plano-base da cortesia</Label>
                  <Select value={formCortesiaBase} onValueChange={(v: "semestral" | "anual") => { setFormCortesiaBase(v); setFormPlanType(v); }}>
                    <SelectTrigger className="bg-muted/30 border-border h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semestral">Semestral</SelectItem>
                      <SelectItem value="anual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {formPlanType === "free" && !formIsCortesia && (
              <p className="text-xs text-muted-foreground bg-muted/30 border border-border rounded-md p-2">
                <strong>Sem plano</strong> não possui vencimento e não libera acesso por assinatura. Para liberar acesso temporário, use <strong>Cortesia / Acesso manual</strong>.
              </p>
            )}
            <div>
              <Label>Status</Label>
              <Select value={formStatus} onValueChange={setFormStatus}>
                <SelectTrigger className="bg-muted/30 border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="aprovado">Aprovado</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="bloqueado">Bloqueado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cursos</Label>
              <div className="space-y-2 mt-2 max-h-32 overflow-y-auto">
                {courses.map((course) => (
                  <label key={course.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={formEnrollCourses.includes(course.id)}
                      onCheckedChange={() =>
                        setFormEnrollCourses((prev) =>
                          prev.includes(course.id) ? prev.filter((id) => id !== course.id) : [...prev, course.id]
                        )
                      }
                    />
                    {course.title}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSaveStudent} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Enrollment Dialog ── */}
      <Dialog open={!!enrollStudent} onOpenChange={() => setEnrollStudent(null)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Cursos de {enrollStudent?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {courses.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum curso cadastrado</p>
            ) : (
              courses.map((course) => (
                <label key={course.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer">
                  <Checkbox checked={enrollments.includes(course.id)} onCheckedChange={() => toggleEnrollment(course.id)} />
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

      {/* ── Bulk Import Dialog ── */}
      <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">Importar / Atualizar em Massa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button variant={bulkMode === "import" ? "default" : "outline"} size="sm" onClick={() => setBulkMode("import")} className="flex-1">
                <Upload className="h-4 w-4 mr-1" /> Importar Novos
              </Button>
              <Button variant={bulkMode === "update" ? "default" : "outline"} size="sm" onClick={() => setBulkMode("update")} className="flex-1">
                <Pencil className="h-4 w-4 mr-1" /> Atualizar Existentes
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {bulkMode === "import" ? "Cria contas novas e atualiza existentes." : "Atualiza plano de alunas já cadastradas."}
            </p>
            <div>
              <Label>Plano</Label>
              <Select value={bulkPlanType} onValueChange={setBulkPlanType}>
                <SelectTrigger className="bg-muted/30 border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensal">Mensal</SelectItem>
                  <SelectItem value="semestral">Semestral</SelectItem>
                  <SelectItem value="anual">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {bulkMode === "import" && (
              <>
                <div>
                  <Label>Senha padrão</Label>
                  <Input value={bulkDefaultPassword} onChange={(e) => setBulkDefaultPassword(e.target.value)} className="bg-muted/30 border-border" />
                </div>
                <div>
                  <Label>Matricular nos cursos</Label>
                  <div className="space-y-2 mt-2 max-h-32 overflow-y-auto">
                    {courses.map((course) => (
                      <label key={course.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox checked={bulkEnrollCourses.includes(course.id)} onCheckedChange={() => setBulkEnrollCourses((prev) => prev.includes(course.id) ? prev.filter((id) => id !== course.id) : [...prev, course.id])} />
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
                value={bulkText} onChange={(e) => setBulkText(e.target.value)}
                placeholder={bulkMode === "import" ? "aluna1@email.com\naluna2@email.com, Maria, anual, bloqueado" : "aluna1@email.com"}
                className="w-full min-h-[160px] p-3 rounded-lg bg-muted/30 border border-border text-sm text-foreground resize-y"
                disabled={bulkProcessing}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {bulkText.split("\n").filter((l) => l.trim().includes("@")).length} email(s) detectado(s)
              </p>
              {bulkMode === "import" && (
                <p className="text-xs text-muted-foreground">
                  Formato opcional: email, nome, plano, status. Plano aceita mensal/semestral/anual e status aceita aprovado/pendente/bloqueado.
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowBulkImport(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleBulkAction} disabled={bulkProcessing}>
                {bulkProcessing ? "Processando..." : bulkMode === "import" ? "Importar" : "Atualizar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Bulk Action Dialogs ── */}
      <Dialog open={!!bulkActionDialog && bulkActionDialog !== "block" && bulkActionDialog !== "unblock" && bulkActionDialog !== "reset_passwords"} onOpenChange={() => setBulkActionDialog(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {bulkActionDialog === "change_plan" && "Alterar Plano em Massa"}
              {bulkActionDialog === "add_course" && "Adicionar Curso em Massa"}
              {bulkActionDialog === "remove_course" && "Remover Curso em Massa"}
            </DialogTitle>
            <DialogDescription>{selectedIds.size} aluno(s) selecionado(s)</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {bulkActionDialog === "change_plan" && (
              <Select value={bulkPlanChange} onValueChange={setBulkPlanChange}>
                <SelectTrigger className="bg-muted/30 border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensal">Mensal</SelectItem>
                  <SelectItem value="semestral">Semestral</SelectItem>
                  <SelectItem value="anual">Anual</SelectItem>
                </SelectContent>
              </Select>
            )}
            {(bulkActionDialog === "add_course" || bulkActionDialog === "remove_course") && (
              <Select value={bulkCourseId} onValueChange={setBulkCourseId}>
                <SelectTrigger className="bg-muted/30 border-border"><SelectValue placeholder="Selecione o curso" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setBulkActionDialog(null)}>Cancelar</Button>
              <Button className="flex-1" onClick={executeBulkAction} disabled={bulkActing}>
                {bulkActing ? "Processando..." : "Confirmar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Simple bulk confirm dialogs */}
      <AlertDialog open={bulkActionDialog === "block" || bulkActionDialog === "unblock" || bulkActionDialog === "reset_passwords"} onOpenChange={() => setBulkActionDialog(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkActionDialog === "block" && `Bloquear ${selectedIds.size} aluno(s)?`}
              {bulkActionDialog === "unblock" && `Desbloquear ${selectedIds.size} aluno(s)?`}
              {bulkActionDialog === "reset_passwords" && `Enviar redefinição de senha para ${selectedIds.size} aluno(s)?`}
            </AlertDialogTitle>
            <AlertDialogDescription>Essa ação será aplicada aos alunos selecionados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={executeBulkAction} disabled={bulkActing}>
              {bulkActing ? "Processando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Confirm delete single ── */}
      <AlertDialog open={!!confirmDelete} onOpenChange={() => setConfirmDelete(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover aluno "{confirmDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação é irreversível. O aluno será removido do sistema completamente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => confirmDelete && handleDeleteStudent(confirmDelete)}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Confirm bulk delete ── */}
      <AlertDialog open={confirmBulkDelete} onOpenChange={setConfirmBulkDelete}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {selectedIds.size} aluno(s)?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação é IRREVERSÍVEL. Todos os dados dos alunos selecionados serão removidos permanentemente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleBulkDelete} disabled={bulkActing}>
              {bulkActing ? "Removendo..." : "Excluir Todos"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Confirm reset password ── */}
      <AlertDialog open={!!confirmResetPassword} onOpenChange={() => setConfirmResetPassword(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Redefinir senha?</AlertDialogTitle>
            <AlertDialogDescription>Será enviado um email de redefinição de senha para {confirmResetPassword?.email}.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmResetPassword && handleResetPassword(confirmResetPassword)}>
              Enviar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Access Audit Modal ── */}
      <Dialog open={!!accessStudent} onOpenChange={() => setAccessStudent(null)}>
        <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">Conteúdos liberados — {accessStudent?.name}</DialogTitle>
          </DialogHeader>
          {accessStudent && (
            <div className="space-y-4">
              <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <span className={`font-medium ${statusColors[accessStudent.status]?.split(" ")[1] || "text-foreground"}`}>{accessStudent.status}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Plano</span>
                  <span className="font-medium text-foreground">{planLabels[accessStudent.plan_type] || accessStudent.plan_type}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Vencimento</span>
                  <span className={`font-medium ${accessStudent.plan_expires_at && new Date(accessStudent.plan_expires_at) < new Date() ? "text-orange-400" : "text-foreground"}`}>
                    {formatPlanDate(accessStudent.plan_expires_at)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tipo de acesso</span>
                  <span className="font-medium text-foreground">
                    {["mensal", "semestral", "anual"].includes(accessStudent.plan_type)
                      ? "Assinatura"
                      : (courseEnrollments[accessStudent.id]?.length || 0) > 0
                      ? "Produto avulso"
                      : "Nenhum"}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">Matrículas (enrollments)</h4>
                {(courseEnrollments[accessStudent.id]?.length || 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma matrícula</p>
                ) : (
                  <div className="space-y-1">
                    {courseEnrollments[accessStudent.id].map((cid) => (
                      <div key={cid} className="flex items-center gap-2 text-sm bg-muted/20 rounded px-2 py-1">
                        <BookOpen className="h-3 w-3 text-primary" />
                        <span className="text-foreground">{getCourseName(cid)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">Compras individuais (course_purchases)</h4>
                {accessPurchases.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma compra</p>
                ) : (
                  <div className="space-y-1">
                    {accessPurchases.map((p, i) => (
                      <div key={i} className="flex items-center justify-between text-sm bg-muted/20 rounded px-2 py-1">
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-3 w-3 text-primary" />
                          <span className="text-foreground">{getCourseName(p.course_id)}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {p.lifetime ? "Vitalício" : p.expires_at ? formatPlanDate(p.expires_at) : "—"} · {p.purchase_type}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminStudents;
