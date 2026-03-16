import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, LogOut } from "lucide-react";

const Pending = () => {
  const { user, signOut, profile, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const isBlocked = profile?.status === "bloqueado";
  const isExpired = profile?.plan_expires_at && new Date(profile.plan_expires_at) < new Date();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    if (isAdmin || (profile?.status === "aprovado" && !isExpired)) {
      navigate("/", { replace: true });
    }
  }, [loading, user, isAdmin, profile?.status, isExpired, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm text-center animate-fade-in">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/20 mb-6">
          <Clock className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">
          {isBlocked ? "Acesso Bloqueado" : isExpired ? "Plano Expirado" : "Conta Pendente"}
        </h1>
        <p className="text-muted-foreground mb-8">
          {isBlocked
            ? "Sua conta foi bloqueada. Entre em contato com o administrador."
            : isExpired
            ? "Seu plano de acesso expirou. Entre em contato com o administrador para renovar."
            : "Sua conta está aguardando aprovação do administrador. Você será notificado quando for aprovado."}
        </p>
        <Button variant="outline" onClick={signOut} className="gap-2">
          <LogOut className="h-4 w-4" /> Sair
        </Button>
      </div>
    </div>
  );
};

export default Pending;
