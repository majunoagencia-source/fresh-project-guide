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

  // Non-admin users must be approved
  if (!isAdmin && profile?.status !== "aprovado") {
    return <Navigate to="/pending" replace />;
  }

  // Check plan expiration for non-admin users
  if (!isAdmin && profile?.plan_expires_at) {
    const expiresAt = new Date(profile.plan_expires_at);
    if (expiresAt < new Date()) {
      return <Navigate to="/pending" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
