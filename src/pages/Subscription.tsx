import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Mail, Calendar, Clock, BadgeCheck, AlertCircle, RefreshCw, AlertTriangle, XCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import EarlyRenewal from "@/components/EarlyRenewal";
import { toast } from "sonner";

const planLabels: Record<string, string> = {
  free: "Gratuito",
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
};

const formatPlanDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const isoDate = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!isoDate) {
    return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
};

const getSubscriptionStatus = (profile: any) => {
  if (!profile) return { label: "Sem plano", variant: "inactive" as const };
  
  const planType = profile.plan_type || "free";
  if (planType === "free") return { label: "Sem plano ativo", variant: "inactive" as const };

  const expiresAt = profile.plan_expires_at ? new Date(profile.plan_expires_at) : null;
  if (!expiresAt) return { label: "Ativo", variant: "active" as const };

  const now = new Date();
  const diffMs = expiresAt.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return { label: "Vencido", variant: "expired" as const };
  if (diffDays <= 3) return { label: `Vence em ${diffDays} dia${diffDays > 1 ? "s" : ""}`, variant: "expiring" as const };
  if (diffDays <= 7) return { label: `Vence em ${diffDays} dias`, variant: "warning" as const };
  return { label: "Ativo", variant: "active" as const };
};

const StatusBadge = ({ variant, label }: { variant: string; label: string }) => {
  const styles: Record<string, string> = {
    active: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30",
    inactive: "bg-muted text-muted-foreground border-border",
    expired: "bg-destructive/10 text-destructive border-destructive/30",
    expiring: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
    warning: "bg-primary/10 text-primary border-primary/30",
  };

  const icons: Record<string, React.ReactNode> = {
    active: <BadgeCheck className="h-3.5 w-3.5" />,
    inactive: <AlertCircle className="h-3.5 w-3.5" />,
    expired: <XCircle className="h-3.5 w-3.5" />,
    expiring: <AlertTriangle className="h-3.5 w-3.5" />,
    warning: <AlertTriangle className="h-3.5 w-3.5" />,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${styles[variant] || styles.inactive}`}>
      {icons[variant]}
      {label}
    </span>
  );
};

const Subscription = () => {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  const planType = profile?.plan_type || "free";
  const isFreePlan = planType === "free";
  const isActive = profile?.status === "aprovado" && profile?.active !== false;
  const status = getSubscriptionStatus(profile);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
      toast.success("Dados atualizados!");
    } catch (err) {
      console.error("Erro ao atualizar:", err);
      toast.error("Não foi possível atualizar os dados.");
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full bg-background">
          <AppSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </main>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <main className="flex-1 p-4 md:p-8 pb-24 lg:pb-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold text-foreground">Minha Assinatura</h1>
            <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={refreshing} className="gap-2 text-xs">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
          </div>

          {/* Expiration alert */}
          {(status.variant === "expired" || status.variant === "expiring") && (
            <div className={`mb-6 rounded-lg px-4 py-3 flex items-center gap-3 ${
              status.variant === "expired"
                ? "bg-destructive/10 border border-destructive/30"
                : "bg-amber-500/10 border border-amber-500/30"
            }`}>
              {status.variant === "expired" ? (
                <XCircle className="h-5 w-5 text-destructive shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              )}
              <div className="flex-1">
                <p className={`text-sm font-medium ${status.variant === "expired" ? "text-destructive" : "text-amber-700 dark:text-amber-400"}`}>
                  {status.variant === "expired" ? "Seu acesso expirou" : "Seu acesso está prestes a vencer"}
                </p>
                <p className={`text-xs ${status.variant === "expired" ? "text-destructive/80" : "text-amber-600/80"}`}>
                  {status.variant === "expired"
                    ? "Renove agora para continuar acessando os cursos."
                    : "Renove para não perder o acesso."}
                </p>
              </div>
              <Button
                size="sm"
                variant={status.variant === "expired" ? "destructive" : "outline"}
                onClick={() => navigate("/planos")}
                className="shrink-0 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Renovar
              </Button>
            </div>
          )}

          {!isActive && isFreePlan ? (
            <Card className="max-w-lg">
              <CardContent className="p-6 text-center space-y-4">
                <CreditCard className="h-12 w-12 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">Você não possui uma assinatura ativa no momento.</p>
                <Button onClick={() => navigate("/planos")}>Ver Planos e Assinar</Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="max-w-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BadgeCheck className="h-5 w-5 text-primary" />
                    Plano {planLabels[planType] || planType}
                  </CardTitle>
                  <StatusBadge variant={status.variant} label={status.label} />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <InfoRow icon={CreditCard} label="Tipo do plano" value={planLabels[planType] || planType} />
                <InfoRow icon={Clock} label="Periodicidade" value={planLabels[planType] || "—"} />
                <InfoRow
                  icon={BadgeCheck}
                  label="Status"
                  value={isActive ? "Ativa" : profile?.status === "bloqueado" ? "Bloqueada" : "Inativa"}
                />
                <InfoRow icon={Mail} label="E-mail do assinante" value={user?.email || "—"} />
                {profile?.plan_started_at && (
                  <InfoRow icon={Calendar} label="Início do plano" value={formatPlanDate(profile.plan_started_at)} />
                )}
                <InfoRow icon={Calendar} label="Validade do plano" value={formatPlanDate(profile?.plan_expires_at)} />

                {/* Renewal button */}
                {(status.variant === "expired" || status.variant === "expiring" || status.variant === "warning") && (
                  <Button className="w-full mt-4 gap-2" onClick={() => navigate("/planos")}>
                    <RefreshCw className="h-4 w-4" />
                    Renovar Acesso
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Early Renewal Section - always visible for paid plans */}
          {!isFreePlan && <EarlyRenewal />}
        </main>
      </div>
    </SidebarProvider>
  );
};

const InfoRow = ({ icon: Icon, label, value }: { icon: any; label: string; value: string }) => (
  <div className="flex items-start gap-3">
    <Icon className="h-5 w-5 text-primary mt-0.5 shrink-0" />
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground font-medium">{value}</p>
    </div>
  </div>
);

export default Subscription;
