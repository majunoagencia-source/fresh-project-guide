import { ShoppingCart } from "lucide-react";
import { useLocation } from "react-router-dom";

const HIDDEN_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password", "/planos", "/primeiro-acesso"];

const FloatingShopButton = () => {
  const location = useLocation();

  if (HIDDEN_PATHS.some((p) => location.pathname.startsWith(p))) return null;

  return (
    <a
      href="https://collshp.com/risleidecastilho321?view=storefront"
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex items-center gap-2 bg-primary text-primary-foreground px-5 py-3 rounded-full shadow-lg hover:scale-110 transition-transform duration-200 animate-pulse font-medium text-sm"
    >
      <ShoppingCart size={20} />
      Lista de Compras
    </a>
  );
};

export default FloatingShopButton;
