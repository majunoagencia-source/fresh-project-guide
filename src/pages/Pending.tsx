import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, LogOut } from "lucide-react";
import { canAccessProtectedContent, getAccessBlockReason } from "@/lib/access";

const Pending = () => {
  const { user, signOut, profile, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const blockReason = getAccessBlockReason(profile);
  const hasAccess = canAccessProtectedContent(profile, isAdmin);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    if (hasAccess) {
      navigate("/", { replace: true });
    }
  }, [loading, user, hasAccess, navigate]);

  const isExpired = blockReason === "expired";
  const isMissingPlan = blockReason === "missing_plan";

  const title = isMissingPlan
    ? "Assine para acessar"
    : isExpired
    ? "Assinatura expirada"
    : "Acesso indisponível";

  const description = isMissingPlan
    ? "Você precisa assinar um plano para acessar a plataforma. Escolha o plano ideal para você!"
    : isExpired
    ? "Sua assinatura expirou. Renove seu plano para continuar acessando o conteúdo."
    : "Seu acesso está temporariamente indisponível. Se isso estiver incorreto, fale com a administração.";

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm text-center animate-fade-in">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/20 mb-6">
          <Clock className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">{title}</h1>
        <p className="text-muted-foreground mb-8">{description}</p>
        <div className="flex flex-col gap-3">
          {(isMissingPlan || isExpired) && (
            <Button onClick={() => navigate("/planos")} className="gap-2">
              {isExpired ? "Renovar Assinatura" : "Ver Planos e Assinar"}
            </Button>
          )}
          <Button variant={blockReason === "missing_plan" ? "outline" : "default"} onClick={signOut} className="gap-2">
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Pending;
