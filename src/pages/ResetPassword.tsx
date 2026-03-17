import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Listen for the PASSWORD_RECOVERY event from Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY" && session) {
          setReady(true);
          setChecking(false);
        } else if (event === "SIGNED_IN" && session) {
          // Sometimes recovery comes as SIGNED_IN with recovery type in hash
          const hash = window.location.hash;
          if (hash.includes("type=recovery")) {
            setReady(true);
            setChecking(false);
          }
        }
      }
    );

    // Also check the hash directly (for cases where event already fired)
    const hash = window.location.hash;
    if (hash.includes("access_token") && hash.includes("type=recovery")) {
      // Supabase client will process the hash automatically
      // Wait a moment for the auth state to update
      const timer = setTimeout(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session) {
            setReady(true);
          }
          setChecking(false);
        });
      }, 1500);
      return () => {
        clearTimeout(timer);
        subscription.unsubscribe();
      };
    }

    // If no recovery tokens at all, wait a bit then show error
    const fallbackTimer = setTimeout(() => {
      if (!ready) {
        setChecking(false);
      }
    }, 3000);

    return () => {
      clearTimeout(fallbackTimer);
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não coincidem");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Senha atualizada com sucesso!");
      navigate("/");
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground text-sm">Verificando link de recuperação...</p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-background">
        <div className="w-full max-w-sm text-center space-y-4">
          <h1 className="text-2xl font-bold text-foreground">Link Inválido ou Expirado</h1>
          <p className="text-muted-foreground text-sm">
            O link de recuperação de senha é inválido ou já foi utilizado. Solicite um novo link.
          </p>
          <Button onClick={() => navigate("/forgot-password")} className="w-full h-12">
            Solicitar novo link
          </Button>
          <Button variant="ghost" onClick={() => navigate("/login")} className="w-full">
            Voltar ao login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground mb-6">Nova Senha</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="password"
            placeholder="Nova senha (mínimo 6 caracteres)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className="bg-card border-border h-12"
          />
          <Input
            type="password"
            placeholder="Confirmar nova senha"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            minLength={6}
            className="bg-card border-border h-12"
          />
          <Button type="submit" className="w-full h-12" disabled={loading}>
            {loading ? "Salvando..." : "Salvar Senha"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
