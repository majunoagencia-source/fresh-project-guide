import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

const ProtectedRoute = ({ children, requireAdmin = false }: Props) => {
  const { user, profile, isAdmin, loading } = useAuth();

  if (loading) {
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

  // Non-admin users without a paid plan go to /planos
  if (!isAdmin && profile) {
    const hasPaidPlan = profile.plan_type && profile.plan_type !== "free";
    const isExpired = profile.plan_expires_at && new Date(profile.plan_expires_at) < new Date();

    if (!hasPaidPlan) {
      return <Navigate to="/expired" replace />;
    }

    if (isExpired) {
      return <Navigate to="/expired" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
