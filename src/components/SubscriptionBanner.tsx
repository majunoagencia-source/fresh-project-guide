import { useAuth } from "@/contexts/AuthContext";
import { AlertTriangle, XCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const SubscriptionBanner = () => {
  const { profile, isAdmin } = useAuth();
  const navigate = useNavigate();

  if (isAdmin || !profile) return null;

  const planType = profile.plan_type || "free";
  if (planType === "free") return null;

  const expiresAt = profile.plan_expires_at ? new Date(profile.plan_expires_at) : null;
  if (!expiresAt) return null;

  const now = new Date();
  const diffMs = expiresAt.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  // Already expired
  if (diffDays <= 0) {
    return (
      <div className="bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3 flex items-center gap-3 mx-4 mt-4">
        <XCircle className="h-5 w-5 text-destructive shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium text-destructive">Seu acesso expirou</p>
          <p className="text-xs text-destructive/80">Renove agora para continuar acessando os cursos.</p>
        </div>
        <Button size="sm" variant="destructive" onClick={() => navigate("/planos")} className="shrink-0 gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Renovar
        </Button>
      </div>
    );
  }

  // Expiring within 3 days
  if (diffDays <= 3) {
    return (
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3 flex items-center gap-3 mx-4 mt-4">
        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
            Seu acesso vence {diffDays === 1 ? "amanhã" : `em ${diffDays} dias`}
          </p>
          <p className="text-xs text-amber-600/80 dark:text-amber-400/70">Renove para não perder o acesso aos cursos.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => navigate("/planos")} className="shrink-0 gap-1.5 border-amber-500/40 text-amber-700 hover:bg-amber-500/10">
          <RefreshCw className="h-3.5 w-3.5" />
          Renovar
        </Button>
      </div>
    );
  }

  // Expiring within 7 days
  if (diffDays <= 7) {
    return (
      <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-3 flex items-center gap-3 mx-4 mt-4">
        <AlertTriangle className="h-5 w-5 text-primary/70 shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">Seu acesso vence em {diffDays} dias</p>
          <p className="text-xs text-muted-foreground">Renove para garantir acesso contínuo.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => navigate("/planos")} className="shrink-0">
          Renovar
        </Button>
      </div>
    );
  }

  return null;
};

export default SubscriptionBanner;
