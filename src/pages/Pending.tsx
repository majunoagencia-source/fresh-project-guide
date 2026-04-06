import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, LogOut, CreditCard, ShoppingCart } from "lucide-react";
import { canAccessProtectedContent, getAccessBlockReason } from "@/lib/access";
import { useCoursePurchases } from "@/hooks/useCoursePurchases";
import { isCoursePurchaseValid } from "@/lib/access";

const Pending = () => {
  const { user, signOut, profile, isAdmin, loading } = useAuth();
  const { purchases, loading: purchasesLoading } = useCoursePurchases();
  const navigate = useNavigate();

  const isLoading = loading || purchasesLoading;
  const blockReason = !isLoading ? getAccessBlockReason(profile) : null;
  const hasAccess = !isLoading && canAccessProtectedContent(profile, isAdmin);

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    if (hasAccess) {
      navigate("/", { replace: true });
      return;
    }

    // If user has valid individual purchases AND is approved, send them to dashboard
    // Don't redirect blocked/inactive users to avoid loop with ProtectedRoute
    const hasValidPurchase = purchases.some(p => isCoursePurchaseValid(p));
    if (hasValidPurchase && profile?.status === "aprovado") {
      navigate("/", { replace: true });
    }
  }, [isLoading, user, hasAccess, purchases, profile, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-md text-center animate-fade-in">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-amber-500/15 mb-6">
          <Clock className="h-10 w-10 text-amber-500" />
        </div>

        <h1 className="text-2xl font-bold text-foreground mb-3">
          Acesso temporariamente indisponível
        </h1>

        <p className="text-muted-foreground mb-8 leading-relaxed">
          Seu acesso foi pausado por falta de pagamento. Para continuar utilizando nossos serviços, escolha uma das opções abaixo e renove seu acesso.
        </p>

        <div className="flex flex-col gap-3">
          <Button
            onClick={() => navigate("/assinatura")}
            className="gap-2 w-full"
            size="lg"
          >
            <CreditCard className="h-4 w-4" />
            Renovar Plano
          </Button>

          <Button
            variant="outline"
            onClick={() => navigate("/planos")}
            className="gap-2 w-full"
            size="lg"
          >
            <ShoppingCart className="h-4 w-4" />
            Comprar Novo Plano
          </Button>

          <Button
            variant="ghost"
            onClick={signOut}
            className="gap-2 w-full text-muted-foreground"
            size="lg"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Pending;
