import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, BookOpen, Layers, FileText, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Stats = {
  students: number;
  courses: number;
  modules: number;
  lessons: number;
  active: number;
  expired: number;
  blocked: number;
  free: number;
  override: number;
  admins: number;
};

const EMPTY: Stats = {
  students: 0, courses: 0, modules: 0, lessons: 0,
  active: 0, expired: 0, blocked: 0, free: 0, override: 0, admins: 0,
};

const AdminDashboard = () => {
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.rpc("get_admin_stats");
      if (error) {
        setError(error.message);
        return;
      }
      setStats({ ...EMPTY, ...(data as Stats) });
    };
    void load();
  }, []);

  const cards = [
    { label: "Alunos", value: stats.students, icon: Users, color: "text-primary" },
    { label: "Cursos", value: stats.courses, icon: BookOpen, color: "text-blue-400" },
    { label: "Módulos", value: stats.modules, icon: Layers, color: "text-purple-400" },
    { label: "Aulas", value: stats.lessons, icon: FileText, color: "text-green-400" },
  ];

  const statusCards = [
    {
      label: "Ativos",
      value: stats.active,
      color: "text-green-400",
      help: "Plano pago (mensal/semestral/anual) com active=true, status=aprovado e (plan_expires_at futuro OU nulo). Mesma regra de is_plan_valid().",
    },
    {
      label: "Expirados",
      value: stats.expired,
      color: "text-yellow-400",
      help: "Plano pago com data vencida e ainda marcados como aprovados/ativos. Esperado: 0 (o cron de cleanup zera diariamente). Se >0 = override ativo ou cron pendente.",
    },
    {
      label: "Bloqueados",
      value: stats.blocked,
      color: "text-red-400",
      help: "status='bloqueado' OU active=false (excluindo admins). Esta é a verdade real de 'sem acesso'.",
    },
    {
      label: "Free",
      value: stats.free,
      color: "text-muted-foreground",
      help: "Sem plano pago (plan_type='free' ou nulo). Excluindo admins.",
    },
    {
      label: "Override",
      value: stats.override,
      color: "text-blue-400",
      help: "Acesso manual concedido pelo admin (subscription_override=true). Nunca é re-bloqueado pelo cron.",
    },
    {
      label: "Admins",
      value: stats.admins,
      color: "text-pink-400",
      help: "Contas com role='admin'. Sempre têm acesso, independente de plano.",
    },
  ];

  return (
    <TooltipProvider>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>

        {error && (
          <div className="bg-destructive/10 border border-destructive text-destructive rounded-xl p-3 text-sm">
            Erro ao carregar estatísticas: {error}
          </div>
        )}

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

        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">Status dos Alunos</h2>
          <span className="text-xs text-muted-foreground">
            (fonte: <code className="bg-muted px-1 rounded">public.get_admin_stats()</code> · regras de <code className="bg-muted px-1 rounded">is_plan_valid()</code>)
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {statusCards.map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-4 text-center">
              <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
              <div className="flex items-center justify-center gap-1 mt-1">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3 w-3 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="text-xs">{s.help}</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
};

export default AdminDashboard;
