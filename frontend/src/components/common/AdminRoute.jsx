import { Navigate, useLocation } from "react-router-dom";
import useAuth from "../../context/useAuth";
import LoadingSpinner from "../ui/LoadingSpinner";

/**
 * AdminRoute
 * Restricts route access strictly to authenticated users with the 'admin' role.
 * Standard non-admin users are automatically redirected to /dashboard.
 */
export const AdminRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading, isLoggingOut } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <LoadingSpinner size="lg" message="Verifying administrative access..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    if (isLoggingOut) {
      return <Navigate to="/" replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default AdminRoute;
