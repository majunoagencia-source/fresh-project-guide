import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Ban,
  BookOpen,
  Search,
  X,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

interface UserProfile {
  id: string;
  name: string;
  status: string;
  plan_type: string;
  created_at: string;
}

interface Course {
  id: string;
  title: string;
}

interface Enrollment {
  course_id: string;
}

const statusColors: Record<string, string> = {
  pendente: "bg-yellow-500/20 text-yellow-400",
  aprovado: "bg-green-500/20 text-green-400",
  bloqueado: "bg-red-500/20 text-red-400",
};

const Admin = () => {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Course assignment dialog
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [userEnrollments, setUserEnrollments] = useState<string[]>([]);
  const [savingCourses, setSavingCourses] = useState(false);

  const fetchUsers = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, name, status, plan_type, created_at")
      .order("created_at", { ascending: false });
    setUsers((data as UserProfile[]) || []);
    setLoading(false);
  };

  const fetchCourses = async () => {
    const { data } = await supabase
      .from("courses")
      .select("id, title")
      .order("title");
    setCourses(data || []);
  };

  useEffect(() => {
    fetchUsers();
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
      toast.success(`Usuário ${status}`);
      fetchUsers();
    }
  };

  const openCoursesDialog = async (user: UserProfile) => {
    setSelectedUser(user);
    const { data } = await supabase
      .from("enrollments")
      .select("course_id")
      .eq("user_id", user.id);
    setUserEnrollments((data as Enrollment[])?.map((e) => e.course_id) || []);
  };

  const toggleCourse = (courseId: string) => {
    setUserEnrollments((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  const saveCourses = async () => {
    if (!selectedUser) return;
    setSavingCourses(true);

    // Delete all existing enrollments for user
    await supabase.from("enrollments").delete().eq("user_id", selectedUser.id);

    // Insert new ones
    if (userEnrollments.length > 0) {
      const rows = userEnrollments.map((course_id) => ({
        user_id: selectedUser.id,
        course_id,
      }));
      await supabase.from("enrollments").insert(rows);
    }

    toast.success("Cursos atualizados");
    setSavingCourses(false);
    setSelectedUser(null);
  };

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.status.toLowerCase().includes(search.toLowerCase())
  );

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Acesso não autorizado</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-lg border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-5xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Painel Admin</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-5xl mx-auto">
        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar usuário..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card border-border h-11"
          />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: "Pendentes", count: users.filter((u) => u.status === "pendente").length, color: "text-yellow-400" },
            { label: "Aprovados", count: users.filter((u) => u.status === "aprovado").length, color: "text-green-400" },
            { label: "Bloqueados", count: users.filter((u) => u.status === "bloqueado").length, color: "text-red-400" },
          ].map((stat) => (
            <div key={stat.label} className="bg-card rounded-lg p-3 border border-border text-center">
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.count}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* User List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((user) => (
              <div
                key={user.id}
                className="bg-card border border-border rounded-lg p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground text-sm truncate">{user.name}</p>
                    <span className={`inline-block text-xs px-2 py-0.5 rounded-full mt-1 ${statusColors[user.status] || ""}`}>
                      {user.status}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  {user.status !== "aprovado" && (
                    <Button
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => updateStatus(user.id, "aprovado")}
                    >
                      <Check className="h-3 w-3" /> Aprovar
                    </Button>
                  )}
                  {user.status !== "bloqueado" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs gap-1"
                      onClick={() => updateStatus(user.id, "bloqueado")}
                    >
                      <Ban className="h-3 w-3" /> Bloquear
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    onClick={() => openCoursesDialog(user)}
                  >
                    <BookOpen className="h-3 w-3" /> Cursos
                  </Button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-muted-foreground py-8">Nenhum usuário encontrado</p>
            )}
          </div>
        )}
      </main>

      {/* Courses Dialog */}
      <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
        <DialogContent className="bg-card border-border max-w-sm mx-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Cursos de {selectedUser?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {courses.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum curso cadastrado</p>
            ) : (
              courses.map((course) => (
                <label
                  key={course.id}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer"
                >
                  <Checkbox
                    checked={userEnrollments.includes(course.id)}
                    onCheckedChange={() => toggleCourse(course.id)}
                  />
                  <span className="text-sm text-foreground">{course.title}</span>
                </label>
              ))
            )}
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setSelectedUser(null)}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={saveCourses} disabled={savingCourses}>
              {savingCourses ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;
