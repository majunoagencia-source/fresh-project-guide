import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessProtectedContent, getAccessBlockReason, isApprovedActiveProfile, isCoursePurchaseValid } from "@/lib/access";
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

  if (allowUnpaid) {
    // allowUnpaid routes: require login + (approved/active profile OR valid individual purchase)
    const hasAnyValidPurchaseForUnpaid = purchases.some(p => isCoursePurchaseValid(p));
    if (!isApprovedActiveProfile(profile) && !hasAnyValidPurchaseForUnpaid && !isAdmin) {
      return <Navigate to="/pending" replace />;
    }
    return <>{children}</>;
  }

  if (!canAccessProtectedContent(profile, isAdmin)) {
    // Check if user has ANY valid individual purchase — if so, allow into the app
    // but each page (Dashboard, CoursePage) must still check per-course access
    const hasAnyValidPurchase = isApprovedActiveProfile(profile) && purchases.some(p =>
      isCoursePurchaseValid(p)
    );

    if (hasAnyValidPurchase) {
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
