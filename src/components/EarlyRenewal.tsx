import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PLANS, PlanKey, ACTIVE_PLAN_KEYS } from "@/lib/stripe";
import { CalendarClock, ShieldAlert, Zap, CreditCard, QrCode, Loader2 } from "lucide-react";
import PixInlinePayment from "@/components/PixInlinePayment";
import { toast } from "sonner";

const planMonths: Record<string, number> = { semestral: 6, anual: 12 };


const EarlyRenewal = () => {
  const { profile } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<PlanKey | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cartao" | "pix" | null>(null);
  const [loadingCheckout, setLoadingCheckout] = useState(false);

  const planType = profile?.plan_type || "free";
  const expiresAt = profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null;
  const now = new Date();
  const daysRemaining = expiresAt ? Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0;

  if (planType === "free" || !expiresAt) return null;

  const planLabel: Record<string, string> = {
    mensal: "Mensal",
    semestral: "Semestral",
    anual: "Anual",
  };


  const formatDate = (d: Date) =>
    d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

  const handleCardCheckout = async (planKey: PlanKey) => {
    setLoadingCheckout(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { planKey },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      toast.error(err.message || "Erro ao iniciar checkout");
    } finally {
      setLoadingCheckout(false);
    }
  };

  // Show Pix inline payment
  if (selectedPlan && paymentMethod === "pix") {
    return (
      <Card className="max-w-lg mt-6">
        <CardContent className="pt-6">
          <PixInlinePayment
            planKey={selectedPlan}
            isRenewal
            onBack={() => {
              setSelectedPlan(null);
              setPaymentMethod(null);
            }}
            onPaymentConfirmed={() => {
              setSelectedPlan(null);
              setPaymentMethod(null);
            }}
          />
        </CardContent>
      </Card>
    );
  }

  // Show payment method selection
  if (selectedPlan && !paymentMethod) {
    const plan = PLANS[selectedPlan];
    return (
      <Card className="max-w-lg mt-6 border-primary/20">
        <CardContent className="pt-6 space-y-4">
          <div className="text-center">
            <h3 className="text-lg font-bold text-foreground">Como deseja pagar?</h3>
            <p className="text-sm text-muted-foreground">
              Renovar {plan.name} — {plan.price}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-auto py-4 flex flex-col items-center gap-2 border-primary/30 hover:bg-primary/5"
              onClick={() => {
                setPaymentMethod("cartao");
                handleCardCheckout(selectedPlan);
              }}
              disabled={loadingCheckout}
            >
              {loadingCheckout ? (
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              ) : (
                <CreditCard className="h-6 w-6 text-primary" />
              )}
              <span className="text-sm font-medium">Cartão</span>
              <span className="text-[10px] text-muted-foreground">Recorrente</span>
            </Button>

            <Button
              variant="outline"
              className="h-auto py-4 flex flex-col items-center gap-2 border-primary/30 hover:bg-primary/5"
              onClick={() => setPaymentMethod("pix")}
              disabled={loadingCheckout}
            >
              <QrCode className="h-6 w-6 text-primary" />
              <span className="text-sm font-medium">Pix</span>
              <span className="text-[10px] text-muted-foreground">Pagamento único</span>
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground"
            onClick={() => {
              setSelectedPlan(null);
              setPaymentMethod(null);
            }}
          >
            Voltar
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-lg mt-6 border-primary/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-primary" />
          Antecipar Renovação do Plano
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* CTA */}
        <div className="rounded-lg bg-primary/5 border border-primary/20 p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-primary mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-foreground">Evite perder o acesso</p>
            <p className="text-xs text-muted-foreground">
              Antecipe sua renovação e garanta acesso contínuo aos cursos.
            </p>
          </div>
        </div>

        {/* Current plan info */}
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Plano atual</span>
            <span className="font-medium">{planLabel[planType] || planType}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Vencimento</span>
            <span className="font-medium">{formatDate(expiresAt)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Dias restantes</span>
            <span className={`font-medium ${daysRemaining <= 7 ? "text-amber-600" : "text-green-600"}`}>
              {daysRemaining > 0 ? `${daysRemaining} dias` : "Vencido"}
            </span>
          </div>
        </div>

        {/* Renewal buttons */}
        <div className="space-y-2 pt-2">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
            Escolha o plano para renovar
          </p>
          {(Object.keys(PLANS) as PlanKey[]).map((key) => {
            const plan = PLANS[key];
            const months = planMonths[key];
            const newExpiry = new Date(expiresAt);
            newExpiry.setMonth(newExpiry.getMonth() + months);

            return (
              <Button
                key={key}
                variant={key === planType ? "default" : "outline"}
                className="w-full justify-between h-auto py-3"
                onClick={() => setSelectedPlan(key)}
              >
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  <div className="text-left">
                    <span className="block text-sm font-medium">
                      Renovar {plan.name}
                    </span>
                    <span className="block text-xs opacity-70">
                      Novo vencimento: {formatDate(newExpiry)}
                    </span>
                  </div>
                </div>
                <span className="text-sm font-bold">{plan.price}</span>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default EarlyRenewal;
