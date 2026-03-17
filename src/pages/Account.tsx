import { useAuth } from "@/contexts/AuthContext";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Mail, Hash, CalendarDays, ShieldCheck } from "lucide-react";

const Account = () => {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full bg-background">
          <AppSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </main>
        </div>
      </SidebarProvider>
    );
  }

  const createdAt = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("pt-BR", {
        day: "2-digit", month: "long", year: "numeric",
      })
    : "—";

  const statusLabel: Record<string, string> = {
    aprovado: "Ativa",
    pendente: "Pendente",
    bloqueado: "Bloqueada",
  };

  const items = [
    { icon: User, label: "Nome", value: profile?.name || "—" },
    { icon: Mail, label: "E-mail", value: user?.email || "—" },
    { icon: Hash, label: "ID do usuário", value: user?.id?.slice(0, 8) + "..." || "—" },
    { icon: CalendarDays, label: "Data de cadastro", value: createdAt },
    { icon: ShieldCheck, label: "Status da conta", value: statusLabel[profile?.status || ""] || profile?.status || "—" },
  ];

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <main className="flex-1 p-4 md:p-8 pb-24 lg:pb-8">
          <h1 className="text-2xl font-bold text-foreground mb-6">Minha Conta</h1>
          <Card className="max-w-lg">
            <CardHeader>
              <CardTitle className="text-lg">Dados do perfil</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <item.icon className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-sm text-foreground font-medium break-all">{item.value}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Account;
