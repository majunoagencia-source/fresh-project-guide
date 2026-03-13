import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen, Sparkles, Lock, Play, Heart, Award,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import bannerImage from "@/assets/banner-hero.webp";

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
  const { user, profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [enrolledCourses, setEnrolledCourses] = useState<CourseWithProgress[]>([]);
  const [lockedCourses, setLockedCourses] = useState<Course[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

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

      const enrolledIds = new Set(enrollmentsRes.data?.map((e: any) => e.course_id) || []);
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
        setEnrolledCourses(all.filter((c) => enrolledIds.has(c.id)).map(buildCourseWithProgress));
        setLockedCourses(all.filter((c) => !enrolledIds.has(c.id)));
      }

      setLoading(false);
    };
    fetchCourses();
  }, [user, isAdmin]);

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
    <SidebarProvider>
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

          {/* Banner - full image with gradient */}
          <section className="relative w-full">
            <img
              src={bannerImage}
              alt="Comunidade Artesãs do Reino - Criarte com Propósito"
              className="w-full h-auto block"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-background/30 via-transparent to-background/30" />
          </section>

          <main className="px-4 py-6 pb-24 lg:pb-8 space-y-8">
            {/* Greeting */}
            <p className="text-sm text-muted-foreground">
              Olá, <span className="text-foreground font-medium">{profile?.name || "Visitante"}</span> 👋
            </p>

            {/* Continuar Assistindo */}
            {continueWatching.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4">Continuar Assistindo</h2>
                <CourseGrid courses={continueWatching} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}

            {/* Meus Cursos */}
            <section id="cursos">
              <h2 className="text-lg font-bold text-foreground mb-4">Meus Cursos</h2>
              {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="aspect-[3/4] rounded-xl bg-card animate-pulse" />
                  ))}
                </div>
              ) : enrolledCourses.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border">
                  <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">Nenhum curso disponível ainda.</p>
                  <p className="text-xs text-muted-foreground mt-1">O administrador irá liberar seus cursos em breve.</p>
                </div>
              ) : (
                <CourseGrid courses={enrolledCourses} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              )}
            </section>

            {/* Favoritos */}
            {favoriteCourses.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 mb-4">
                  <Heart className="h-5 w-5 text-primary fill-primary" />
                  Favoritos
                </h2>
                <CourseGrid courses={favoriteCourses} locked={false} showProgress favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}

            {/* Outros Cursos */}
            {lockedCourses.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4">Outros Cursos</h2>
                <CourseGrid courses={lockedCourses} locked favorites={favorites} onToggleFavorite={toggleFavorite} />
              </section>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

const CourseGrid = ({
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
  const navigate = useNavigate();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {courses.map((course) => {
        const cwp = "progress" in course ? (course as CourseWithProgress) : null;
        const isFav = favorites.has(course.id);

        return (
          <div
            key={course.id}
            onClick={() => !locked && navigate(`/course/${course.id}`)}
            className={`
              rounded-xl overflow-hidden bg-card border border-border
              transition-all duration-300 ease-out
              hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/10
              hover:border-primary/30 group cursor-pointer
            `}
          >
            {/* Image container - shows full image without cropping */}
            <div className="relative w-full overflow-hidden">
              {course.cover_image ? (
                <img
                  src={course.cover_image}
                  alt={course.title}
                  className={`w-full h-auto object-contain transition-transform duration-500 group-hover:scale-105 ${locked ? "grayscale blur-[1px]" : ""}`}
                  loading="lazy"
                />
              ) : (
                <div className={`w-full aspect-[3/4] flex items-center justify-center ${locked ? "bg-muted" : "bg-gradient-to-br from-primary/20 to-primary/5"}`}>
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

            <div className="p-3">
              <h3 className="font-semibold text-foreground text-sm line-clamp-2">{course.title}</h3>

              {showProgress && cwp && cwp.totalLessons > 0 && (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>{cwp.completedLessons}/{cwp.totalLessons} aulas</span>
                    <span>{cwp.progress}%</span>
                  </div>
                  <Progress value={cwp.progress} className="h-1.5" />
                </div>
              )}

              <div className="mt-2">
                {locked ? (
                  <Button size="sm" variant="outline" className="w-full text-xs h-8 gap-1.5 border-primary/30 text-primary hover:bg-primary/10">
                    <Lock className="h-3 w-3" />
                    Comprar acesso
                  </Button>
                ) : cwp && cwp.progress > 0 && cwp.progress < 100 ? (
                  <Button size="sm" className="w-full text-xs h-8 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(`/course/${course.id}`); }}>
                    <Play className="h-3 w-3" />
                    Continuar
                  </Button>
                ) : cwp && cwp.progress === 100 ? (
                  <Button size="sm" variant="secondary" className="w-full text-xs h-8 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(`/course/${course.id}`); }}>
                    <Award className="h-3 w-3" />
                    Concluído
                  </Button>
                ) : (
                  <Button size="sm" className="w-full text-xs h-8 gap-1.5" onClick={(e) => { e.stopPropagation(); navigate(`/course/${course.id}`); }}>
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
