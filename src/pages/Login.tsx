import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import bgInicio from "@/assets/bg-inicio.webp";
import { buildPlanSelectionPath, isValidPlanKey } from "@/lib/checkout";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planKey = searchParams.get("plan");
  const hasSelectedPlan = isValidPlanKey(planKey);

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
      navigate(`${buildPlanSelectionPath(planKey)}&startCheckout=1`, { replace: true });
      return;
    }

    navigate("/", { replace: true });
  };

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
        </div>
      </div>
    </div>
  );
};

export default Login;
