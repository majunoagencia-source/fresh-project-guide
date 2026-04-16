import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, Zap } from "lucide-react";
import bgInicio from "@/assets/bg-inicio.webp";
import { buildPlanSelectionPath, isValidPlanKey } from "@/lib/checkout";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planKey = searchParams.get("plan");
  const hasSelectedPlan = isValidPlanKey(planKey);

  const startCheckout = async (selectedPlan: string) => {
    setCheckoutLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { planKey: selectedPlan },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error("URL de checkout não recebida");
    } catch (err: any) {
      console.error("Checkout error after login:", err);
      toast.error("Erro ao iniciar checkout. Redirecionando para os planos...");
      navigate(buildPlanSelectionPath(selectedPlan as any), { replace: true });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      toast.error("Email ou senha inválidos");
      return;
    }

    if (hasSelectedPlan) {
      await startCheckout(planKey);
      return;
    }

    navigate("/", { replace: true });
  };

  if (checkoutLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-foreground font-semibold">Redirecionando para o pagamento...</p>
        <p className="text-sm text-muted-foreground">Aguarde, você será levada ao checkout do Mercado Pago.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <div className="fixed inset-0 z-0">
        <img src={bgInicio} alt="" className="w-full h-full object-cover blur-sm" />
        <div className="absolute inset-0 bg-pink-900/40" />
      </div>

      <div className="w-full max-w-md animate-fade-in relative z-10 bg-card/80 backdrop-blur-md rounded-2xl p-8 border border-border/50 shadow-2xl">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-foreground">Criarte com Propósito</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {hasSelectedPlan ? "Faça login para seguir ao checkout" : "Acesse sua conta"}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <Input
            type="email"
            placeholder="Digite seu e-mail..."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="bg-card/60 border-border h-12"
          />
          <Input
            type="password"
            placeholder="Digite sua senha..."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="bg-card/60 border-border h-12"
          />

          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-muted-foreground cursor-pointer">
              <input type="checkbox" className="rounded border-border accent-primary" />
              Lembre-se de mim
            </label>
            <Link to="/forgot-password" className="text-muted-foreground hover:text-primary transition-colors">
              Esqueceu sua senha?
            </Link>
          </div>

          <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={loading}>
            {loading ? "Entrando..." : hasSelectedPlan ? "Entrar e ir ao pagamento" : "Entrar"}
          </Button>
        </form>

        <div className="mt-6 text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Primeira vez aqui?{" "}
            <Link to="/primeiro-acesso" className="text-primary font-semibold hover:underline">
              Já sou aluna, criar minha senha
            </Link>
          </p>
          <p className="text-sm text-muted-foreground">
            Ainda não é aluna?{" "}
            <Link to={hasSelectedPlan ? buildPlanSelectionPath(planKey) : "/planos"} className="text-primary font-semibold hover:underline">
              Assine agora
            </Link>
          </p>
          <Link
            to="/curso-amor-de-mae"
            className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-transform hover:scale-105 active:scale-95 animate-pulse"
            style={{ background: "linear-gradient(135deg, #EC4899, #BE185D)", color: "#fff", boxShadow: "0 4px 15px rgba(236,72,153,0.4)" }}
          >
            <Zap className="h-4 w-4 fill-current" />
            ⚡ Promoção Relâmpago
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
