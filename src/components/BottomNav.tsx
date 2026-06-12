import { Home, BookOpen, MessageCircle, Trophy, User, Download } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const BottomNav = () => {
  const location = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  const items = [
    { icon: Home, label: "Home", href: "/" },
    { icon: BookOpen, label: "Cursos", href: "/#cursos" },
    { icon: MessageCircle, label: "Comunidade", href: "/community" },
    { icon: Trophy, label: "Progresso", href: "/achievements" },
    { icon: User, label: "Conta", href: "/conta" },
  ];

  // Hide on certain pages
  const hiddenPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/pending", "/expired", "/planos", "/admin", "/curso/", "/course/", "/curso-amor-de-mae", "/pesquisa", "/prospera-artesa"];
  if (hiddenPaths.some((p) => location.pathname.startsWith(p))) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border lg:hidden safe-area-bottom">
      <div className="flex items-center justify-around px-2 py-1">
        {items.map((item) => {
          const isActive = location.pathname === item.href || 
            (item.href === "/" && location.pathname === "/");
          return (
            <Link
              key={item.label}
              to={item.href}
              className={`flex flex-col items-center gap-0.5 py-2 px-3 rounded-lg transition-colors ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
        {!isInstalled && deferredPrompt && (
          <button
            onClick={handleInstall}
            className="flex flex-col items-center gap-0.5 py-2 px-3 rounded-lg text-primary animate-pulse"
          >
            <Download className="h-5 w-5" />
            <span className="text-[10px] font-medium">Instalar</span>
          </button>
        )}
      </div>
    </nav>
  );
};

export default BottomNav;
