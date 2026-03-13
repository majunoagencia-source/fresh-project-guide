import { useEffect, useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  LogOut, BookOpen, Sparkles, Lock, Play, Menu, Home, User,
  GraduationCap, Award, CreditCard, ChevronRight, Heart, Trophy, MessageCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import { toast } from "sonner";
import bannerImage from "@/assets/banner-hero.jpg";
import bgInicio from "@/assets/bg-inicio.webp";

interface Course {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  category: string | null;
}

interface CourseWithProgress extends Course {
  progress: number;
  totalLessons: number;
  completedLessons: number;
  lastLessonId?: string;
  isFavorite: boolean;
}

const Dashboard = () => {
  const { user, profile, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [enrolledCourses, setEnrolledCourses] = useState<CourseWithProgress[]>([]);
  const [lockedCourses, setLockedCourses] = useState<Course[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    const fetchCourses = async () => {
      const [enrollmentsRes, allCoursesRes, progressRes, favoritesRes, lessonsRes] = await Promise.all([
        supabase.from("enrollments").select("course_id"),
        supabase.from("courses").select("id, title, description, cover_image, category").eq("published", true).order("position"),
        supabase.from("lesson_progress").select("lesson_id, completed_at").eq("user_id", user.id).eq("completed", true),
        supabase.from("course_favorites").select("course_id").eq("user_id", user.id),
        supabase.from("lessons").select("id, course_id, position").order("position"),
      ]);

      const enrolledIds = new Set(enrollmentsRes.data?.map((e) => e.course_id) || []);
      const completedSet = new Set(progressRes.data?.map((p) => p.lesson_id) || []);
      const favSet = new Set(favoritesRes.data?.map((f) => f.course_id) || []);
      setFavorites(favSet);

      const all = allCoursesRes.data || [];
      const allLessons = lessonsRes.data || [];

      // Get latest completed lesson per course for "continue watching"
      const completedDates = new Map(
        (progressRes.data || []).map((p) => [p.lesson_id, p.completed_at])
      );

      const enrolled: CourseWithProgress[] = all
        .filter((c) => enrolledIds.has(c.id))
        .map((c) => {
          const courseLessons = allLessons.filter((l) => l.course_id === c.id);
          const completed = courseLessons.filter((l) => completedSet.has(l.id)).length;
          const total = courseLessons.length;
          const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

          // Find first uncompleted lesson
          const firstUncompleted = courseLessons.find((l) => !completedSet.has(l.id));

          return {
            ...c,
            progress,
            totalLessons: total,
            completedLessons: completed,
            lastLessonId: firstUncompleted?.id,
            isFavorite: favSet.has(c.id),
          };
        });

      setEnrolledCourses(enrolled);
      setLockedCourses(all.filter((c) => !enrolledIds.has(c.id)));
      setLoading(false);
    };
    fetchCourses();
  }, [user]);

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

  const continueWatching = enrolledCourses.filter(
    (c) => c.progress > 0 && c.progress < 100
  );
  const favoriteCourses = enrolledCourses.filter((c) => c.isFavorite);

  const menuItems = [
    { icon: Home, label: "Home", href: "/" },
    { icon: User, label: "Minha Conta", href: "#" },
    { icon: GraduationCap, label: "Meus Cursos", href: "#cursos" },
    { icon: Award, label: "Certificados", href: "/certificates" },
    { icon: Trophy, label: "Conquistas", href: "/achievements" },
    { icon: MessageCircle, label: "Comunidade", href: "/community" },
    { icon: CreditCard, label: "Assinatura", href: "#" },
  ];

  return (
    <div className="min-h-screen bg-background relative">
      {/* Background Image */}
      <div className="fixed inset-0 z-0">
        <img src={bgInicio} alt="" className="w-full h-full object-cover blur-sm" />
        <div className="absolute inset-0 bg-background/80" />
      </div>
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-6xl mx-auto">
          <div className="flex items-center gap-3">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 lg:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 bg-card border-border p-0">
                <SheetHeader className="p-6 pb-2">
                  <SheetTitle className="flex items-center gap-2 text-foreground">
                    <Sparkles className="h-5 w-5 text-primary" />
                    Criarte com Propósito
                  </SheetTitle>
                </SheetHeader>
                <div className="px-3 py-4">
                  <div className="mb-6 px-3">
                    <p className="text-sm text-foreground font-medium">{profile?.name || "Visitante"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Membro</p>
                  </div>
                  <nav className="space-y-1">
                    {menuItems.map((item) =>
                      item.href.startsWith("/") ? (
                        <Link
                          key={item.label}
                          to={item.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        >
                          <item.icon className="h-4 w-4" />
                          {item.label}
                        </Link>
                      ) : (
                        <a
                          key={item.label}
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        >
                          <item.icon className="h-4 w-4" />
                          {item.label}
                        </a>
                      )
                    )}
                    {isAdmin && (
                      <Link to="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-primary hover:bg-muted/50 transition-colors">
                        <Sparkles className="h-4 w-4" />
                        Painel Admin
                      </Link>
                    )}
                  </nav>
                  <div className="border-t border-border mt-6 pt-4 px-3">
                    <button onClick={() => { setMenuOpen(false); signOut(); }} className="flex items-center gap-3 text-sm text-muted-foreground hover:text-destructive transition-colors">
                      <LogOut className="h-4 w-4" />
                      Sair
                    </button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground text-sm">Criarte</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <nav className="hidden lg:flex items-center gap-1 mr-2">
              {menuItems.map((item) =>
                item.href.startsWith("/") ? (
                  <Link key={item.label} to={item.href} className="px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
                    {item.label}
                  </Link>
                ) : (
                  <a key={item.label} href={item.href} className="px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
                    {item.label}
                  </a>
                )
              )}
            </nav>
            {isAdmin && (
              <Link to="/admin" className="hidden lg:block">
                <Button variant="ghost" size="sm" className="text-xs">Admin</Button>
              </Link>
            )}
            <Button variant="ghost" size="icon" onClick={signOut} className="h-9 w-9">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Banner */}
      <section className="relative overflow-hidden z-10">
        <div className="absolute inset-0">
          <img src={bannerImage} alt="Criarte com Propósito" className="w-full h-full object-cover" loading="eager" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        </div>
        <div className="relative px-4 py-12 sm:py-16 max-w-6xl mx-auto">
          <p className="text-xs font-medium text-primary tracking-widest uppercase mb-2">Comunidade Criarte com Propósito</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-3">Área de Membros</h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md">"Criar é dar forma ao propósito que vive dentro de você."</p>
          <p className="text-sm text-muted-foreground mt-4">
            Olá, <span className="text-foreground font-medium">{profile?.name || "Visitante"}</span> 👋
          </p>
        </div>
      </section>

      <main className="px-4 py-8 pb-24 lg:pb-8 max-w-6xl mx-auto space-y-10 relative z-10">
        {/* Continuar Assistindo */}
        {continueWatching.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">Continuar Assistindo</h2>
            </div>
            <CourseCarousel
              courses={continueWatching}
              locked={false}
              showProgress
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
            />
          </section>
        )}

        {/* Meus Cursos */}
        <section id="cursos">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-foreground">Meus Cursos</h2>
          </div>
          {loading ? (
            <div className="flex gap-4 overflow-hidden">
              {[1, 2, 3].map((i) => (
                <div key={i} className="min-w-[260px] sm:min-w-[280px] h-52 rounded-xl bg-card animate-pulse flex-shrink-0" />
              ))}
            </div>
          ) : enrolledCourses.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border">
              <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">Nenhum curso disponível ainda.</p>
              <p className="text-xs text-muted-foreground mt-1">O administrador irá liberar seus cursos em breve.</p>
            </div>
          ) : (
            <CourseCarousel
              courses={enrolledCourses}
              locked={false}
              showProgress
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
            />
          )}
        </section>

        {/* Favoritos */}
        {favoriteCourses.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Heart className="h-5 w-5 text-primary fill-primary" />
                Favoritos
              </h2>
            </div>
            <CourseCarousel
              courses={favoriteCourses}
              locked={false}
              showProgress
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
            />
          </section>
        )}

        {/* Outros Cursos */}
        {lockedCourses.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">Outros Cursos</h2>
            </div>
            <CourseCarousel courses={lockedCourses} locked favorites={favorites} onToggleFavorite={toggleFavorite} />
          </section>
        )}
      </main>
    </div>
  );
};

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
  const scrollRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  return (
    <div
      ref={scrollRef}
      className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide"
      style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
    >
      {courses.map((course) => {
        const cwp = "progress" in course ? (course as CourseWithProgress) : null;
        const isFav = favorites.has(course.id);

        return (
          <div
            key={course.id}
            className={`
              min-w-[260px] sm:min-w-[280px] flex-shrink-0 snap-start
              rounded-xl overflow-hidden bg-card border border-border
              transition-all duration-300 ease-out
              hover:scale-[1.03] hover:shadow-lg hover:shadow-primary/10
              hover:border-primary/30 group cursor-pointer
            `}
          >
            <div className="relative h-40 overflow-hidden">
              {course.cover_image ? (
                <img
                  src={course.cover_image}
                  alt={course.title}
                  className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 ${locked ? "grayscale blur-[1px]" : ""}`}
                  loading="lazy"
                />
              ) : (
                <div className={`w-full h-full flex items-center justify-center ${locked ? "bg-muted" : "bg-gradient-to-br from-primary/20 to-primary/5"}`}>
                  <BookOpen className={`h-10 w-10 ${locked ? "text-muted-foreground/50" : "text-primary/50"}`} />
                </div>
              )}

              {locked && (
                <div className="absolute inset-0 bg-background/60 flex flex-col items-center justify-center gap-2">
                  <div className="h-10 w-10 rounded-full bg-background/80 flex items-center justify-center">
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">Curso bloqueado</span>
                </div>
              )}

              {!locked && (
                <>
                  <div className="absolute inset-0 bg-background/0 group-hover:bg-background/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <div className="h-12 w-12 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
                      <Play className="h-5 w-5 text-primary-foreground ml-0.5" />
                    </div>
                  </div>
                  {/* Favorite button */}
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleFavorite(course.id); }}
                    className="absolute top-2 right-2 h-8 w-8 rounded-full bg-background/70 flex items-center justify-center transition-colors hover:bg-background/90 z-10"
                  >
                    <Heart className={`h-4 w-4 transition-colors ${isFav ? "fill-primary text-primary" : "text-foreground/70"}`} />
                  </button>
                </>
              )}

              {course.category && !locked && (
                <span className="absolute top-2 left-2 text-[10px] font-medium bg-primary/90 text-primary-foreground px-2.5 py-0.5 rounded-full">
                  {course.category}
                </span>
              )}
            </div>

            <div className="p-4">
              <h3 className="font-semibold text-foreground text-sm line-clamp-1">{course.title}</h3>
              {course.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{course.description}</p>
              )}

              {/* Progress bar */}
              {showProgress && cwp && cwp.totalLessons > 0 && (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>{cwp.completedLessons}/{cwp.totalLessons} aulas</span>
                    <span>{cwp.progress}%</span>
                  </div>
                  <Progress value={cwp.progress} className="h-1.5" />
                </div>
              )}

              <div className="mt-3">
                {locked ? (
                  <Button size="sm" variant="outline" className="w-full text-xs h-9 gap-1.5 border-primary/30 text-primary hover:bg-primary/10">
                    <Lock className="h-3 w-3" />
                    Comprar acesso
                  </Button>
                ) : cwp && cwp.progress > 0 && cwp.progress < 100 ? (
                  <Button size="sm" className="w-full text-xs h-9 gap-1.5" onClick={() => navigate(`/course/${course.id}`)}>
                    <Play className="h-3 w-3" />
                    Continuar aula
                  </Button>
                ) : cwp && cwp.progress === 100 ? (
                  <Button size="sm" variant="secondary" className="w-full text-xs h-9 gap-1.5" onClick={() => navigate(`/course/${course.id}`)}>
                    <Award className="h-3 w-3" />
                    Concluído
                  </Button>
                ) : (
                  <Button size="sm" className="w-full text-xs h-9 gap-1.5" onClick={() => navigate(`/course/${course.id}`)}>
                    <Play className="h-3 w-3" />
                    Assistir
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Dashboard;
