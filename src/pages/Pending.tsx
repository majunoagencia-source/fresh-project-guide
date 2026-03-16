import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, LogOut } from "lucide-react";

const Pending = () => {
  const { user, signOut, profile, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const isExpired = profile?.plan_expires_at && new Date(profile.plan_expires_at) < new Date();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    // If user has valid access, redirect to home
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
          {isExpired ? "Plano Expirado" : "Acesso Indisponível"}
        </h1>
        <p className="text-muted-foreground mb-8">
          {isExpired
            ? "Seu plano de acesso expirou. Renove seu plano para continuar acessando a plataforma."
            : "Você precisa assinar um plano para acessar a plataforma."}
        </p>
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate("/planos")} className="gap-2">
            Ver Planos
          </Button>
          <Button variant="outline" onClick={signOut} className="gap-2">
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Pending;
