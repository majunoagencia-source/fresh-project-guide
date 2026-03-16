import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PLANS, PlanKey } from "@/lib/stripe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Sparkles, Loader2, Tag, X, Calculator, Lock, Star, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import bgInicio from "@/assets/bg-inicio.webp";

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

const planFeatures: Record<string, { features: string[]; hasCalculator: boolean }> = {
  mensal: {
    features: [
      "Acesso à área de membros",
      "Todos os cursos disponíveis",
      "Materiais para download",
      "Certificados de conclusão",
      "Comunidade exclusiva",
    ],
    hasCalculator: false,
  },
  semestral: {
    features: [
      "Acesso à área de membros",
      "Todos os cursos disponíveis",
      "Materiais para download",
      "Certificados de conclusão",
      "Comunidade exclusiva",
      "Suporte prioritário",
    ],
    hasCalculator: true,
  },
  anual: {
    features: [
      "Acesso à área de membros",
      "Todos os cursos disponíveis",
      "Materiais para download",
      "Certificados de conclusão",
      "Comunidade exclusiva",
      "Suporte prioritário",
    ],
    hasCalculator: true,
  },
};

const PublicPricing = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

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
      // Redirect to signup with plan info
      navigate(`/signup?plan=${planKey}`);
      return;
    }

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

  const isCurrentPlan = (key: string) => profile?.plan_type === key;

  return (
    <div className="min-h-screen relative">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img src={bgInicio} alt="" className="w-full h-full object-cover blur-sm opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-b from-pink-50/90 via-rose-50/80 to-pink-100/90" />
      </div>

      <div className="relative z-10 px-4 py-8 pb-24">
        <div className="max-w-5xl mx-auto">
          {/* Back link */}
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-8 transition-colors text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao login
          </Link>

          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 bg-pink-200/60 text-pink-700 px-4 py-1.5 rounded-full text-sm font-medium mb-4">
              <Crown className="h-4 w-4" />
              Criarte com Propósito
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
              Escolha o plano ideal para você
            </h1>
            <p className="text-muted-foreground max-w-lg mx-auto text-base">
              Tenha acesso a todos os cursos, materiais exclusivos e a comunidade CriArte.
              Planos Semestral e Anual incluem a <strong className="text-pink-600">Calculadora Artesã</strong>.
            </p>
          </div>

          {/* Calculator highlight banner */}
          <div className="max-w-2xl mx-auto mb-8 bg-gradient-to-r from-pink-100/80 to-rose-100/80 backdrop-blur-sm border border-pink-200/60 rounded-2xl p-5 flex items-center gap-4">
            <div className="bg-pink-200/80 rounded-xl p-3 shrink-0">
              <Calculator className="h-6 w-6 text-pink-600" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">Calculadora Artesã — Benefício Premium</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                Precifique seus produtos com precisão. Disponível nos planos <strong>Semestral</strong> e <strong>Anual</strong>.
              </p>
            </div>
            <Badge className="bg-pink-500 text-white shrink-0 ml-auto hidden sm:flex">Premium</Badge>
          </div>

          {/* Coupon */}
          <div className="max-w-md mx-auto mb-8">
            {appliedCoupon ? (
              <div className="flex items-center gap-2 bg-pink-100/80 border border-pink-200/60 rounded-xl px-4 py-3">
                <Tag className="h-4 w-4 text-pink-600 shrink-0" />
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
                  className="font-mono bg-white/70 border-pink-200/60"
                />
                <Button
                  variant="outline"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading || !couponInput.trim()}
                  className="border-pink-200/60 hover:bg-pink-50"
                >
                  {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
                </Button>
              </div>
            )}
          </div>

          {/* Plan cards */}
          <div className="grid gap-6 md:grid-cols-3 max-w-4xl mx-auto">
            {(Object.keys(PLANS) as PlanKey[]).map((key) => {
              const plan = PLANS[key];
              const current = isCurrentPlan(key);
              const isHighlight = "highlight" in plan && plan.highlight;
              const { hasCalculator, features } = planFeatures[key];
              const couponValid = !appliedCoupon || appliedCoupon.applicable_plans.includes(key);
              const { finalAmount, discountAmount } = calculateDiscount(plan.priceAmount, couponValid ? appliedCoupon : null);

              return (
                <div
                  key={key}
                  className={`relative rounded-2xl overflow-hidden transition-all duration-300 ${
                    isHighlight
                      ? "bg-white/95 shadow-xl shadow-pink-200/40 ring-2 ring-pink-400 scale-[1.03] md:scale-105"
                      : "bg-white/80 shadow-lg shadow-pink-100/30 border border-pink-100/60 hover:shadow-xl hover:shadow-pink-200/30"
                  } backdrop-blur-sm`}
                >
                  {/* Highlight badge */}
                  {isHighlight && (
                    <div className="bg-gradient-to-r from-pink-500 to-rose-400 text-white text-center py-2 text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      MAIS POPULAR
                    </div>
                  )}

                  {current && (
                    <Badge className="absolute top-3 right-3 bg-pink-100 text-pink-700 border-pink-200">
                      Seu Plano
                    </Badge>
                  )}

                  <div className="p-6 text-center">
                    <h3 className="text-lg font-semibold text-foreground mb-1">{plan.name}</h3>
                    <div className="mt-3 mb-1">
                      {discountAmount > 0 ? (
                        <>
                          <span className="text-base line-through text-muted-foreground">{plan.price}</span>
                          <div className="text-3xl font-bold text-foreground">
                            R$ {finalAmount.toFixed(2).replace(".", ",")}
                          </div>
                        </>
                      ) : (
                        <div className="text-3xl font-bold text-foreground">{plan.price}</div>
                      )}
                      <span className="text-muted-foreground text-sm">/{plan.interval}</span>
                    </div>
                    {discountAmount > 0 && (
                      <p className="text-xs text-pink-600 font-medium">
                        Economia de R$ {discountAmount.toFixed(2).replace(".", ",")}
                      </p>
                    )}
                    {"savings" in plan && plan.savings && discountAmount === 0 && (
                      <p className="text-xs text-pink-600 font-medium mt-1">{plan.savings}</p>
                    )}
                  </div>

                  <div className="px-6 pb-6">
                    <ul className="space-y-2.5 mb-5">
                      {features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <Check className="h-4 w-4 text-pink-500 shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}

                      {/* Calculator row */}
                      {hasCalculator ? (
                        <li className="flex items-start gap-2 text-sm font-semibold text-pink-600 bg-pink-50/80 rounded-lg px-2 py-1.5 -mx-2">
                          <Calculator className="h-4 w-4 shrink-0 mt-0.5" />
                          Calculadora Artesã inclusa
                        </li>
                      ) : (
                        <li className="flex items-start gap-2 text-sm text-muted-foreground/60 line-through">
                          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                          Calculadora Artesã
                        </li>
                      )}
                    </ul>

                    <Button
                      className={`w-full h-11 rounded-xl font-semibold text-sm ${
                        isHighlight
                          ? "bg-gradient-to-r from-pink-500 to-rose-400 hover:from-pink-600 hover:to-rose-500 text-white shadow-md shadow-pink-300/30"
                          : "bg-pink-100 text-pink-700 hover:bg-pink-200 border-0"
                      }`}
                      disabled={current || loadingPlan !== null}
                      onClick={() => handleCheckout(key)}
                    >
                      {loadingPlan === key ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : current ? (
                        "Plano Atual"
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          {user ? "Assinar" : "Assinar agora"}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer note */}
          <div className="text-center mt-10 space-y-2">
            <p className="text-sm text-muted-foreground">
              Pagamento seguro via Mercado Pago. Cancele quando quiser.
            </p>
            {!user && (
              <p className="text-sm text-muted-foreground">
                Já tem conta?{" "}
                <Link to="/login" className="text-pink-600 font-semibold hover:underline">
                  Faça login
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PublicPricing;
