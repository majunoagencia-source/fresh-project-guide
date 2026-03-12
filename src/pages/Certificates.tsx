import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Award, Download, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { generateCertificatePDF } from "@/lib/certificate";

interface CompletedCourse {
  courseId: string;
  courseTitle: string;
  totalLessons: number;
  completedAt: string;
  totalMinutes: number;
}

const Certificates = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [completedCourses, setCompletedCourses] = useState<CompletedCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchCompletedCourses = async () => {
      // Get all enrollments
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("user_id", user.id);

      if (!enrollments?.length) {
        setLoading(false);
        return;
      }

      const courseIds = enrollments.map((e) => e.course_id);

      // Get courses with their lessons
      const { data: courses } = await supabase
        .from("courses")
        .select("id, title")
        .in("id", courseIds);

      const { data: allLessons } = await supabase
        .from("lessons")
        .select("id, course_id, duration_minutes")
        .in("course_id", courseIds);

      const { data: progress } = await supabase
        .from("lesson_progress")
        .select("lesson_id, completed_at")
        .eq("user_id", user.id)
        .eq("completed", true);

      const completedSet = new Set(progress?.map((p) => p.lesson_id) || []);
      const completedDates = new Map(
        (progress || []).map((p) => [p.lesson_id, p.completed_at])
      );

      const completed: CompletedCourse[] = [];

      for (const course of courses || []) {
        const courseLessons = (allLessons || []).filter(
          (l) => l.course_id === course.id
        );
        if (courseLessons.length === 0) continue;

        const allCompleted = courseLessons.every((l) => completedSet.has(l.id));
        if (!allCompleted) continue;

        const totalMinutes = courseLessons.reduce(
          (sum, l) => sum + (l.duration_minutes || 0),
          0
        );

        // Get latest completion date
        let latestDate = "";
        for (const l of courseLessons) {
          const d = completedDates.get(l.id);
          if (d && d > latestDate) latestDate = d;
        }

        completed.push({
          courseId: course.id,
          courseTitle: course.title,
          totalLessons: courseLessons.length,
          completedAt: latestDate,
          totalMinutes,
        });
      }

      setCompletedCourses(completed);
      setLoading(false);
    };

    fetchCompletedCourses();
  }, [user]);

  const handleDownload = (course: CompletedCourse) => {
    generateCertificatePDF({
      studentName: profile?.name || "Aluno",
      courseName: course.courseTitle,
      completionDate: new Date(course.completedAt).toLocaleDateString("pt-BR"),
      totalHours: Math.ceil(course.totalMinutes / 60),
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3 max-w-4xl mx-auto">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <h1 className="text-sm font-semibold text-foreground">Meus Certificados</h1>
          </div>
        </div>
      </header>

      <main className="px-4 py-8 max-w-4xl mx-auto">
        {loading ? (
          <div className="flex justify-center py-20">
            <Sparkles className="h-8 w-8 text-primary animate-spin" />
          </div>
        ) : completedCourses.length === 0 ? (
          <div className="text-center py-20">
            <Award className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Nenhum certificado ainda.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Conclua todas as aulas de um curso para ganhar seu certificado!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {completedCourses.map((course) => (
              <div
                key={course.courseId}
                className="bg-card border border-border rounded-xl p-5 space-y-3 hover:border-primary/30 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Award className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{course.courseTitle}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Concluído em {new Date(course.completedAt).toLocaleDateString("pt-BR")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {course.totalLessons} aulas · {Math.ceil(course.totalMinutes / 60)}h de conteúdo
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => handleDownload(course)}
                  className="w-full h-10 gap-2 text-xs"
                >
                  <Download className="h-4 w-4" />
                  Baixar Certificado
                </Button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Certificates;
