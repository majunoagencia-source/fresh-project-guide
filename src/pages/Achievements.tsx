import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Trophy, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
}

const ACHIEVEMENT_DEFS = [
  { id: "first_lesson", title: "Primeira Aula", description: "Concluiu sua primeira aula", icon: "🎯", threshold: 1 },
  { id: "five_lessons", title: "Estudante Dedicada", description: "Concluiu 5 aulas", icon: "📚", threshold: 5 },
  { id: "ten_lessons", title: "Em Evolução", description: "Concluiu 10 aulas", icon: "🚀", threshold: 10 },
  { id: "twenty_lessons", title: "Comprometida", description: "Concluiu 20 aulas", icon: "💎", threshold: 20 },
  { id: "first_course", title: "Curso Completo", description: "Concluiu seu primeiro curso", icon: "🏆", threshold: -1 },
];

const Achievements = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetch = async () => {
      const { data: progress } = await supabase
        .from("lesson_progress")
        .select("lesson_id, completed")
        .eq("user_id", user.id)
        .eq("completed", true);

      const completedCount = progress?.length || 0;

      // Check if any course is fully completed
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("user_id", user.id);

      let hasCompletedCourse = false;

      if (enrollments?.length) {
        const courseIds = enrollments.map((e) => e.course_id);
        const { data: lessons } = await supabase
          .from("lessons")
          .select("id, course_id")
          .in("course_id", courseIds);

        const completedSet = new Set(progress?.map((p) => p.lesson_id) || []);

        for (const courseId of courseIds) {
          const courseLessons = (lessons || []).filter((l) => l.course_id === courseId);
          if (courseLessons.length > 0 && courseLessons.every((l) => completedSet.has(l.id))) {
            hasCompletedCourse = true;
            break;
          }
        }
      }

      const result: Achievement[] = ACHIEVEMENT_DEFS.map((def) => ({
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        unlocked: def.id === "first_course" ? hasCompletedCourse : completedCount >= def.threshold,
      }));

      setAchievements(result);
      setLoading(false);
    };

    fetch();
  }, [user]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3 max-w-4xl mx-auto">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            <h1 className="text-sm font-semibold text-foreground">Minhas Conquistas</h1>
          </div>
          <span className="ml-auto text-xs text-muted-foreground">
            {unlockedCount}/{achievements.length}
          </span>
        </div>
      </header>

      <main className="px-4 py-8 max-w-4xl mx-auto">
        {loading ? (
          <div className="flex justify-center py-20">
            <Sparkles className="h-8 w-8 text-primary animate-spin" />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {achievements.map((a) => (
              <div
                key={a.id}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
                  a.unlocked
                    ? "bg-card border-primary/30 hover:border-primary/50"
                    : "bg-card/50 border-border opacity-50"
                }`}
              >
                <div className={`text-3xl ${a.unlocked ? "" : "grayscale"}`}>{a.icon}</div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{a.description}</p>
                  {a.unlocked && (
                    <span className="text-[10px] text-primary font-medium">✓ Desbloqueada</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Achievements;
