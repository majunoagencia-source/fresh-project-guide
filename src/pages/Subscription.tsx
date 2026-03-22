import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Mail, Calendar, Clock, BadgeCheck, AlertCircle, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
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

const Subscription = () => {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  // Source of truth: profile table (via AuthContext)
  const planType = profile?.plan_type || "free";
  const isFreePlan = planType === "free";
  const isActive = profile?.status === "aprovado" && profile?.active !== false;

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
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="gap-2 text-xs"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
          </div>

          {!isActive && isFreePlan ? (
            <Card className="max-w-lg">
              <CardContent className="p-6 text-center space-y-4">
                <CreditCard className="h-12 w-12 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">
                  Você não possui uma assinatura ativa no momento.
                </p>
                <Button onClick={() => navigate("/planos")}>Ver Planos e Assinar</Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="max-w-lg">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <BadgeCheck className="h-5 w-5 text-primary" />
                  Plano {planLabels[planType] || planType}
                </CardTitle>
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
                <InfoRow
                  icon={Calendar}
                  label="Validade do plano"
                  value={formatPlanDate(profile?.plan_expires_at)}
                />
              </CardContent>
            </Card>
          )}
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
