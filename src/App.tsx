import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import BottomNav from "@/components/BottomNav";
import Login from "./pages/Login";
import Account from "./pages/Account";
import Subscription from "./pages/Subscription";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Pending from "./pages/Pending";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import CoursePage from "./pages/CoursePage";
import Certificates from "./pages/Certificates";
import Achievements from "./pages/Achievements";
import Community from "./pages/Community";
import NotFound from "./pages/NotFound";
import Pricing from "./pages/Pricing";
import FirstAccess from "./pages/FirstAccess";
import Calculator from "./pages/Calculator";
import PaymentProcessing from "./pages/PaymentProcessing";
import PublicPricing from "./pages/PublicPricing";
import { buildPlanSelectionPath, isValidPlanKey } from "@/lib/checkout";
import { buildCoursePath } from "@/lib/course-routes";
import FloatingShopButton from "@/components/FloatingShopButton";
import CursoAmorDeMae from "./pages/CursoAmorDeMae";
import Pesquisa from "./pages/Pesquisa";
import ProsperaArtesa from "./pages/ProsperaArtesa";



const queryClient = new QueryClient();
const COURSE_ARQUIVOS_SLUG = "acesse-seus-arquivos";

const AuthRedirect = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (!user) return <>{children}</>;

  const searchParams = new URLSearchParams(location.search);
  const planKey = searchParams.get("plan");

  if (isValidPlanKey(planKey)) {
    return <Navigate to={`${buildPlanSelectionPath(planKey)}&startCheckout=1`} replace />;
  }

  return <Navigate to="/" replace />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<AuthRedirect><Login /></AuthRedirect>} />
            <Route path="/index" element={<Navigate to="/" replace />} />
            <Route path="/index.html" element={<Navigate to="/" replace />} />
            <Route path="/planos" element={<PublicPricing />} />
            <Route path="/prospera-artesa" element={<ProsperaArtesa />} />
             <Route path="/curso-amor-de-mae" element={<CursoAmorDeMae />} />

            <Route path="/pesquisa" element={<Pesquisa />} />
            <Route path="/signup" element={<AuthRedirect><Signup /></AuthRedirect>} />

            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/primeiro-acesso" element={<FirstAccess />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/pending" element={<Pending />} />
            <Route path="/expired" element={<Pending />} />
            <Route path="/planos-auth" element={<Pending />} />
            <Route path="/assinaturas" element={<Navigate to="/assinatura" replace />} />
            <Route path="/" element={<ProtectedRoute allowUnpaid><Dashboard /></ProtectedRoute>} />
            <Route path="/curso/:courseId" element={<ProtectedRoute><CoursePage /></ProtectedRoute>} />
            <Route path="/course/:courseId" element={<ProtectedRoute><CoursePage /></ProtectedRoute>} />
            <Route path="/certificates" element={<ProtectedRoute><Certificates /></ProtectedRoute>} />
            <Route path="/achievements" element={<ProtectedRoute><Achievements /></ProtectedRoute>} />
            <Route path="/conta" element={<ProtectedRoute allowUnpaid><Account /></ProtectedRoute>} />
            <Route path="/assinatura" element={<ProtectedRoute allowUnpaid><Subscription /></ProtectedRoute>} />
            <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
            <Route path="/pricing" element={<ProtectedRoute><Pricing /></ProtectedRoute>} />
            <Route path="/payment-processing" element={<ProtectedRoute allowUnpaid><PaymentProcessing /></ProtectedRoute>} />
            <Route path="/calculadora" element={<ProtectedRoute><Calculator /></ProtectedRoute>} />
            <Route path="/kit-agenda-crista" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/kit-mini-biblia" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/colecao-florescer" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/colecao-cerejeira" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/caixinha-mana-diario" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/caixinha-floral-azul" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/caixinha-rosas-vermelhas" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="/conselhos-papai" element={<Navigate to={buildCoursePath(COURSE_ARQUIVOS_SLUG)} replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <FloatingShopButton />
          <BottomNav />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
