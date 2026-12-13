import { Navigate, Outlet } from 'react-router-dom';
import ForbiddenPage from '../pages/ForbiddenPage';
import { getCurrentUser } from '../services/authService';

// Chưa đăng nhập → trang đăng nhập; sai vai trò → trang 403 (giữ nguyên đường dẫn)
const ProtectedRoute = ({ allowedRoles }) => {
  const user = getCurrentUser();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
