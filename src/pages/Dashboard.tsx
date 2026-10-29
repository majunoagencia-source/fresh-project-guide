import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen, Sparkles, Lock, Play, Heart, Award, ChevronLeft, ChevronRight, Menu,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import bannerImage from "@/assets/banner-hero.webp";
import bannerMobile from "@/assets/banner-mobile.webp";
import useEmblaCarousel from "embla-carousel-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { buildCoursePath } from "@/lib/course-routes";
import SubscriptionBanner from "@/components/SubscriptionBanner";
import LazyImage from "@/components/LazyImage";
import { useCoursePurchases } from "@/hooks/useCoursePurchases";
import { canAccessProtectedContent, hasValidCoursePurchase } from "@/lib/access";

interface Course {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  category: string | null;
  slug: string;
}

interface CourseWithProgress extends Course {
  progress: number;
  totalLessons: number;
  completedLessons: number;
  lastLessonId?: string;
  isFavorite: boolean;
}

const Dashboard = () => {
  const { user, profile, isAdmin, checkSubscription } = useAuth();
  const { purchases, loading: purchasesLoading } = useCoursePurchases();
  const hasActiveSubscription = canAccessProtectedContent(profile, false);
  const [searchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const [enrolledCourses, setEnrolledCourses] = useState<CourseWithProgress[]>([]);
  const [lockedCourses, setLockedCourses] = useState<Course[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  // Handle checkout return with polling
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;

    toast.success("Pagamento iniciado! Verificando seu acesso...");
    let attempts = 0;
    const maxAttempts = 24;
    let interval: ReturnType<typeof setInterval> | undefined;

    const poll = async () => {
      attempts++;
      try {
        // Para de consultar assim que o acesso for confirmado.
        if (await checkSubscription()) {
          clearInterval(interval);
          return;
        }
      } catch (e) {
        console.error("Polling error:", e);
      }
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        toast.info("Seu pagamento está sendo processado. O acesso será liberado automaticamente.");
      }
    };

    interval = setInterval(poll, 5000);
    void poll();

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchCourses = async () => {
      setLoading(true);

      try {
        const [allCoursesRes, progressRes, favoritesRes, lessonsRes] = await Promise.all([
          supabase.from("courses").select("id, title, description, cover_image, category, slug").eq("published", true).order("position"),
          supabase.from("lesson_progress").select("lesson_id, completed_at").eq("user_id", user.id).eq("completed", true),
          supabase.from("course_favorites").select("course_id").eq("user_id", user.id),
          supabase.from("lessons").select("id, course_id, position").order("position"),
        ]);

        if (cancelled) return;

        const completedSet = new Set(progressRes.data?.map((p: any) => p.lesson_id) || []);
        const favSet = new Set(favoritesRes.data?.map((f: any) => f.course_id) || []);
        setFavorites(favSet);

        const all: Course[] = allCoursesRes.data || [];
        const allLessons: any[] = lessonsRes.data || [];

        const buildCourseWithProgress = (c: Course): CourseWithProgress => {
          const courseLessons = allLessons.filter((l: any) => l.course_id === c.id);
          const completed = courseLessons.filter((l: any) => completedSet.has(l.id)).length;
          const total = courseLessons.length;
          const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
          const firstUncompleted = courseLessons.find((l: any) => !completedSet.has(l.id));

          return {
            ...c,
            progress,
            totalLessons: total,
            completedLessons: completed,
            lastLessonId: firstUncompleted?.id,
            isFavorite: favSet.has(c.id),
          };
        };

        if (isAdmin) {
          setEnrolledCourses(all.map(buildCourseWithProgress));
          setLockedCourses([]);
        } else {
          // Hybrid access: active subscription OR valid individual purchase for specific course_id
          const accessible = all.filter((c) =>
            hasActiveSubscription ||
            hasValidCoursePurchase(c.id, purchases)
          );
          const locked = all.filter((c) =>
            !hasActiveSubscription &&
            !hasValidCoursePurchase(c.id, purchases)
          );
          setEnrolledCourses(accessible.map(buildCourseWithProgress));
          setLockedCourses(locked);
        }
      } catch (error) {
        console.error("Error fetching dashboard courses:", error);
        if (!cancelled) {
          setEnrolledCourses([]);
          setLockedCourses([]);
          setFavorites(new Set());
          toast.error("Não foi possível carregar seus cursos agora.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchCourses();

    return () => {
      cancelled = true;
    };
  }, [user, isAdmin, purchases, hasActiveSubscription]);

  const toggleFavorite = async (courseId: string) => {
    if (!user) return;
    const isFav = favorites.has(courseId);

    if (isFav) {
      await supabase.from("course_favorites").delete().eq("user_id", user.id).eq("course_id", courseId);
      setFavorites((prev) => { const n = new Set(prev); n.delete(courseId); return n; });
    } else {
      await supabase.from("course_favorites").insert({ user_id: user.id, course_id: courseId });
      setFavorites((prev) => new Set(prev).add(courseId));
      toast.success("Adicionado aos favoritos! ❤️");
    }

    setEnrolledCourses((prev) =>
      prev.map((c) => c.id === courseId ? { ...c, isFavorite: !isFav } : c)
    );
  };

  const continueWatching = enrolledCourses.filter((c) => c.progress > 0 && c.progress < 100);
  const favoriteCourses = enrolledCourses.filter((c) => c.isFavorite);

  return (
    <SidebarProvider defaultOpen={!isMobile}>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
            <div className="flex items-center gap-3 px-4 py-3">
              <SidebarTrigger className="h-9 w-9" />
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <span className="font-semibold text-foreground text-sm">Criarte</span>
              </div>
              {isAdmin && (
                <Link to="/admin" className="ml-auto">
                  <Button variant="ghost" size="sm" className="text-xs text-primary">Admin</Button>
                </Link>
              )}
            </div>
          </header>

          {/* Banner with gradient overlay */}
          <section className="relative w-full overflow-hidden">
            {/* Gradient background behind */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#F8BBD0] via-[#E91E63] to-[#ff9a9e] opacity-30" />
            <picture>
              <source media="(min-width: 768px)" srcSet={bannerImage} />
              <img
                src={bannerMobile}
                alt="Comunidade Artesãs do Reino - Criarte com Propósito"
                className="w-full h-auto block relative z-10"
                loading="eager"
              />
            </picture>
            {/* Bottom gradient fade into background */}
            <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background via-background/80 to-transparent z-20" />
            {/* Side fades */}
            <div className="absolute inset-0 bg-gradient-to-r from-background/40 via-transparent to-background/40 z-20" />
            {/* Subtle shadow below */}
            <div className="absolute -bottom-2 left-0 right-0 h-4 bg-gradient-to-b from-background/50 to-transparent z-20" />
          </section>

          <SubscriptionBanner />
          
          {isAdmin && (
            <section className="px-4 py-4">
              <Link
                to="/pesquisa"
                className="group block rounded-3xl p-5 relative overflow-hidden transition-all hover:scale-[1.01] active:scale-[0.99] border border-primary/30 shadow-xl shadow-primary/10"
                style={{ background: "linear-gradient(135deg, hsl(var(--card)), hsl(var(--muted)))" }}
              >
                <div className="relative z-10 flex items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-primary/15 text-primary border border-primary/30 uppercase tracking-wider">
                      <Sparkles className="h-3 w-3" />
                      Admin · Pesquisa
                    </div>
                    <h3 className="text-base font-bold text-foreground leading-tight">
                      Pré-visualizar formulário de leads
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-[260px] leading-relaxed">
                      Acesse a pesquisa pública para testar o fluxo. Apenas administradores enxergam este atalho.
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0 border border-primary/30 group-hover:bg-primary/20 transition-colors">
                    <Heart className="h-6 w-6 text-primary fill-primary/30" />
                  </div>
                </div>
                <div className="absolute top-0 right-0 -mr-8 -mt-8 h-32 w-32 bg-primary/20 rounded-full blur-3xl opacity-50" />
              </Link>
            </section>
          )}

          <main className="px-4 py-6 pb-24 lg:pb-8 space-y-8">
            {/* Greeting */}
            <p className="text-sm text-muted-foreground">
              Olá, <span className="text-foreground font-medium">{profile?.name || "Visitante"}</span> 👋
            </p>

            {/* Continuar Assistindo */}
            {continueWatching.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4">Continuar Assistindo</h2>
                <CourseCarousel courses={continueWatching} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}

            {/* Meus Cursos */}
            <section id="cursos">
              <h2 className="text-lg font-bold text-foreground mb-4">Meus Cursos</h2>
              {loading ? (
                <div className="flex gap-4 overflow-hidden">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="shrink-0 w-[326px] h-[693px] rounded-2xl bg-card animate-pulse" />
                  ))}
                </div>
              ) : enrolledCourses.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border">
                  <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">Nenhum curso disponível ainda.</p>
                  <p className="text-xs text-muted-foreground mt-1">O administrador irá liberar seus cursos em breve.</p>
                </div>
              ) : (
                <CourseCarousel courses={enrolledCourses} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              )}
            </section>

            {/* Favoritos */}
            {favoriteCourses.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 mb-4">
                  <Heart className="h-5 w-5 text-primary fill-primary" />
                  Favoritos
                </h2>
                <CourseCarousel courses={favoriteCourses} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}

            {/* Outros Cursos */}
            {lockedCourses.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4">Outros Cursos</h2>
                <CourseCarousel courses={lockedCourses} locked favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

/* ───────── Netflix-style Carousel ───────── */

const CourseCarousel = ({
  courses,
  locked,
  showProgress,
  favorites,
  onToggleFavorite,
}: {
  courses: (Course | CourseWithProgress)[];
  locked: boolean;
  showProgress?: boolean;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
}) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    dragFree: true,
  });
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
  }, [emblaApi, onSelect]);

  const navigate = useNavigate();

  return (
    <div className="relative group/carousel">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex gap-4">
          {courses.map((course) => {
            const cwp = "progress" in course ? (course as CourseWithProgress) : null;
            const isFav = favorites.has(course.id);

            return (
              <div
                key={course.id}
                className="shrink-0 first:ml-0"
                style={{ width: "min(326px, 75vw)" }}
              >
                <div
                  onClick={() => locked ? navigate("/planos") : navigate(buildCoursePath((course as any).slug || course.id))}
                  className={`
                    rounded-2xl overflow-hidden bg-card border border-border
                    transition-all duration-200 ease-out cursor-pointer
                    hover:scale-[1.03] hover:shadow-xl hover:shadow-primary/15
                    hover:border-primary/30
                  `}
                  style={{ height: "auto" }}
                >
                  {/* Image */}
                  <div className="relative w-full overflow-hidden">
                    {course.cover_image ? (
                      <LazyImage
                        src={course.cover_image}
                        alt={course.title}
                        className={`w-full h-auto object-contain transition-transform duration-300 ${locked ? "grayscale blur-[1px]" : ""}`}
                        placeholderClassName="aspect-[326/693]"
                      />
                    ) : (
                      <div className={`w-full aspect-[326/693] flex items-center justify-center ${locked ? "bg-muted" : "bg-gradient-to-br from-primary/20 to-primary/5"}`}>
                        <BookOpen className={`h-12 w-12 ${locked ? "text-muted-foreground/50" : "text-primary/50"}`} />
                      </div>
                    )}

                {locked && (
                      <div className="absolute inset-0 bg-background/60 flex flex-col items-center justify-center gap-2 cursor-pointer" onClick={() => navigate("/planos")}>
                        <div className="h-10 w-10 rounded-full bg-background/80 flex items-center justify-center">
                          <Lock className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <span className="text-xs text-muted-foreground font-medium">Curso bloqueado</span>
                      </div>
                    )}

                    {!locked && (
                      <>
                        <div className="absolute inset-0 bg-background/0 hover:bg-background/20 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                          <div className="h-14 w-14 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
                            <Play className="h-6 w-6 text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); onToggleFavorite(course.id); }}
                          className="absolute top-3 right-3 h-9 w-9 rounded-full bg-background/70 flex items-center justify-center transition-colors hover:bg-background/90 z-10"
                        >
                          <Heart className={`h-4 w-4 transition-colors ${isFav ? "fill-primary text-primary" : "text-foreground/70"}`} />
                        </button>
                      </>
                    )}

                    {course.category && !locked && (
                      <span className="absolute top-3 left-3 text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full">
                        {course.category}
                      </span>
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="font-semibold text-foreground text-sm line-clamp-2">{course.title}</h3>

                    {showProgress && cwp && cwp.totalLessons > 0 && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1.5">
                          <span>{cwp.completedLessons}/{cwp.totalLessons} aulas</span>
                          <span>{cwp.progress}%</span>
                        </div>
                        <Progress value={cwp.progress} className="h-1.5" />
                      </div>
                    )}

                    <div className="mt-3">
                      {locked ? (
                        <Button size="sm" variant="outline" className="w-full text-xs h-9 gap-1.5 border-primary/30 text-primary hover:bg-primary/10" onClick={(e) => { e.stopPropagation(); navigate("/planos"); }}>
                          <Lock className="h-3 w-3" />
                          Comprar acesso
                        </Button>
                      ) : cwp && cwp.progress > 0 && cwp.progress < 100 ? (
                        <Button size="sm" className="w-full text-xs h-9 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(buildCoursePath((course as any).slug || course.id)); }}>
                          <Play className="h-3 w-3" />
                          Continuar
                        </Button>
                      ) : cwp && cwp.progress === 100 ? (
                        <Button size="sm" variant="secondary" className="w-full text-xs h-9 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(buildCoursePath((course as any).slug || course.id)); }}>
                          <Award className="h-3 w-3" />
                          Concluído
                        </Button>
                      ) : (
                        <Button size="sm" className="w-full text-xs h-9 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(buildCoursePath((course as any).slug || course.id)); }}>
                          <Play className="h-3 w-3" />
                          Assistir
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop arrows */}
      {canScrollPrev && (
        <button
          onClick={() => emblaApi?.scrollPrev()}
          className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2 z-10 h-12 w-12 rounded-full bg-card/90 border border-border shadow-lg flex items-center justify-center text-foreground hover:bg-card transition-colors hidden lg:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {canScrollNext && (
        <button
          onClick={() => emblaApi?.scrollNext()}
          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-2 z-10 h-12 w-12 rounded-full bg-card/90 border border-border shadow-lg flex items-center justify-center text-foreground hover:bg-card transition-colors hidden lg:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
};

export default Dashboard;
