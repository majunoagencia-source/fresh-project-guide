import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PLANS, PlanKey } from "@/lib/stripe";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CalendarClock, ShieldAlert, Zap, CreditCard } from "lucide-react";
import PixInlinePayment from "@/components/PixInlinePayment";

const planMonths: Record<string, number> = { mensal: 1, semestral: 6, anual: 12 };

const EarlyRenewal = () => {
  const { profile, user } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);
  const [pixData, setPixData] = useState<{
    qr_code: string;
    qr_code_base64: string;
    payment_id: number;
    amount: number;
    planKey: string;
  } | null>(null);

  const planType = profile?.plan_type || "free";
  const expiresAt = profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null;
  const now = new Date();
  const daysRemaining = expiresAt ? Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0;

  if (planType === "free" || !expiresAt) return null;

  const handleRenew = async (planKey: PlanKey) => {
    if (!user) return;
    setLoading(planKey);
    try {
      const { data, error } = await supabase.functions.invoke("create-pix-payment", {
        body: { planKey, isRenewal: true },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setPixData({
        qr_code: data.qr_code,
        qr_code_base64: data.qr_code_base64,
        payment_id: data.payment_id,
        amount: data.amount,
        planKey,
      });
    } catch (err: any) {
      toast.error(err.message || "Erro ao gerar pagamento");
    } finally {
      setLoading(null);
    }
  };

  const planLabel: Record<string, string> = {
    mensal: "Mensal",
    semestral: "Semestral",
    anual: "Anual",
  };

  const formatDate = (d: Date) =>
    d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

  if (pixData) {
    const months = planMonths[pixData.planKey] || 1;
    const newExpiry = new Date(expiresAt!);
    newExpiry.setMonth(newExpiry.getMonth() + months);

    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Renovação - Plano {planLabel[pixData.planKey]}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            Novo vencimento após pagamento: <strong>{formatDate(newExpiry)}</strong>
          </p>
          <PixInlinePayment
            qrCode={pixData.qr_code}
            qrCodeBase64={pixData.qr_code_base64}
            paymentId={pixData.payment_id}
            amount={pixData.amount}
            onPaymentConfirmed={() => {
              toast.success("Pagamento confirmado! Seu acesso foi renovado com sucesso.");
              setPixData(null);
            }}
          />
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 w-full"
            onClick={() => setPixData(null)}
          >
            Cancelar
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-lg border-primary/20">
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
                disabled={loading !== null}
                onClick={() => handleRenew(key)}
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
