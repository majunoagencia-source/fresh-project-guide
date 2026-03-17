import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Mail, KeyRound, CheckCircle2, ShieldAlert } from "lucide-react";
import bgInicio from "@/assets/bg-inicio.webp";

const FirstAccess = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Check if this email exists as an enrolled student
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, plan_type, status")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (profileError) {
        toast.error("Erro ao verificar email. Tente novamente.");
        setLoading(false);
        return;
      }

      if (!profile) {
        toast.error("Este email não está cadastrado na plataforma. Fale com a administração ou assine um plano.");
        setLoading(false);
        return;
      }

      if (profile.status === "bloqueado") {
        toast.error("Este acesso está bloqueado. Entre em contato com a administração.");
        setLoading(false);
        return;
      }

      // Email exists and is not blocked — send reset link
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        toast.error("Não conseguimos enviar o email. Tente novamente em alguns minutos.");
      } else {
        setSent(true);
      }
    } catch {
      toast.error("Erro inesperado. Tente novamente.");
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img src={bgInicio} alt="" className="w-full h-full object-cover blur-sm" />
        <div className="absolute inset-0 bg-pink-900/40" />
      </div>

      <div className="w-full max-w-md animate-fade-in relative z-10 bg-card/80 backdrop-blur-md rounded-2xl p-8 border border-border/50 shadow-2xl">
        <Link to="/login" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-6">
          <ArrowLeft className="h-4 w-4" /> Voltar ao login
        </Link>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-foreground">Primeiro Acesso</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Bem-vinda à nova plataforma! 🌸
          </p>
        </div>

        {sent ? (
          <div className="text-center space-y-4">
            <CheckCircle2 className="h-16 w-16 text-primary mx-auto" />
            <h2 className="text-lg font-semibold text-foreground">Email enviado!</h2>
            <p className="text-sm text-muted-foreground">
              Enviamos um link para <span className="text-primary font-medium">{email}</span>.
              <br />Clique no link do email para criar sua senha.
            </p>
            <p className="text-xs text-muted-foreground mt-4">
              Não recebeu? Verifique sua caixa de spam ou{" "}
              <button
                onClick={() => setSent(false)}
                className="text-primary hover:underline font-medium"
              >
                tente novamente
              </button>
            </p>
          </div>
        ) : (
          <>
            {/* Steps */}
            <div className="space-y-3 mb-6">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                  <Mail className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">1. Digite seu email</p>
                  <p className="text-xs text-muted-foreground">O mesmo email cadastrado pela administração</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                  <KeyRound className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">2. Crie sua nova senha</p>
                  <p className="text-xs text-muted-foreground">Você receberá um link no email para criar</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">3. Pronto!</p>
                  <p className="text-xs text-muted-foreground">Acesse todos os seus conteúdos normalmente</p>
                </div>
              </div>
            </div>

            <div className="bg-muted/30 border border-border/50 rounded-lg p-3 mb-4 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                Apenas emails previamente cadastrados pela administração podem usar este recurso.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                type="email"
                placeholder="Digite seu e-mail..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-card/60 border-border h-12"
              />
              <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={loading}>
                {loading ? "Verificando..." : "Criar minha senha"}
              </Button>
            </form>

            <p className="text-center text-xs text-muted-foreground mt-4">
              Ainda não é aluna?{" "}
              <Link to="/planos" className="text-primary font-medium hover:underline">
                Assine um plano
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default FirstAccess;