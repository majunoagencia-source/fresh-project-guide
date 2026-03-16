import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PLANS, PlanKey } from "@/lib/stripe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Sparkles, ArrowLeft, Loader2, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router-dom";

const features = [
  "Acesso a todos os cursos",
  "Materiais para download",
  "Certificados de conclusão",
  "Comunidade exclusiva",
  "Suporte prioritário",
];

interface AppliedCoupon {
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  applicable_plans: string[];
}

const calculateDiscount = (amount: number, coupon: AppliedCoupon | null) => {
  if (!coupon) return { finalAmount: amount, discountAmount: 0 };
  let discountAmount = 0;
  if (coupon.discount_type === "percentage") {
    discountAmount = amount * (coupon.discount_value / 100);
  } else {
    discountAmount = coupon.discount_value;
  }
  discountAmount = Math.min(discountAmount, amount);
  return {
    finalAmount: Math.max(0, Math.round((amount - discountAmount) * 100) / 100),
    discountAmount: Math.round(discountAmount * 100) / 100,
  };
};

const Pricing = () => {
  const { user, profile, checkSubscription, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [verifying, setVerifying] = useState(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  // Polling: check subscription status after checkout
  useEffect(() => {
    const isSuccess = searchParams.get("checkout") === "success";
    const isCancelled = searchParams.get("checkout") === "cancelled";

    if (isCancelled) {
      toast.info("Checkout cancelado. Escolha um plano quando estiver pronta!");
      searchParams.delete("checkout");
      setSearchParams(searchParams, { replace: true });
    }

    if (isSuccess) {
      setVerifying(true);
      toast.success("Pagamento iniciado! Verificando seu acesso...");
      searchParams.delete("checkout");
      setSearchParams(searchParams, { replace: true });

      let attempts = 0;
      const maxAttempts = 24;
      // Capture initial plan to detect any change (including upgrades)
      const initialPlanType = profile?.plan_type || "free";

      const poll = async () => {
        attempts++;
        try {
          await checkSubscription();
          await refreshProfile();
          const { data } = await supabase
            .from("profiles")
            .select("plan_type, status")
            .eq("id", user?.id ?? "")
            .single();

          if (data && data.status === "aprovado" && data.plan_type !== "free" && data.plan_type !== initialPlanType) {
            setVerifying(false);
            toast.success("🎉 Plano ativado com sucesso! Seu acesso foi liberado.");
            if (pollingRef.current) clearInterval(pollingRef.current);
            return;
          }
          // Also accept if status changed to aprovado (first-time activation)
          if (data && data.status === "aprovado" && initialPlanType === "free" && data.plan_type !== "free") {
            setVerifying(false);
            toast.success("🎉 Plano ativado com sucesso! Seu acesso foi liberado.");
            if (pollingRef.current) clearInterval(pollingRef.current);
            return;
          }
        } catch (e) {
          console.error("Polling error:", e);
        }
        if (attempts >= maxAttempts) {
          setVerifying(false);
          toast.info("Seu pagamento está sendo processado. O acesso será liberado automaticamente assim que confirmado.");
          if (pollingRef.current) clearInterval(pollingRef.current);
        }
      };

      poll();
      pollingRef.current = setInterval(poll, 5000);
    }

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setCouponLoading(true);
    try {
      const { data: coupon, error } = await supabase
        .from("coupons")
        .select("code, discount_type, discount_value, applicable_plans, expires_at, active")
        .eq("code", code)
        .eq("active", true)
        .single();

      if (error || !coupon) {
        toast.error("Cupom inválido ou inativo");
        setCouponLoading(false);
        return;
      }

      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        toast.error("Cupom expirado");
        setCouponLoading(false);
        return;
      }

      setAppliedCoupon({
        code: coupon.code,
        discount_type: coupon.discount_type as "percentage" | "fixed",
        discount_value: coupon.discount_value,
        applicable_plans: coupon.applicable_plans,
      });
      toast.success(`Cupom ${coupon.code} aplicado! 🎉`);
    } catch {
      toast.error("Erro ao validar cupom");
    }
    setCouponLoading(false);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
  };

  const handleCheckout = async (planKey: PlanKey) => {
    if (!user) {
      navigate("/login");
      return;
    }

    // Check if coupon is valid for this plan
    if (appliedCoupon && !appliedCoupon.applicable_plans.includes(planKey)) {
      toast.error("Cupom não válido para este plano");
      return;
    }

    setLoadingPlan(planKey);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { planKey, couponCode: appliedCoupon?.code || null },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      toast.error(err.message || "Erro ao iniciar checkout. Tente novamente.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-24">
      <div className="max-w-4xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm">Voltar</span>
        </button>

        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            <Crown className="h-4 w-4" />
            Escolha seu plano
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Desbloqueie todo o conteúdo
          </h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            Acesse todos os cursos, materiais e a comunidade exclusiva da CriArte.
          </p>
        </div>

        {/* Coupon Input */}
        <div className="max-w-md mx-auto mb-8">
          {appliedCoupon ? (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-4 py-3">
              <Tag className="h-4 w-4 text-primary shrink-0" />
              <div className="flex-1">
                <span className="text-sm font-medium text-foreground">
                  Cupom <span className="font-mono font-bold">{appliedCoupon.code}</span> aplicado
                </span>
                <span className="text-xs text-muted-foreground block">
                  {appliedCoupon.discount_type === "percentage"
                    ? `${appliedCoupon.discount_value}% de desconto`
                    : `R$ ${appliedCoupon.discount_value.toFixed(2)} de desconto`}
                </span>
              </div>
              <Button size="icon" variant="ghost" onClick={removeCoupon} className="h-8 w-8">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                placeholder="Código do cupom"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && handleApplyCoupon()}
                className="font-mono"
              />
              <Button variant="outline" onClick={handleApplyCoupon} disabled={couponLoading || !couponInput.trim()}>
                {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
              </Button>
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(PLANS) as PlanKey[]).map((key) => {
            const plan = PLANS[key];
            const isCurrentPlan = profile?.plan_type === key;
            const isHighlight = "highlight" in plan && plan.highlight;
            const couponValidForPlan = !appliedCoupon || appliedCoupon.applicable_plans.includes(key);
            const { finalAmount, discountAmount } = calculateDiscount(plan.priceAmount, couponValidForPlan ? appliedCoupon : null);

            return (
              <Card
                key={key}
                className={`relative transition-all duration-200 ${
                  isHighlight
                    ? "border-primary shadow-lg shadow-primary/20 scale-[1.02]"
                    : "border-border hover:border-primary/30"
                } ${isCurrentPlan ? "ring-2 ring-primary" : ""}`}
              >
                {"badge" in plan && plan.badge && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-3">
                    {plan.badge}
                  </Badge>
                )}

                {isCurrentPlan && (
                  <Badge className="absolute -top-3 right-4 bg-accent text-accent-foreground px-3">
                    Seu Plano
                  </Badge>
                )}

                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-lg text-foreground">{plan.name}</CardTitle>
                  <div className="mt-2">
                    {discountAmount > 0 ? (
                      <>
                        <span className="text-lg line-through text-muted-foreground">{plan.price}</span>
                        <span className="text-3xl font-bold text-foreground ml-2">
                          R$ {finalAmount.toFixed(2).replace(".", ",")}
                        </span>
                      </>
                    ) : (
                      <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                    )}
                    <span className="text-muted-foreground text-sm">/{plan.interval}</span>
                  </div>
                  {discountAmount > 0 && (
                    <span className="text-xs text-primary font-medium">
                      Economia de R$ {discountAmount.toFixed(2).replace(".", ",")}
                    </span>
                  )}
                  {"savings" in plan && plan.savings && discountAmount === 0 && (
                    <span className="text-xs text-primary font-medium">{plan.savings}</span>
                  )}
                </CardHeader>

                <CardContent className="pt-4">
                  <ul className="space-y-3 mb-6">
                    {features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button
                    className="w-full"
                    variant={isHighlight ? "default" : "outline"}
                    disabled={isCurrentPlan || loadingPlan !== null}
                    onClick={() => handleCheckout(key)}
                  >
                    {loadingPlan === key ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isCurrentPlan ? (
                      "Plano Atual"
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Assinar
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Pricing;
