import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import LazyImage from "@/components/LazyImage";
import { ArrowLeft, ChevronLeft, ChevronRight, CheckCircle2, Sparkles, BookOpen } from "lucide-react";

interface Module {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  sort_order: number;
}

interface CourseOverviewProps {
  courseId: string;
  courseTitle: string;
  onSelectModule: (moduleId: string) => void;
}

const ModuleCard = ({ mod, isCompleted, onClick, eager = false }: { mod: Module; isCompleted: boolean; onClick: () => void; eager?: boolean }) => (
  <button
    onClick={onClick}
    className="group relative rounded-2xl overflow-hidden bg-card border border-border transition-all duration-300 hover:scale-[1.03] hover:shadow-xl hover:shadow-primary/15 hover:border-primary/30 text-left focus:outline-none focus:ring-2 focus:ring-primary/50 w-full"
  >
    <div className="relative w-full overflow-hidden">
      {mod.cover_image ? (
        <LazyImage src={mod.cover_image} alt={mod.title} rootMargin={eager ? "300px" : "100px"} className="w-full h-auto object-contain transition-transform duration-300 group-hover:scale-105" placeholderClassName="aspect-square" />

      ) : (
        <div className="w-full aspect-square flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
          <BookOpen className="h-10 w-10 text-primary/50" />
        </div>
      )}
      {isCompleted && (
        <div className="absolute top-2 right-2 h-7 w-7 rounded-full bg-primary flex items-center justify-center shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
    </div>
    <div className="p-3">
      <p className="text-xs sm:text-sm font-semibold text-foreground line-clamp-2 leading-tight">{mod.title}</p>
      {mod.description && (
        <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1 mt-1">{mod.description}</p>
      )}
    </div>
    <div className={`h-1 w-full ${isCompleted ? "bg-primary" : "bg-border"}`} />
  </button>
);

const PAGE_SIZE = 8;

const CourseOverview = ({ courseId, courseTitle, onSelectModule }: CourseOverviewProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [modules, setModules] = useState<Module[]>([]);
  const [completedModules, setCompletedModules] = useState<Set<string>>(new Set());
  const [totalLessons, setTotalLessons] = useState(0);
  const [completedTotal, setCompletedTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const sentinelRefDesktop = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);


  useEffect(() => {
    if (!courseId || !user) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const [modsRes, lessonsRes, progressRes] = await Promise.all([
          supabase.from("course_modules").select("id, title, description, cover_image, sort_order").eq("course_id", courseId).order("sort_order"),
          supabase.from("lessons").select("id, module_id").eq("course_id", courseId),
          supabase.from("lesson_progress").select("lesson_id").eq("user_id", user.id).eq("completed", true),
        ]);

        if (cancelled) return;

        const mods = (modsRes.data || []) as Module[];
        setModules(mods);

        const allLessons = lessonsRes.data || [];
        const completedSet = new Set((progressRes.data || []).map((p) => p.lesson_id));

        setTotalLessons(allLessons.length);
        setCompletedTotal(allLessons.filter((l) => completedSet.has(l.id)).length);

        const lessonsByModule = new Map<string, string[]>();
        allLessons.forEach((l: any) => {
          if (l.module_id) {
            const arr = lessonsByModule.get(l.module_id) || [];
            arr.push(l.id);
            lessonsByModule.set(l.module_id, arr);
          }
        });

        const completedMods = new Set<string>();
        mods.forEach((m) => {
          const modLessons = lessonsByModule.get(m.id) || [];
          if (modLessons.length > 0 && modLessons.every((lid) => completedSet.has(lid))) {
            completedMods.add(m.id);
          }
        });
        setCompletedModules(completedMods);
      } catch (error) {
        console.error("Error loading course overview:", error);
        if (!cancelled) {
          setModules([]);
          setCompletedModules(new Set());
          setTotalLessons(0);
          setCompletedTotal(0);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [courseId, user]);

  const updateScrollButtons = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollButtons();
    el.addEventListener("scroll", updateScrollButtons);
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [modules]);

  // Carrega os módulos em lotes de 8 conforme o usuário se aproxima do fim da lista.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [courseId]);

  useEffect(() => {
    const els = [sentinelRef.current, sentinelRefDesktop.current].filter(Boolean) as HTMLDivElement[];
    if (els.length === 0 || visibleCount >= modules.length) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisibleCount(modules.length);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + PAGE_SIZE, modules.length));
        }
      },
      { rootMargin: "200px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [modules.length, visibleCount]);


  const visibleModules = modules.slice(0, visibleCount);


  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -300 : 300, behavior: "smooth" });
  };

  const progressPercent = totalLessons > 0
    ? Math.round((completedTotal / totalLessons) * 100)
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <Sparkles className="h-8 w-8 text-primary animate-spin" />
          <p className="text-muted-foreground text-sm">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3 max-w-5xl mx-auto">
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-foreground truncate">{courseTitle}</h1>
            <p className="text-xs text-muted-foreground">
              {progressPercent}% concluído · {completedTotal}/{totalLessons} aulas
            </p>
          </div>
        </div>
        <Progress value={progressPercent} className="h-1 rounded-none" />
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 pb-28">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-foreground">Escolha um módulo</h2>
          <span className="text-xs text-muted-foreground">
            {modules.length} módulos
          </span>
        </div>

        {modules.length === 0 && (
          <p className="text-center text-muted-foreground py-12">Nenhum módulo neste curso ainda.</p>
        )}

        {/* Mobile: grid 2 cols */}
        <div className="md:hidden grid grid-cols-2 gap-3">
          {visibleModules.map((mod, i) => (
            <ModuleCard key={mod.id} mod={mod} eager={i < PAGE_SIZE} isCompleted={completedModules.has(mod.id)} onClick={() => onSelectModule(mod.id)} />
          ))}
        </div>
        <div ref={sentinelRef} className="md:hidden h-8" aria-hidden />

        {/* Desktop: single-row carousel */}
        <div className="hidden md:block relative group/carousel">
          {canScrollLeft && (
            <button onClick={() => scroll("left")} className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-card border border-border shadow-lg flex items-center justify-center hover:bg-accent transition-colors">
              <ChevronLeft className="h-5 w-5 text-foreground" />
            </button>
          )}
          {canScrollRight && (
            <button onClick={() => scroll("right")} className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-card border border-border shadow-lg flex items-center justify-center hover:bg-accent transition-colors">
              <ChevronRight className="h-5 w-5 text-foreground" />
            </button>
          )}
          <div ref={scrollRef} className="overflow-x-auto scrollbar-hide pb-2">
            <div className="flex gap-4" style={{ width: "max-content" }}>
              {visibleModules.map((mod, i) => (
                <div key={mod.id} className="w-[220px] shrink-0">
                  <ModuleCard mod={mod} eager={i < PAGE_SIZE} isCompleted={completedModules.has(mod.id)} onClick={() => onSelectModule(mod.id)} />
                </div>
              ))}
              <div ref={sentinelRefDesktop} className="w-4 shrink-0" aria-hidden />
            </div>
          </div>
        </div>

        </div>
      </main>
    </div>
  );
};

export default CourseOverview;
