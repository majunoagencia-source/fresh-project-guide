import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Play,
  Download,
  Star,
  Send,
  ArrowLeft,
  Clock,
  FileText,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import CourseOverview from "@/components/CourseOverview";
import { isUuidLike, buildCoursePath } from "@/lib/course-routes";
import { useCoursePurchases } from "@/hooks/useCoursePurchases";
import { canAccessCourse } from "@/lib/access";

const COURSE_ARQUIVOS_SLUG = "acesse-seus-arquivos";

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  video_url_2: string;
  video_url_3: string;
  video_provider: string;
  duration_minutes: number | null;
  position: number;
  module_id: string | null;
  course_id: string;
}

interface Module {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  sort_order: number;
}

interface Material {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
}

interface Comment {
  id: string;
  comment_text: string;
  created_at: string;
  user_id: string;
}

const CoursePage = () => {
  const { courseId: rawParam } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, isAdmin } = useAuth();
  const { purchases } = useCoursePurchases();

  // Resolved course id (UUID) after slug/id lookup
  const [resolvedId, setResolvedId] = useState<string | null>(null);
  const [resolvedSlug, setResolvedSlug] = useState<string | null>(null);
  const [courseMissing, setCourseMissing] = useState(false);

  // Two-level state for Arquivos course
  const [showOverview, setShowOverview] = useState(true);

  const [courseTitle, setCourseTitle] = useState("");
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(new Set());
  const [materials, setMaterials] = useState<Material[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openModules, setOpenModules] = useState<Set<string>>(new Set());
  const [submittingComment, setSubmittingComment] = useState(false);

  const isArquivosCourse = resolvedSlug === COURSE_ARQUIVOS_SLUG;

  const progressPercent = lessons.length > 0
    ? Math.round((completedLessons.size / lessons.length) * 100)
    : 0;

  const currentIndex = lessons.findIndex((l) => l.id === currentLesson?.id);
  const prevLesson = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;

  // Step 1: resolve slug/id → real course UUID + slug, redirect old ID URLs
  useEffect(() => {
    if (!rawParam || !user) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const resolve = async () => {
      setLoading(true);
      setCourseMissing(false);
      setResolvedId(null);
      setResolvedSlug(null);

      try {
        let course: { id: string; slug: string; title: string } | null = null;

        if (isUuidLike(rawParam)) {
          const { data, error } = await supabase
            .from("courses")
            .select("id, slug, title")
            .eq("id", rawParam)
            .maybeSingle();

          if (error) throw error;
          course = data as any;

          if (course?.slug) {
            const canonical = buildCoursePath(course.slug);
            if (location.pathname !== canonical) {
              navigate(canonical, { replace: true });
              return;
            }
          }
        } else {
          const { data, error } = await supabase
            .from("courses")
            .select("id, slug, title")
            .ilike("slug", rawParam)
            .maybeSingle();

          if (error) throw error;
          course = data as any;
        }

        if (cancelled) return;

        if (!course) {
          setCourseMissing(true);
          setLoading(false);
          return;
        }

        setResolvedId(course.id);
        setResolvedSlug(course.slug);
        setCourseTitle(course.title);
      } catch (error) {
        console.error("Error resolving course route:", error);
        if (!cancelled) {
          setCourseMissing(true);
          setLoading(false);
        }
      }
    };

    void resolve();

    return () => {
      cancelled = true;
    };
  }, [location.pathname, navigate, rawParam, user]);

  // Step 2: fetch course data once we have a resolved ID
  useEffect(() => {
    if (!resolvedId || !user) return;

    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const [modulesRes, lessonsRes, progressRes] = await Promise.all([
          supabase.from("course_modules").select("id, title, description, cover_image, sort_order").eq("course_id", resolvedId).order("sort_order"),
          supabase.from("lessons").select("id, title, description, video_url, video_url_2, video_url_3, video_provider, duration_minutes, position, module_id, course_id").eq("course_id", resolvedId).order("position"),
          supabase.from("lesson_progress").select("lesson_id").eq("user_id", user.id).eq("completed", true),
        ]);

        if (cancelled) return;

        setModules(modulesRes.data || []);
        const allLessons = lessonsRes.data || [];
        setLessons(allLessons);

        const completed = new Set((progressRes.data || []).map((p) => p.lesson_id));
        setCompletedLessons(completed);

        const mIds = new Set((modulesRes.data || []).map((m) => m.id));
        mIds.add("no-module");
        setOpenModules(mIds);

        if (resolvedSlug !== COURSE_ARQUIVOS_SLUG && allLessons.length > 0) {
          const firstUncompleted = allLessons.find((l) => !completed.has(l.id));
          setCurrentLesson(firstUncompleted || allLessons[0]);
        }
      } catch (error) {
        console.error("Error loading course data:", error);
        if (!cancelled) {
          setModules([]);
          setLessons([]);
          setCompletedLessons(new Set());
          setCurrentLesson(null);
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
  }, [resolvedId, resolvedSlug, user]);

  // Fetch lesson-specific data
  useEffect(() => {
    if (!currentLesson || !user) return;

    let cancelled = false;

    const loadLessonData = async () => {
      try {
        const [materialsRes, commentsRes, ratingRes] = await Promise.all([
          supabase.from("lesson_materials").select("id, file_name, file_url, file_size").eq("lesson_id", currentLesson.id),
          supabase.from("lesson_comments").select("id, comment_text, created_at, user_id").eq("lesson_id", currentLesson.id).order("created_at", { ascending: false }),
          supabase.from("lesson_ratings").select("rating").eq("lesson_id", currentLesson.id).eq("user_id", user.id).maybeSingle(),
        ]);

        if (cancelled) return;

        setMaterials(materialsRes.data || []);
        setComments(commentsRes.data || []);
        setUserRating(ratingRes.data?.rating || 0);
      } catch (error) {
        console.error("Error loading lesson data:", error);
        if (!cancelled) {
          setMaterials([]);
          setComments([]);
          setUserRating(0);
        }
      }
    };

    void loadLessonData();

    return () => {
      cancelled = true;
    };
  }, [currentLesson, user]);

  const getVideoEmbed = (url: string, provider: string) => {
    if (provider === "youtube") {
      const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/);
      const videoId = match?.[1] || url;
      return `https://www.youtube.com/embed/${videoId}?rel=0`;
    }
    if (provider === "vimeo") {
      const match = url.match(/vimeo\.com\/(\d+)/);
      const videoId = match?.[1] || url;
      return `https://player.vimeo.com/video/${videoId}`;
    }
    return url;
  };

  const markComplete = async () => {
    if (!currentLesson || !user) return;

    if (completedLessons.has(currentLesson.id)) {
      await supabase.from("lesson_progress").delete().eq("lesson_id", currentLesson.id).eq("user_id", user.id);
      setCompletedLessons((prev) => {
        const next = new Set(prev);
        next.delete(currentLesson.id);
        return next;
      });
      toast.success("Progresso removido");
      return;
    }

    const { error } = await supabase.from("lesson_progress").upsert({
      lesson_id: currentLesson.id,
      user_id: user.id,
      completed: true,
      completed_at: new Date().toISOString(),
    }, { onConflict: "lesson_id,user_id" });

    if (!error) {
      const newCompleted = new Set(completedLessons).add(currentLesson.id);
      setCompletedLessons(newCompleted);
      toast.success("Aula concluída com sucesso! 🎉");

      if (lessons.length > 0 && lessons.every((l) => newCompleted.has(l.id))) {
        setTimeout(() => {
          toast.success("🏆 Parabéns! Você concluiu este curso! Seu certificado está disponível.", {
            duration: 6000,
            action: { label: "Ver Certificados", onClick: () => navigate("/certificates") },
          });
        }, 1000);
      }
    }
  };

  const submitComment = async () => {
    if (!newComment.trim() || !currentLesson || !user) return;
    setSubmittingComment(true);

    const { data, error } = await supabase.from("lesson_comments").insert({
      lesson_id: currentLesson.id,
      user_id: user.id,
      comment_text: newComment.trim(),
    }).select("id, comment_text, created_at, user_id").single();

    if (!error && data) {
      setComments((prev) => [data, ...prev]);
      setNewComment("");
      toast.success("Comentário enviado!");
    }
    setSubmittingComment(false);
  };

  const submitRating = async (rating: number) => {
    if (!currentLesson || !user) return;
    setUserRating(rating);

    await supabase.from("lesson_ratings").upsert({
      lesson_id: currentLesson.id,
      user_id: user.id,
      rating,
    }, { onConflict: "lesson_id,user_id" });

    toast.success("Avaliação salva!");
  };

  const toggleModule = (moduleId: string) => {
    setOpenModules((prev) => {
      const next = new Set(prev);
      next.has(moduleId) ? next.delete(moduleId) : next.add(moduleId);
      return next;
    });
  };

  const getLessonsByModule = (moduleId: string | null) =>
    lessons.filter((l) => l.module_id === moduleId);

  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [selectedModuleInfo, setSelectedModuleInfo] = useState<Module | null>(null);

  const handleSelectModule = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    const mod = modules.find(m => m.id === moduleId) || null;
    setSelectedModuleInfo(mod);
    // Find lessons in this module and select the first one
    const moduleLessons = lessons.filter((l) => l.module_id === moduleId);
    if (moduleLessons.length > 0) {
      const firstUncompleted = moduleLessons.find((l) => !completedLessons.has(l.id));
      setCurrentLesson(firstUncompleted || moduleLessons[0]);
    } else {
      setCurrentLesson(null);
    }
    setShowOverview(false);
    window.scrollTo(0, 0);
  };

  const handleBackFromLesson = () => {
    if (isArquivosCourse) {
      setShowOverview(true);
      setCurrentLesson(null);
      window.scrollTo(0, 0);
    } else {
      navigate("/");
    }
  };

  const handleNavigateLesson = (lesson: Lesson) => {
    setCurrentLesson(lesson);
    window.scrollTo(0, 0);
  };

  // --- LOADING ---
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <Sparkles className="h-8 w-8 text-primary animate-spin" />
          <p className="text-muted-foreground text-sm">Carregando curso...</p>
        </div>
      </div>
    );
  }

  if (courseMissing) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Curso não encontrado</h1>
          <p className="text-sm text-muted-foreground">O link pode estar desatualizado ou este curso não está disponível.</p>
        </div>
        <Button onClick={() => navigate("/")} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar ao dashboard
        </Button>
      </div>
    );
  }

  // --- ACCESS CHECK: per-course validation ---
  if (resolvedId && !canAccessCourse(resolvedId, profile, isAdmin, purchases)) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Acesso bloqueado</h1>
          <p className="text-sm text-muted-foreground">Você não possui acesso a este curso. Adquira um plano ou compre o curso individualmente.</p>
        </div>
        <div className="flex gap-3">
          <Button onClick={() => navigate("/")} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
          <Button onClick={() => navigate("/planos")}>
            Ver planos
          </Button>
        </div>
      </div>
    );
  }

  // --- LEVEL 1: OVERVIEW (Arquivos course only) ---
  if (isArquivosCourse && showOverview && resolvedId) {
    return (
      <CourseOverview
        courseId={resolvedId}
        courseTitle={courseTitle}
        onSelectModule={handleSelectModule}
      />
    );
  }

  // --- NO LESSON FOUND (show module info for Arquivos, or generic for others) ---
  if (!currentLesson) {
    if (isArquivosCourse && selectedModuleInfo) {
      return (
        <div className="min-h-screen bg-background">
          <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
            <div className="flex items-center gap-3 px-4 py-3 max-w-3xl mx-auto">
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={handleBackFromLesson}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-foreground truncate">{selectedModuleInfo.title}</h1>
                <p className="text-xs text-muted-foreground">{courseTitle}</p>
              </div>
            </div>
          </header>
          <main className="max-w-3xl mx-auto px-4 py-6 pb-28 space-y-5">
            {selectedModuleInfo.cover_image && (
              <img src={selectedModuleInfo.cover_image} alt={selectedModuleInfo.title} className="w-full rounded-xl object-contain" />
            )}
            <h2 className="text-xl font-bold text-foreground">{selectedModuleInfo.title}</h2>
            {selectedModuleInfo.description && (
              <p className="text-sm text-muted-foreground leading-relaxed">{selectedModuleInfo.description}</p>
            )}
            <div className="bg-card border border-border rounded-xl p-6 text-center space-y-2">
              <FileText className="h-10 w-10 text-primary/50 mx-auto" />
              <p className="text-sm text-muted-foreground">As aulas deste módulo estão sendo preparadas.</p>
              <p className="text-xs text-muted-foreground">Em breve o conteúdo estará disponível aqui.</p>
            </div>
          </main>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Nenhuma aula encontrada neste curso.</p>
        <Button onClick={() => navigate("/")} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
      </div>
    );
  }

  // --- LEVEL 2: LESSON DETAIL ---
  const isCompleted = completedLessons.has(currentLesson.id);
  const noModuleLessons = getLessonsByModule(null);

  // For Arquivos course, render a clean single-page detail without sidebar
  const moduleLessons = selectedModuleId ? lessons.filter(l => l.module_id === selectedModuleId) : lessons;
  const moduleCompletedCount = moduleLessons.filter(l => completedLessons.has(l.id)).length;
  const moduleProgressPercent = moduleLessons.length > 0 ? Math.round((moduleCompletedCount / moduleLessons.length) * 100) : 0;

  if (isArquivosCourse) {
    return (
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
          <div className="flex items-center gap-3 px-4 py-3 max-w-3xl mx-auto">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={handleBackFromLesson}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-foreground truncate">{selectedModuleInfo?.title || currentLesson.title}</h1>
              <p className="text-xs text-muted-foreground">
                {moduleProgressPercent}% concluído
              </p>
            </div>
          </div>
          <Progress value={moduleProgressPercent} className="h-1 rounded-none" />
        </header>

        <main className="max-w-3xl mx-auto px-4 py-6 pb-28 space-y-5">
          {/* Title */}
          <div>
            <h2 className="text-xl font-bold text-foreground">{currentLesson.title}</h2>
            {currentLesson.duration_minutes && (
              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {currentLesson.duration_minutes} min
              </div>
            )}
          </div>

          {/* Description */}
          {currentLesson.description && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {currentLesson.description}
            </p>
          )}

          {/* Video 1 */}
          {currentLesson.video_url && (
            <div className="rounded-xl overflow-hidden border border-border">
              <div className="aspect-video bg-black">
                <iframe
                  src={getVideoEmbed(currentLesson.video_url, currentLesson.video_provider)}
                  className="w-full h-full"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  title={currentLesson.title}
                />
              </div>
            </div>
          )}

          {/* Video 2 */}
          {currentLesson.video_url_2 && (
            <div className="rounded-xl overflow-hidden border border-border">
              <div className="aspect-video bg-black">
                <iframe
                  src={getVideoEmbed(currentLesson.video_url_2, currentLesson.video_provider)}
                  className="w-full h-full"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  title={`${currentLesson.title} - Vídeo 2`}
                />
              </div>
            </div>
          )}

          {/* Video 3 */}
          {currentLesson.video_url_3 && (
            <div className="rounded-xl overflow-hidden border border-border">
              <div className="aspect-video bg-black">
                <iframe
                  src={getVideoEmbed(currentLesson.video_url_3, currentLesson.video_provider)}
                  className="w-full h-full"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  title={`${currentLesson.title} - Vídeo 3`}
                />
              </div>
            </div>
          )}

          {/* No video placeholder */}
          {!currentLesson.video_url && !currentLesson.video_url_2 && !currentLesson.video_url_3 && (
            <div className="rounded-xl border border-border bg-card/50 p-8 flex flex-col items-center justify-center gap-3">
              <FileText className="h-12 w-12 text-primary/50" />
              <p className="text-sm text-muted-foreground">Esta aula possui apenas materiais para download</p>
            </div>
          )}

          {/* Materials */}
          {materials.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Materiais para Download
              </h3>
              <div className="space-y-2">
                {materials.map((mat) => (
                  <a
                    key={mat.id}
                    href={mat.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors group"
                  >
                    <Download className="h-4 w-4 text-primary shrink-0" />
                    <span className="text-sm text-foreground truncate">{mat.file_name}</span>
                    {mat.file_size && (
                      <span className="text-xs text-muted-foreground ml-auto shrink-0">
                        {(mat.file_size / 1024 / 1024).toFixed(1)} MB
                      </span>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Complete Button */}
          <Button
            onClick={markComplete}
            variant={isCompleted ? "secondary" : "default"}
            className="w-full h-12 gap-2 text-sm font-semibold"
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="h-5 w-5" />
                Concluído — clique para desmarcar
              </>
            ) : (
              <>
                <Circle className="h-5 w-5" />
                Marcar como concluída
              </>
            )}
          </Button>

          {/* Navigation prev/next */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!prevLesson}
              onClick={() => prevLesson && handleNavigateLesson(prevLesson)}
              className="flex-1 h-11 gap-2"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <Button
              variant="outline"
              disabled={!nextLesson}
              onClick={() => nextLesson && handleNavigateLesson(nextLesson)}
              className="flex-1 h-11 gap-2"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Next lesson suggestion */}
          {isCompleted && nextLesson && (
            <div className="bg-card border border-primary/20 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-primary font-medium">Próximo módulo</p>
                <p className="text-sm text-foreground font-semibold mt-0.5">{nextLesson.title}</p>
              </div>
              <Button size="sm" onClick={() => handleNavigateLesson(nextLesson)} className="shrink-0 gap-1.5">
                <Play className="h-3.5 w-3.5" />
                Abrir
              </Button>
            </div>
          )}

          {/* Rating */}
          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Avalie este módulo</h3>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => submitRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-7 w-7 transition-colors ${
                      star <= (hoverRating || userRating)
                        ? "fill-primary text-primary"
                        : "text-muted-foreground/30"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Comentários</h3>
            <div className="flex gap-2">
              <Textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Escreva seu comentário..."
                className="min-h-[60px] text-sm bg-muted/30 border-border"
              />
              <Button
                size="icon"
                onClick={submitComment}
                disabled={!newComment.trim() || submittingComment}
                className="shrink-0 h-[60px] w-11"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>

            {comments.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                Nenhum comentário ainda. Seja o primeiro!
              </p>
            ) : (
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {comments.map((comment) => (
                  <div key={comment.id} className="p-3 rounded-lg bg-muted/20 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">Aluno</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(comment.created_at).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{comment.comment_text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // --- DEFAULT COURSE LAYOUT (non-Arquivos) with sidebar ---
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3 max-w-7xl mx-auto">
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-foreground truncate">{courseTitle}</h1>
            <p className="text-xs text-muted-foreground">
              {progressPercent}% concluído · {completedLessons.size}/{lessons.length} aulas
            </p>
          </div>
        </div>
        <Progress value={progressPercent} className="h-1 rounded-none" />
      </header>

      <div className="max-w-7xl mx-auto lg:flex">
        {/* Main content */}
        <div className="flex-1 lg:max-w-[calc(100%-340px)]">
          {currentLesson.video_url ? (
            <div className="aspect-video bg-black">
              <iframe
                src={getVideoEmbed(currentLesson.video_url, currentLesson.video_provider)}
                className="w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                title={currentLesson.title}
              />
            </div>
          ) : (
            <div className="aspect-video bg-gradient-to-br from-primary/20 to-primary/5 flex flex-col items-center justify-center gap-3">
              <FileText className="h-12 w-12 text-primary/50" />
              <p className="text-sm text-muted-foreground">Esta aula possui apenas materiais para download</p>
            </div>
          )}

          {/* Video 2 for default layout */}
          {currentLesson.video_url_2 && (
            <div className="aspect-video bg-black">
              <iframe
                src={getVideoEmbed(currentLesson.video_url_2, currentLesson.video_provider)}
                className="w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                title={`${currentLesson.title} - Vídeo 2`}
              />
            </div>
          )}

          {/* Video 3 for default layout */}
          {currentLesson.video_url_3 && (
            <div className="aspect-video bg-black">
              <iframe
                src={getVideoEmbed(currentLesson.video_url_3, currentLesson.video_provider)}
                className="w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                title={`${currentLesson.title} - Vídeo 3`}
              />
            </div>
          )}

          <div className="px-4 py-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-foreground">{currentLesson.title}</h2>
              {currentLesson.duration_minutes && (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {currentLesson.duration_minutes} min
                </div>
              )}
              {currentLesson.description && (
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  {currentLesson.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={markComplete}
                variant={isCompleted ? "secondary" : "default"}
                className="flex-1 min-w-[200px] h-11 gap-2"
              >
                {isCompleted ? (
                  <><CheckCircle2 className="h-4 w-4" />Aula concluída</>
                ) : (
                  <><Circle className="h-4 w-4" />Marcar como concluída</>
                )}
              </Button>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" disabled={!prevLesson} onClick={() => prevLesson && setCurrentLesson(prevLesson)} className="flex-1 h-11 gap-2">
                <ChevronLeft className="h-4 w-4" />Anterior
              </Button>
              <Button variant="outline" disabled={!nextLesson} onClick={() => nextLesson && setCurrentLesson(nextLesson)} className="flex-1 h-11 gap-2">
                Próxima<ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {isCompleted && nextLesson && (
              <div className="bg-card border border-primary/20 rounded-xl p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-primary font-medium">Próxima aula recomendada</p>
                  <p className="text-sm text-foreground font-semibold mt-0.5">{nextLesson.title}</p>
                </div>
                <Button size="sm" onClick={() => setCurrentLesson(nextLesson)} className="shrink-0 gap-1.5">
                  <Play className="h-3.5 w-3.5" />Assistir
                </Button>
              </div>
            )}

            {materials.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />Materiais da Aula
                </h3>
                <div className="space-y-2">
                  {materials.map((mat) => (
                    <a key={mat.id} href={mat.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors">
                      <Download className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm text-foreground truncate">{mat.file_name}</span>
                      {mat.file_size && <span className="text-xs text-muted-foreground ml-auto shrink-0">{(mat.file_size / 1024 / 1024).toFixed(1)} MB</span>}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-card border border-border rounded-xl p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Avalie esta aula</h3>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} onClick={() => submitRating(star)} onMouseEnter={() => setHoverRating(star)} onMouseLeave={() => setHoverRating(0)} className="p-1 transition-transform hover:scale-110">
                    <Star className={`h-7 w-7 transition-colors ${star <= (hoverRating || userRating) ? "fill-primary text-primary" : "text-muted-foreground/30"}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Comentários</h3>
              <div className="flex gap-2">
                <Textarea value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Escreva seu comentário..." className="min-h-[60px] text-sm bg-muted/30 border-border" />
                <Button size="icon" onClick={submitComment} disabled={!newComment.trim() || submittingComment} className="shrink-0 h-[60px] w-11">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              {comments.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Nenhum comentário ainda. Seja o primeiro!</p>
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {comments.map((comment) => (
                    <div key={comment.id} className="p-3 rounded-lg bg-muted/20 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-foreground">Aluno</span>
                        <span className="text-[10px] text-muted-foreground">{new Date(comment.created_at).toLocaleDateString("pt-BR")}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{comment.comment_text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="lg:w-[340px] lg:border-l border-border lg:sticky lg:top-[53px] lg:h-[calc(100vh-53px)] lg:overflow-y-auto">
          <div className="p-4 border-t border-border lg:border-t-0">
            <h3 className="text-sm font-bold text-foreground mb-3">Conteúdo do Curso</h3>
            <div className="space-y-1">
              {modules.map((mod) => {
                const modLessons = getLessonsByModule(mod.id);
                if (modLessons.length === 0) return null;
                const completedInModule = modLessons.filter((l) => completedLessons.has(l.id)).length;

                return (
                  <Collapsible key={mod.id} open={openModules.has(mod.id)} onOpenChange={() => toggleModule(mod.id)}>
                    <CollapsibleTrigger className="w-full flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors text-left">
                      <div>
                        <p className="text-xs font-semibold text-foreground">{mod.title}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{completedInModule}/{modLessons.length} aulas</p>
                      </div>
                      <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${openModules.has(mod.id) ? "rotate-180" : ""}`} />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="ml-2 border-l border-border pl-2 mt-1 space-y-0.5">
                        {modLessons.map((lesson) => (
                          <LessonItem key={lesson.id} lesson={lesson} isCurrent={currentLesson?.id === lesson.id} isCompleted={completedLessons.has(lesson.id)} onClick={() => setCurrentLesson(lesson)} />
                        ))}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}

              {noModuleLessons.length > 0 && modules.length > 0 && (
                <Collapsible open={openModules.has("no-module")} onOpenChange={() => toggleModule("no-module")}>
                  <CollapsibleTrigger className="w-full flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors text-left">
                    <p className="text-xs font-semibold text-foreground">Aulas Avulsas</p>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${openModules.has("no-module") ? "rotate-180" : ""}`} />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="ml-2 border-l border-border pl-2 mt-1 space-y-0.5">
                      {noModuleLessons.map((lesson) => (
                        <LessonItem key={lesson.id} lesson={lesson} isCurrent={currentLesson?.id === lesson.id} isCompleted={completedLessons.has(lesson.id)} onClick={() => setCurrentLesson(lesson)} />
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {modules.length === 0 && noModuleLessons.map((lesson) => (
                <LessonItem key={lesson.id} lesson={lesson} isCurrent={currentLesson?.id === lesson.id} isCompleted={completedLessons.has(lesson.id)} onClick={() => setCurrentLesson(lesson)} />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

const LessonItem = ({ lesson, isCurrent, isCompleted, onClick }: { lesson: Lesson; isCurrent: boolean; isCompleted: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg text-left transition-colors ${isCurrent ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/40"}`}
  >
    {isCompleted ? <CheckCircle2 className="h-4 w-4 text-primary shrink-0" /> : isCurrent ? <Play className="h-4 w-4 text-primary shrink-0" /> : <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />}
    <div className="min-w-0">
      <p className={`text-xs truncate ${isCurrent ? "text-primary font-semibold" : "text-foreground"}`}>{lesson.title}</p>
      {lesson.duration_minutes && <p className="text-[10px] text-muted-foreground">{lesson.duration_minutes} min</p>}
    </div>
  </button>
);

export default CoursePage;
