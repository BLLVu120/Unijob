import { ShieldX } from 'lucide-react';
import ErrorPage from '../components/ErrorPage';
import { getCurrentUser } from '../services/authService';

const ROLE_LABEL = {
  candidate: 'ứng viên',
  employer: 'nhà tuyển dụng',
  admin: 'quản trị viên',
  moderator: 'kiểm duyệt viên'
};

// 403: đã đăng nhập nhưng vai trò không được vào trang này
export default function ForbiddenPage() {
  const user = getCurrentUser();
  const roleLabel = user && ROLE_LABEL[user.role];

  return (
    <ErrorPage
      code="403"
      icon={ShieldX}
      title="Bạn không có quyền truy cập"
      message={roleLabel
        ? `Trang này không dành cho tài khoản ${roleLabel}. Nếu bạn nghĩ đây là nhầm lẫn, hãy đăng nhập bằng tài khoản phù hợp.`
        : 'Tài khoản của bạn không được phép xem trang này.'}
    />
  );
}
