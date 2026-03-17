import { useState, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Sparkles, Loader2 } from "lucide-react";
import { buildAuthPlanPath, buildPlanSelectionPath, isValidPlanKey } from "@/lib/checkout";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSubmitting = useRef(false);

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
      console.error("Checkout error after signup:", err);
      toast.error("Conta criada! Redirecionando para os planos...");
      navigate(buildPlanSelectionPath(selectedPlan as any), { replace: true });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting.current || loading) return;
    isSubmitting.current = true;

    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem");
      isSubmitting.current = false;
      return;
    }
    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      isSubmitting.current = false;
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });

      if (error) {
        if (error.message?.toLowerCase().includes("rate limit")) {
          toast.error("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
        } else {
          toast.error(error.message);
        }
        return;
      }

      if (data.session) {
        toast.success("Conta criada com sucesso!");
        if (hasSelectedPlan) {
          // Go directly to MP checkout
          await startCheckout(planKey);
          return;
        }
        navigate("/planos", { replace: true });
        return;
      }

      // No session = email confirmation required
      toast.success(
        hasSelectedPlan
          ? "Conta criada! Faça login para continuar ao checkout."
          : "Conta criada! Verifique seu email para confirmar."
      );
      navigate(hasSelectedPlan ? buildAuthPlanPath("/login", planKey) : "/login", { replace: true });
    } finally {
      setLoading(false);
      isSubmitting.current = false;
    }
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
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-2">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Criar Conta</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {hasSelectedPlan ? "Crie sua conta para seguir ao checkout" : "Junte-se à comunidade"}
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <Input
            placeholder="Seu nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="bg-card border-border h-12"
          />
          <Input
            type="email"
            placeholder="Seu email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="bg-card border-border h-12"
          />
          <Input
            type="password"
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="bg-card border-border h-12"
          />
          <Input
            type="password"
            placeholder="Confirmar senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="bg-card border-border h-12"
          />
          <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={loading}>
            {loading ? "Criando..." : hasSelectedPlan ? "Criar conta e ir ao pagamento" : "Criar Conta"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link to={hasSelectedPlan ? buildAuthPlanPath("/login", planKey) : "/login"} className="text-primary font-medium hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
