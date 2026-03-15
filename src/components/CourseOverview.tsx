import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, CheckCircle2, Sparkles, BookOpen } from "lucide-react";

import acessoArquivos from "@/assets/acesso-arquivos.webp";
import kitAgenda from "@/assets/kit-agenda-crista.webp";
import miniBiblia from "@/assets/kit-mini-biblia.webp";
import florescer from "@/assets/colecao-florescer.webp";
import cerejeira from "@/assets/colecao-cerejeira.webp";
import manaDiario from "@/assets/caixinha-mana-diario.webp";
import floralAzul from "@/assets/caixinha-floral-azul.webp";
import rosasVermelhas from "@/assets/caixinha-rosas-vermelhas.webp";
import conselhosPapai from "@/assets/conselhos-papai.webp";

// Map lesson IDs to cover images
const LESSON_COVERS: Record<string, string> = {
  "b1000000-0000-0000-0000-000000000001": kitAgenda,
  "b1000000-0000-0000-0000-000000000002": miniBiblia,
  "b1000000-0000-0000-0000-000000000003": florescer,
  "b1000000-0000-0000-0000-000000000004": cerejeira,
  "b1000000-0000-0000-0000-000000000009": cerejeira,
  "b1000000-0000-0000-0000-000000000005": manaDiario,
  "b1000000-0000-0000-0000-000000000010": manaDiario,
  "b1000000-0000-0000-0000-000000000006": floralAzul,
  "b1000000-0000-0000-0000-000000000007": rosasVermelhas,
  "b1000000-0000-0000-0000-000000000008": conselhosPapai,
  "b1000000-0000-0000-0000-000000000011": conselhosPapai,
};

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  position: number;
}

interface CourseOverviewProps {
  courseId: string;
  courseTitle: string;
  onSelectLesson: (lessonId: string) => void;
}

const CourseOverview = ({ courseId, courseTitle, onSelectLesson }: CourseOverviewProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!courseId || !user) return;

    const load = async () => {
      const [lessonsRes, progressRes] = await Promise.all([
        supabase.from("lessons").select("id, title, description, position").eq("course_id", courseId).order("position"),
        supabase.from("lesson_progress").select("lesson_id").eq("user_id", user.id).eq("completed", true),
      ]);

      setLessons(lessonsRes.data || []);
      setCompletedLessons(new Set((progressRes.data || []).map((p) => p.lesson_id)));
      setLoading(false);
    };

    load();
  }, [courseId, user]);

  const progressPercent = lessons.length > 0
    ? Math.round((completedLessons.size / lessons.length) * 100)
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
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3 max-w-5xl mx-auto">
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-foreground truncate">{courseTitle}</h1>
            <p className="text-xs text-muted-foreground">
              {progressPercent}% concluído · {completedLessons.size}/{lessons.length} itens
            </p>
          </div>
        </div>
        <Progress value={progressPercent} className="h-1 rounded-none" />
      </header>

      {/* Banner */}
      <div className="w-full">
        <img
          src={acessoArquivos}
          alt={courseTitle}
          className="w-full h-auto object-cover"
        />
      </div>

      {/* Vitrine de submódulos */}
      <main className="max-w-5xl mx-auto px-4 py-6 pb-28">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-foreground">Escolha um módulo</h2>
          <span className="text-xs text-muted-foreground">
            {completedLessons.size}/{lessons.length} concluídos
          </span>
        </div>

        {/* Horizontal scroll on mobile, grid on larger screens */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
          {lessons.map((lesson) => {
            const cover = LESSON_COVERS[lesson.id];
            const isCompleted = completedLessons.has(lesson.id);

            return (
              <button
                key={lesson.id}
                onClick={() => onSelectLesson(lesson.id)}
                className="group relative rounded-2xl overflow-hidden bg-card border border-border transition-all duration-300 hover:scale-[1.03] hover:shadow-xl hover:shadow-primary/15 hover:border-primary/30 text-left focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                {/* Cover image */}
                <div className="relative w-full overflow-hidden">
                  {cover ? (
                    <img
                      src={cover}
                      alt={lesson.title}
                      className="w-full h-auto object-contain transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full aspect-square flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                      <BookOpen className="h-10 w-10 text-primary/50" />
                    </div>
                  )}

                  {/* Completed badge */}
                  {isCompleted && (
                    <div className="absolute top-2 right-2 h-7 w-7 rounded-full bg-primary flex items-center justify-center shadow-lg">
                      <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
                    </div>
                  )}

                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </div>

                {/* Title + description */}
                <div className="p-3">
                  <p className="text-xs sm:text-sm font-semibold text-foreground line-clamp-2 leading-tight">
                    {lesson.title}
                  </p>
                  {lesson.description && (
                    <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1 mt-1">
                      {lesson.description}
                    </p>
                  )}
                </div>

                {/* Bottom status bar */}
                <div className={`h-1 w-full ${isCompleted ? "bg-primary" : "bg-border"}`} />
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};

export default CourseOverview;
