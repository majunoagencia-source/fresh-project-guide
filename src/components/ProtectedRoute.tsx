import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessProtectedContent, canAccessCourse, getAccessBlockReason, isApprovedActiveProfile } from "@/lib/access";
import { useCoursePurchases } from "@/hooks/useCoursePurchases";

interface Props {
  children: React.ReactNode;
  requireAdmin?: boolean;
  allowUnpaid?: boolean;
}

const ProtectedRoute = ({ children, requireAdmin = false, allowUnpaid = false }: Props) => {
  const { user, profile, isAdmin, loading } = useAuth();
  const { purchases, loading: purchasesLoading } = useCoursePurchases();

  if (loading || purchasesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (!allowUnpaid && !canAccessProtectedContent(profile, isAdmin)) {
    // Check if user has ANY valid individual purchase — if so, let them through
    // (course-level check happens inside CoursePage/Dashboard)
    const hasAnyValidPurchase = isApprovedActiveProfile(profile) && purchases.some(p => {
      if (p.lifetime) return true;
      if (!p.expires_at) return false;
      return new Date() <= new Date(p.expires_at);
    });

    if (hasAnyValidPurchase) {
      // User has individual purchases — allow access to the app
      return <>{children}</>;
    }

    const blockReason = getAccessBlockReason(profile);
    if (blockReason === "missing_plan") return <Navigate to="/planos" replace />;
    if (blockReason === "expired") return <Navigate to="/expired" replace />;
    return <Navigate to="/pending" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
