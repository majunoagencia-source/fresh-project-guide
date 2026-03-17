import { useState, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSubmitting = useRef(false);

  const planKey = searchParams.get("plan");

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

      // Auto-login happened (session exists)
      if (data.session) {
        toast.success("Conta criada com sucesso!");

        if (planKey) {
          // Redirect directly to checkout
          toast.loading("Redirecionando para o pagamento...");
          try {
            const { data: checkoutData, error: checkoutError } = await supabase.functions.invoke("create-checkout", {
              body: { planKey, couponCode: null },
            });
            if (checkoutError) throw checkoutError;
            if (checkoutData?.error) throw new Error(checkoutData.error);
            if (checkoutData?.url) {
              window.location.href = checkoutData.url;
              return;
            }
          } catch (err: any) {
            console.error("Checkout error after signup:", err);
            toast.dismiss();
            toast.error("Erro ao iniciar checkout. Redirecionando para planos...");
            navigate("/planos");
          }
        } else {
          // No plan selected, send to plans page
          navigate("/planos");
        }
      } else {
        // No auto-login (email confirmation required)
        toast.success("Conta criada! Verifique seu email para confirmar.");
        navigate("/login");
      }
    } finally {
      setLoading(false);
      isSubmitting.current = false;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-2">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Criar Conta</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {planKey ? "Crie sua conta para finalizar a assinatura" : "Junte-se à comunidade"}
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
            {loading ? "Criando..." : planKey ? "Criar Conta e Assinar" : "Criar Conta"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link to={planKey ? `/login?plan=${planKey}` : "/login"} className="text-primary font-medium hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
