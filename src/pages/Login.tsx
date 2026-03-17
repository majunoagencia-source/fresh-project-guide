import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import bgInicio from "@/assets/bg-inicio.webp";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planKey = searchParams.get("plan");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error("Email ou senha inválidos");
    } else {
      if (planKey) {
        // User came from plan selection, redirect to checkout
        toast.loading("Redirecionando para o pagamento...");
        try {
          const { data, error: checkoutError } = await supabase.functions.invoke("create-checkout", {
            body: { planKey, couponCode: null },
          });
          if (checkoutError) throw checkoutError;
          if (data?.error) throw new Error(data.error);
          if (data?.url) {
            window.location.href = data.url;
            return;
          }
        } catch (err: any) {
          console.error("Checkout error after login:", err);
          toast.dismiss();
          toast.error("Erro ao iniciar checkout. Redirecionando para planos...");
          navigate("/planos");
          return;
        }
      }
      navigate("/");
    }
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
            {planKey ? "Faça login para finalizar sua assinatura" : "Acesse sua conta"}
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
            {loading ? "Entrando..." : planKey ? "Entrar e Assinar" : "Entrar"}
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
            <Link to={planKey ? `/planos` : "/planos"} className="text-primary font-semibold hover:underline">
              Assine agora
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
