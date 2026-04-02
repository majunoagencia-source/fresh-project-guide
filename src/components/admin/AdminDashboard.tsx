import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, BookOpen, Layers, FileText } from "lucide-react";

const AdminDashboard = () => {
  const [stats, setStats] = useState({ students: 0, courses: 0, modules: 0, lessons: 0, active: 0, expired: 0, blocked: 0 });

  useEffect(() => {
    const load = async () => {
      const [profiles, courses, modules, lessons] = await Promise.all([
        supabase.from("profiles").select("id, status, plan_expires_at"),
        supabase.from("courses").select("id"),
        supabase.from("course_modules").select("id"),
        supabase.from("lessons").select("id"),
      ]);
      const p = profiles.data || [];
      const now = new Date();
      setStats({
        students: p.length,
        courses: courses.data?.length || 0,
        modules: modules.data?.length || 0,
        lessons: lessons.data?.length || 0,
        active: p.filter((u) => u.status === "aprovado" && u.plan_expires_at && new Date(u.plan_expires_at) >= now).length,
        expired: p.filter((u) => u.status === "aprovado" && (!u.plan_expires_at || new Date(u.plan_expires_at) < now)).length,
        blocked: p.filter((u) => u.status === "bloqueado").length,
      });
    };
    load();
  }, []);

  const cards = [
    { label: "Alunos", value: stats.students, icon: Users, color: "text-primary" },
    { label: "Cursos", value: stats.courses, icon: BookOpen, color: "text-blue-400" },
    { label: "Módulos", value: stats.modules, icon: Layers, color: "text-purple-400" },
    { label: "Aulas", value: stats.lessons, icon: FileText, color: "text-green-400" },
  ];

  const statusCards = [
    { label: "Ativos", value: stats.active, color: "text-green-400" },
    { label: "Expirados", value: stats.expired, color: "text-yellow-400" },
    { label: "Bloqueados", value: stats.blocked, color: "text-red-400" },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-3">
              <c.icon className={`h-6 w-6 ${c.color}`} />
              <div>
                <p className="text-2xl font-bold text-foreground">{c.value}</p>
                <p className="text-xs text-muted-foreground">{c.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-semibold text-foreground">Status dos Alunos</h2>
      <div className="grid grid-cols-3 gap-4">
        {statusCards.map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4 text-center">
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminDashboard;
