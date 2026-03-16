import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PLANS, PlanKey } from "@/lib/stripe";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Sparkles, ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router-dom";

const features = [
  "Acesso a todos os cursos",
  "Materiais para download",
  "Certificados de conclusão",
  "Comunidade exclusiva",
  "Suporte prioritário",
];

const Pricing = () => {
  const { user, profile, checkSubscription, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [verifying, setVerifying] = useState(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Polling: check subscription status every 5s for up to 2 minutes after checkout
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
      const maxAttempts = 24; // 2 minutes (24 x 5s)

      const poll = async () => {
        attempts++;
        try {
          await checkSubscription();
          await refreshProfile();
          // Check if plan was updated (not free/mensal anymore means upgrade worked)
          const { data } = await supabase
            .from("profiles")
            .select("plan_type, status")
            .eq("id", user?.id ?? "")
            .single();

          if (data && data.status === "aprovado" && data.plan_type !== "mensal") {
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

      poll(); // first check immediately
      pollingRef.current = setInterval(poll, 5000);
    }

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  const handleCheckout = async (planKey: PlanKey) => {
    if (!user) {
      navigate("/login");
      return;
    }

    setLoadingPlan(planKey);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { planKey },
      });

      if (error) throw error;
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      toast.error("Erro ao iniciar checkout. Tente novamente.");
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

        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(PLANS) as PlanKey[]).map((key) => {
            const plan = PLANS[key];
            const isCurrentPlan = profile?.plan_type === key;
            const isHighlight = "highlight" in plan && plan.highlight;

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
                    <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                    <span className="text-muted-foreground text-sm">/{plan.interval}</span>
                  </div>
                  {"savings" in plan && plan.savings && (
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
