import { Navigate, Outlet } from 'react-router-dom';
import { getCurrentUser } from '../services/authService';
import { ROLE_HOME } from '../constants/routes';

// Vai trò chỉ làm việc trong khu vực riêng, không xem các trang công khai
const BLOCKED_ROLES = ['employer', 'admin'];

// Trang công khai (trang chủ, việc làm, công ty, đăng nhập...): nhà tuyển dụng / admin bị chuyển về trang của mình
const PublicRoute = () => {
  const user = getCurrentUser();
  if (user && BLOCKED_ROLES.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }
  return <Outlet />;
};

export default PublicRoute;
