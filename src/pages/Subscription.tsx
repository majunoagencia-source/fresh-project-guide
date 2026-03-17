import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Mail, Calendar, Clock, BadgeCheck, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

const planLabels: Record<string, string> = {
  free: "Gratuito",
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
};

const Subscription = () => {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const [subData, setSubData] = useState<any>(null);
  const [subLoading, setSubLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("check-subscription");
        if (error) throw error;
        setSubData(data);
      } catch (err: any) {
        console.error("Erro ao buscar assinatura:", err);
        setError("Não foi possível carregar os dados da assinatura.");
      } finally {
        setSubLoading(false);
      }
    };
    if (user) fetchSubscription();
    else setSubLoading(false);
  }, [user]);

  if (loading || subLoading) {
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

  const hasSubscription = subData?.subscribed;
  const planType = subData?.plan_type || profile?.plan_type || "free";
  const isFreePlan = planType === "free";

  const formatDate = (d: string | null | undefined) =>
    d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "—";

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <main className="flex-1 p-4 md:p-8 pb-24 lg:pb-8">
          <h1 className="text-2xl font-bold text-foreground mb-6">Minha Assinatura</h1>

          {error && (
            <Card className="max-w-lg mb-4 border-destructive/30">
              <CardContent className="flex items-center gap-3 p-4">
                <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
                <p className="text-sm text-destructive">{error}</p>
              </CardContent>
            </Card>
          )}

          {!hasSubscription && isFreePlan ? (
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
                  value={hasSubscription ? "Ativa" : "Inativa"}
                />
                <InfoRow icon={Mail} label="E-mail do assinante" value={user?.email || "—"} />
                <InfoRow
                  icon={Calendar}
                  label="Próxima cobrança"
                  value={formatDate(subData?.subscription_end)}
                />
                <InfoRow
                  icon={Calendar}
                  label="Validade do plano"
                  value={formatDate(profile?.plan_expires_at)}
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
