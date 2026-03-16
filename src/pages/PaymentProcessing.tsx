import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

type Status = "verifying" | "success" | "timeout";

const PaymentProcessing = () => {
  const { user, checkSubscription, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<Status>("verifying");
  const [activatedPlan, setActivatedPlan] = useState<string | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const attemptRef = useRef(0);
  const planParam = searchParams.get("plan");

  useEffect(() => {
    if (!user) return;

    // Capture initial plan to detect changes
    let initialPlanType = "free";
    
    const startPolling = async () => {
      // Get initial plan
      const { data: initialProfile } = await supabase
        .from("profiles")
        .select("plan_type")
        .eq("id", user.id)
        .single();
      
      initialPlanType = initialProfile?.plan_type || "free";

      const poll = async () => {
        attemptRef.current++;
        
        try {
          // Call check-subscription to sync with Mercado Pago
          await checkSubscription();
          await refreshProfile();

          // Read fresh profile data
          const { data } = await supabase
            .from("profiles")
            .select("plan_type, status, active")
            .eq("id", user.id)
            .single();

          if (data && data.status === "aprovado" && data.plan_type !== "free") {
            // Plan was activated or upgraded
            const isUpgradeOrNew = data.plan_type !== initialPlanType;
            if (isUpgradeOrNew || data.active) {
              setActivatedPlan(data.plan_type);
              setStatus("success");
              if (pollingRef.current) clearInterval(pollingRef.current);
              
              toast.success("🎉 Plano ativado com sucesso!");
              
              // Redirect after showing success
              setTimeout(() => {
                navigate("/", { replace: true });
              }, 3000);
              return;
            }
          }
        } catch (e) {
          console.error("Polling error:", e);
        }

        // Timeout after ~2 minutes (24 attempts * 5s)
        if (attemptRef.current >= 24) {
          setStatus("timeout");
          if (pollingRef.current) clearInterval(pollingRef.current);
        }
      };

      // First poll immediately
      await poll();
      pollingRef.current = setInterval(poll, 5000);
    };

    startPolling();

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [user]);

  const handleRetry = async () => {
    setStatus("verifying");
    attemptRef.current = 0;

    try {
      await checkSubscription();
      await refreshProfile();

      const { data } = await supabase
        .from("profiles")
        .select("plan_type, status, active")
        .eq("id", user?.id ?? "")
        .single();

      if (data && data.status === "aprovado" && data.plan_type !== "free") {
        setActivatedPlan(data.plan_type);
        setStatus("success");
        toast.success("🎉 Plano ativado com sucesso!");
        setTimeout(() => navigate("/", { replace: true }), 3000);
      } else {
        setStatus("timeout");
        toast.info("Pagamento ainda sendo processado. Tente novamente em alguns minutos.");
      }
    } catch {
      setStatus("timeout");
    }
  };

  const planLabels: Record<string, string> = {
    mensal: "Mensal",
    semestral: "Semestral",
    anual: "Anual",
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        {status === "verifying" && (
          <>
            <Loader2 className="h-16 w-16 animate-spin text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">
              Confirmando seu pagamento...
            </h1>
            <p className="text-muted-foreground">
              Estamos verificando a confirmação do seu pagamento junto ao Mercado Pago. 
              Isso pode levar alguns segundos.
            </p>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              Verificação em andamento...
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">
              Pagamento confirmado! 🎉
            </h1>
            <p className="text-muted-foreground">
              Seu plano <span className="font-semibold text-foreground">
                {planLabels[activatedPlan || ""] || activatedPlan}
              </span> foi ativado com sucesso.
            </p>
            <p className="text-sm text-muted-foreground">
              Redirecionando para sua área de membros...
            </p>
          </>
        )}

        {status === "timeout" && (
          <>
            <AlertCircle className="h-16 w-16 text-amber-500 mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">
              Pagamento em processamento
            </h1>
            <p className="text-muted-foreground">
              Seu pagamento foi recebido mas ainda está sendo processado pelo Mercado Pago. 
              O acesso será liberado automaticamente assim que confirmado.
            </p>
            <div className="flex flex-col gap-3 pt-4">
              <button
                onClick={handleRetry}
                className="w-full px-4 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
              >
                Verificar novamente
              </button>
              <button
                onClick={() => navigate("/", { replace: true })}
                className="w-full px-4 py-3 rounded-lg border border-border text-foreground font-medium hover:bg-muted transition-colors"
              >
                Ir para área de membros
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentProcessing;
