import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessProtectedContent, getAccessBlockReason } from "@/lib/access";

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

  if (!allowUnpaid && !canAccessProtectedContent(profile, isAdmin)) {
    const blockReason = getAccessBlockReason(profile);
    if (blockReason === "missing_plan") return <Navigate to="/planos" replace />;
    if (blockReason === "expired") return <Navigate to="/expired" replace />;
    return <Navigate to="/pending" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
