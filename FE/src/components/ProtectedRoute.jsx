import { Navigate, Outlet } from 'react-router-dom';
import ForbiddenPage from '../pages/ForbiddenPage';

// Chưa đăng nhập → trang đăng nhập; sai vai trò → trang 403 (giữ nguyên đường dẫn)
const ProtectedRoute = ({ allowedRoles }) => {
  const storedUser = localStorage.getItem('user');
  const user = storedUser ? JSON.parse(storedUser) : null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
