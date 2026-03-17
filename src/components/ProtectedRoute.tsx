import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  children: React.ReactNode;
  requireAdmin?: boolean;
  allowUnpaid?: boolean;
}

const ProtectedRoute = ({ children, requireAdmin = false, allowUnpaid = false }: Props) => {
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

  if (!allowUnpaid && !isAdmin && profile) {
    const hasPaidPlan = profile.plan_type && profile.plan_type !== "free";
    const isExpired = profile.plan_expires_at && new Date(profile.plan_expires_at) < new Date();

    if (!hasPaidPlan || isExpired) {
      return <Navigate to="/expired" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
