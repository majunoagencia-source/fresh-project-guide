import { useEffect, useRef, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PLANS, PlanKey } from "@/lib/stripe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Sparkles, Loader2, Tag, X, Calculator, Lock, Star, ArrowLeft, CreditCard, QrCode } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { buildAuthPlanPath, buildCheckoutRedirectPath, isValidPlanKey, shouldAutoStartCheckout } from "@/lib/checkout";
import PixInlinePayment from "@/components/PixInlinePayment";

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
      "Comunidade exclusiva",
    ],
    hasCalculator: false,
  },
  semestral: {
    features: [
      "Acesso à área de membros",
      "Todos os cursos disponíveis",
      "Materiais para download",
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
      "Comunidade exclusiva",
      "Suporte prioritário",
    ],
    hasCalculator: true,
  },
};

const PublicPricing = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"recorrente" | "pix">("recorrente");
  const [pixCheckoutPlan, setPixCheckoutPlan] = useState<PlanKey | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const autoCheckoutStarted = useRef(false);

  const selectedPlan = searchParams.get("plan");
  const hasSelectedPlan = isValidPlanKey(selectedPlan);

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
      navigate(buildAuthPlanPath("/signup", planKey));
      return;
    }

    if (appliedCoupon && !appliedCoupon.applicable_plans.includes(planKey)) {
      toast.error("Cupom não válido para este plano");
      return;
    }

    // For Pix, show inline QR code instead of redirecting
    if (paymentMethod === "pix") {
      setPixCheckoutPlan(planKey);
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

  useEffect(() => {
    if (!user || !hasSelectedPlan || !shouldAutoStartCheckout(searchParams) || autoCheckoutStarted.current) {
      return;
    }

    autoCheckoutStarted.current = true;
    void handleCheckout(selectedPlan);
  }, [user, hasSelectedPlan, searchParams, selectedPlan]);

  const isCurrentPlan = (key: string) => {
    if (profile?.plan_type !== key) return false;
    // Only treat as "current" if plan is not expired
    if (!profile?.plan_expires_at) return false;
    return new Date() <= new Date(profile.plan_expires_at);
  };

  return (
    <div className="min-h-screen" style={{ background: '#121212' }}>
      <div className="px-4 py-8 pb-24">
        <div className="max-w-5xl mx-auto">
          <Link
            to={hasSelectedPlan ? buildAuthPlanPath("/login", selectedPlan) : "/login"}
            className="inline-flex items-center gap-2 mb-8 transition-colors text-sm"
            style={{ color: '#aaa' }}
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao login
          </Link>

          <div className="text-center mb-10">
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4"
              style={{ background: 'rgba(233,30,99,0.15)', color: '#F48FB1' }}
            >
              <Crown className="h-4 w-4" />
              Criarte com Propósito
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3" style={{ color: '#F5F5F5' }}>
              Escolha o plano ideal para você
            </h1>
            <p className="max-w-lg mx-auto text-base" style={{ color: '#aaa' }}>
              Tenha acesso a todos os cursos, materiais exclusivos e a comunidade CriArte.
              Planos Semestral e Anual incluem a <strong style={{ color: '#F48FB1' }}>Calculadora Artesã</strong>.
            </p>
          </div>

          <div
            className="max-w-2xl mx-auto mb-8 rounded-2xl p-5 flex items-center gap-4"
            style={{ background: 'rgba(233,30,99,0.1)', border: '1px solid rgba(233,30,99,0.2)' }}
          >
            <div className="rounded-xl p-3 shrink-0" style={{ background: 'rgba(233,30,99,0.15)' }}>
              <Calculator className="h-6 w-6" style={{ color: '#F48FB1' }} />
            </div>
            <div>
              <p className="font-semibold text-sm" style={{ color: '#F5F5F5' }}>Calculadora Artesã — Benefício Premium</p>
              <p className="text-xs mt-0.5" style={{ color: '#aaa' }}>
                Precifique seus produtos com precisão. Disponível nos planos <strong>Semestral</strong> e <strong>Anual</strong>.
              </p>
            </div>
            <Badge className="shrink-0 ml-auto hidden sm:flex border-0" style={{ background: '#E91E63', color: '#fff' }}>Premium</Badge>
          </div>

          {/* Payment Method Toggle */}
          <div className="max-w-md mx-auto mb-6">
            <p className="text-xs text-center mb-3" style={{ color: '#aaa' }}>Forma de pagamento</p>
            <div className="flex rounded-xl overflow-hidden" style={{ background: '#1E1E1E', border: '1px solid rgba(233,30,99,0.2)' }}>
              <button
                onClick={() => setPaymentMethod("recorrente")}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-all"
                style={{
                  background: paymentMethod === "recorrente" ? '#E91E63' : 'transparent',
                  color: paymentMethod === "recorrente" ? '#fff' : '#aaa',
                }}
              >
                <CreditCard className="h-4 w-4" />
                Cartão (recorrente)
              </button>
              <button
                onClick={() => setPaymentMethod("pix")}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-all"
                style={{
                  background: paymentMethod === "pix" ? '#E91E63' : 'transparent',
                  color: paymentMethod === "pix" ? '#fff' : '#aaa',
                }}
              >
                <QrCode className="h-4 w-4" />
                Pix (pagamento único)
              </button>
            </div>
            {paymentMethod === "pix" && (
              <p className="text-xs text-center mt-2" style={{ color: '#F48FB1' }}>
                Pagamento único pelo período escolhido. Sem cobrança automática.
              </p>
            )}
          </div>

          <div className="max-w-md mx-auto mb-8">
            {appliedCoupon ? (
              <div
                className="flex items-center gap-2 rounded-xl px-4 py-3"
                style={{ background: 'rgba(233,30,99,0.1)', border: '1px solid rgba(233,30,99,0.2)' }}
              >
                <Tag className="h-4 w-4 shrink-0" style={{ color: '#F48FB1' }} />
                <div className="flex-1">
                  <span className="text-sm font-medium" style={{ color: '#F5F5F5' }}>
                    Cupom <span className="font-mono font-bold">{appliedCoupon.code}</span> aplicado
                  </span>
                  <span className="text-xs block" style={{ color: '#aaa' }}>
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
                  style={{ background: '#1E1E1E', borderColor: 'rgba(233,30,99,0.3)', color: '#F5F5F5' }}
                />
                <Button
                  variant="outline"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading || !couponInput.trim()}
                  style={{ borderColor: 'rgba(233,30,99,0.3)', color: '#F48FB1' }}
                >
                  {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
                </Button>
              </div>
            )}
          </div>

          {pixCheckoutPlan ? (
            <div className="max-w-md mx-auto">
              <PixInlinePayment
                planKey={pixCheckoutPlan}
                couponCode={appliedCoupon?.code}
                onBack={() => setPixCheckoutPlan(null)}
              />
            </div>
          ) : (
          <div className="grid gap-6 md:grid-cols-3 max-w-4xl mx-auto">
            {(Object.keys(PLANS) as PlanKey[]).filter(k => k !== "mensal").map((key) => {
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
                    isHighlight ? "scale-[1.03] md:scale-105" : "hover:-translate-y-1"
                  }`}
                  style={{
                    background: isHighlight ? 'linear-gradient(135deg, #ff4d8d, #ff7aa8)' : '#1E1E1E',
                    boxShadow: isHighlight
                      ? '0 15px 40px rgba(255,77,141,0.25)'
                      : '0 10px 30px rgba(0,0,0,0.3)',
                  }}
                >
                  {isHighlight && (
                    <div
                      className="text-center py-2 text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5"
                      style={{ background: 'rgba(0,0,0,0.15)', color: '#fff' }}
                    >
                      <Star className="h-3.5 w-3.5 fill-current" />
                      MAIS POPULAR
                    </div>
                  )}

                  {current && (
                    <Badge
                      className="absolute top-3 right-3 border-0"
                      style={{ background: 'rgba(233,30,99,0.15)', color: '#F48FB1' }}
                    >
                      Seu Plano
                    </Badge>
                  )}

                  <div className="p-6 text-center">
                    <h3
                      className="text-lg font-semibold mb-1"
                      style={{ color: isHighlight ? '#fff' : '#F5F5F5' }}
                    >
                      {plan.name}
                    </h3>
                    <div className="mt-3 mb-1">
                      {discountAmount > 0 ? (
                        <>
                          <span
                            className="text-base line-through"
                            style={{ color: isHighlight ? 'rgba(255,255,255,0.7)' : '#777' }}
                          >
                            {plan.price}
                          </span>
                          <div
                            className="text-3xl font-bold"
                            style={{ color: isHighlight ? '#fff' : '#F5F5F5' }}
                          >
                            R$ {finalAmount.toFixed(2).replace('.', ',')}
                          </div>
                        </>
                      ) : (
                        <div
                          className="text-3xl font-bold"
                          style={{ color: isHighlight ? '#fff' : '#F5F5F5' }}
                        >
                          {plan.price}
                        </div>
                      )}
                      <span
                        className="text-sm"
                        style={{ color: isHighlight ? 'rgba(255,255,255,0.8)' : '#aaa' }}
                      >
                        /{plan.interval}
                      </span>
                    </div>
                    {discountAmount > 0 && (
                      <p
                        className="text-xs font-medium"
                        style={{ color: isHighlight ? '#FFE0EB' : '#F48FB1' }}
                      >
                        Economia de R$ {discountAmount.toFixed(2).replace('.', ',')}
                      </p>
                    )}
                    {"savings" in plan && plan.savings && discountAmount === 0 && (
                      <p
                        className="text-xs font-medium mt-1"
                        style={{ color: isHighlight ? '#FFE0EB' : '#F48FB1' }}
                      >
                        {plan.savings}
                      </p>
                    )}
                  </div>

                  <div className="px-6 pb-6">
                    <ul className="space-y-2.5 mb-5">
                      {features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2 text-sm"
                          style={{ color: isHighlight ? 'rgba(255,255,255,0.9)' : '#ccc' }}
                        >
                          <Check
                            className="h-4 w-4 shrink-0 mt-0.5"
                            style={{ color: isHighlight ? '#FFE0EB' : '#F48FB1' }}
                          />
                          {f}
                        </li>
                      ))}

                      {hasCalculator ? (
                        <li
                          className="flex items-start gap-2 text-sm font-semibold rounded-lg px-2 py-1.5 -mx-2"
                          style={{
                            color: isHighlight ? '#fff' : '#F48FB1',
                            background: isHighlight ? 'rgba(255,255,255,0.2)' : 'rgba(233,30,99,0.12)',
                          }}
                        >
                          <Calculator className="h-4 w-4 shrink-0 mt-0.5" />
                          Calculadora Artesã inclusa
                        </li>
                      ) : (
                        <li
                          className="flex items-start gap-2 text-sm line-through"
                          style={{ color: '#666' }}
                        >
                          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                          Calculadora Artesã
                        </li>
                      )}
                    </ul>

                    <Button
                      className="w-full h-11 rounded-xl font-semibold text-sm border-0"
                      style={
                        isHighlight
                          ? { background: '#fff', color: '#E91E63' }
                          : { background: '#ff4d8d', color: '#fff' }
                      }
                      disabled={loadingPlan !== null && loadingPlan !== key}
                      onClick={() => handleCheckout(key)}
                    >
                      {loadingPlan === key ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : current ? (
                        "Plano Atual"
                      ) : (
                        <>
                          {paymentMethod === "pix" ? <QrCode className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                          {user
                            ? paymentMethod === "pix" ? "Pagar com Pix" : "Assinar"
                            : paymentMethod === "pix" ? "Pagar com Pix" : "Assinar agora"}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          <div className="text-center mt-10 space-y-2">
            <p className="text-sm" style={{ color: '#888' }}>
              Pagamento seguro via Mercado Pago. Cancele quando quiser.
            </p>
            {!user && (
              <p className="text-sm" style={{ color: '#888' }}>
                Já tem conta?{" "}
                <Link
                  to={hasSelectedPlan ? buildCheckoutRedirectPath(selectedPlan) : "/login"}
                  className="font-semibold hover:underline"
                  style={{ color: '#F48FB1' }}
                >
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
