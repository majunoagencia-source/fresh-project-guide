import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Layers,
  FileText,
  Bot,
  Settings,
  PanelLeftClose,
  PanelLeft,
  ArrowLeft,
  Tag,
  ClipboardList,
  ShieldCheck,
  ImageIcon
} from "lucide-react";

import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminStudents from "@/components/admin/AdminStudents";
import AdminCourses from "@/components/admin/AdminCourses";
import AdminModules from "@/components/admin/AdminModules";
import AdminLessons from "@/components/admin/AdminLessons";
import AdminAIStudents from "@/components/admin/AdminAIStudents";
import AdminAICourses from "@/components/admin/AdminAICourses";
import AdminCoupons from "@/components/admin/AdminCoupons";
import AdminLeads from "@/components/admin/AdminLeads";
import AdminWebhooks from "@/components/admin/AdminWebhooks";
import AdminCoverOptimizer from "@/components/admin/AdminCoverOptimizer";

type AdminView = "dashboard" | "students" | "courses" | "modules" | "lessons" | "ai-students" | "ai-courses" | "coupons" | "leads" | "settings" | "webhooks" | "covers";


const ADMIN_NAV_KEY = "admin_nav_state";

interface AdminNavState {
  view: AdminView;
  courseId: string | null;
  moduleId: string | null;
}

function getPersistedNav(): AdminNavState {
  try {
    const raw = sessionStorage.getItem(ADMIN_NAV_KEY) || localStorage.getItem(ADMIN_NAV_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.view === "string") return parsed as AdminNavState;
    }
  } catch { /* ignore */ }
  return { view: "dashboard", courseId: null, moduleId: null };
}

function persistNav(state: AdminNavState) {
  try {
    const serialized = JSON.stringify(state);
    sessionStorage.setItem(ADMIN_NAV_KEY, serialized);
    localStorage.setItem(ADMIN_NAV_KEY, serialized);
  } catch { /* ignore */ }
}

const menuItems: { icon: typeof LayoutDashboard; label: string; view: AdminView }[] = [
  { icon: LayoutDashboard, label: "Dashboard", view: "dashboard" },
  { icon: Users, label: "Alunos", view: "students" },
  { icon: BookOpen, label: "Cursos", view: "courses" },
  { icon: Layers, label: "Módulos", view: "modules" },
  { icon: FileText, label: "Aulas", view: "lessons" },
  { icon: Bot, label: "IA Alunos", view: "ai-students" },
  { icon: Bot, label: "IA Cursos", view: "ai-courses" },
  { icon: Tag, label: "Cupons", view: "coupons" },
  { icon: ClipboardList, label: "Leads/Pesquisas", view: "leads" },
  { icon: ShieldCheck, label: "Pagamentos (Resiliência)", view: "webhooks" },
  { icon: ImageIcon, label: "Otimizar capas", view: "covers" },
];


const Admin = () => {
  const { isAdmin } = useAuth();

  const [navState, setNavState] = useState<AdminNavState>(getPersistedNav);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Persist nav state on every change
  useEffect(() => { persistNav(navState); }, [navState]);

  // Also persist on visibilitychange (iOS kills PWA tabs)
  useEffect(() => {
    const handle = () => {
      if (document.visibilityState === "hidden") {
        persistNav(navState);
      }
    };
    document.addEventListener("visibilitychange", handle);
    return () => document.removeEventListener("visibilitychange", handle);
  }, [navState]);

  const currentView = navState.view;
  const selectedCourseId = navState.courseId;
  const selectedModuleId = navState.moduleId;

  const setCurrentView = useCallback((view: AdminView) => {
    setNavState(prev => ({ ...prev, view }));
  }, []);

  const setSelectedCourseId = useCallback((id: string | null) => {
    setNavState(prev => ({ ...prev, courseId: id }));
  }, []);

  const setSelectedModuleId = useCallback((id: string | null) => {
    setNavState(prev => ({ ...prev, moduleId: id }));
  }, []);

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Acesso não autorizado</p>
      </div>
    );
  }

  const navigateToCourseModules = (courseId: string) => {
    setSelectedCourseId(courseId);
    setCurrentView("modules");
  };

  const navigateToModuleLessons = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    setCurrentView("lessons");
  };

  const renderView = () => {
    switch (currentView) {
      case "dashboard":
        return <AdminDashboard />;
      case "students":
        return <AdminStudents />;
      case "courses":
        return <AdminCourses onManageModules={navigateToCourseModules} />;
      case "modules":
        return (
          <AdminModules
            courseId={selectedCourseId}
            onBack={() => setCurrentView("courses")}
            onManageLessons={navigateToModuleLessons}
          />
        );
      case "lessons":
        return (
          <AdminLessons
            moduleId={selectedModuleId}
            courseId={selectedCourseId}
            onBack={() => setCurrentView("modules")}
          />
        );
      case "ai-students":
        return <AdminAIStudents />;
      case "ai-courses":
        return <AdminAICourses />;
      case "coupons":
        return <AdminCoupons />;
      case "leads":
        return <AdminLeads />;
      case "webhooks":
        return <AdminWebhooks />;
      case "covers":
        return <AdminCoverOptimizer />;

      default:
        return <AdminDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarCollapsed ? "w-16" : "w-56"
        } bg-card border-r border-border flex flex-col shrink-0 transition-all duration-200 sticky top-0 h-screen`}
      >
        {/* Sidebar Header */}
        <div className="p-3 flex items-center justify-between border-b border-border">
          {!sidebarCollapsed && (
            <span className="text-sm font-semibold text-foreground truncate">Painel Admin</span>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="h-8 w-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            {sidebarCollapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = currentView === item.view;
            return (
              <button
                key={item.view}
                onClick={() => setCurrentView(item.view)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
                title={item.label}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-2 border-t border-border">
          <Link to="/">
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <ArrowLeft className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Voltar ao App</span>}
            </button>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-h-screen overflow-y-auto">
        {renderView()}
      </main>
    </div>
  );
};

export default Admin;
