import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { saveSession, toSessionUser } from '../services/authService';
import { candidate, employer, admin } from './fixtures';

// Phiên đăng nhập mẫu theo vai trò
export const loginAs = (role) => {
  if (role === 'candidate') return saveSession(toSessionUser(candidate, 'candidate'));
  if (role === 'employer') return saveSession(toSessionUser(employer, 'employer'));
  if (role === 'admin') {
    return saveSession({ ...admin, id: admin.admin_id, name: admin.full_name, role: 'admin', roleName: 'Quản trị viên' });
  }
  return null;
};

// Render toàn bộ ứng dụng tại một đường dẫn (có định tuyến, layout, bảo vệ vai trò)
export const renderApp = (path = '/', { role } = {}) => {
  if (role) loginAs(role);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
};

// Render một thành phần trong router (cho component cần Link / useNavigate)
export const renderInRouter = (ui, path = '/') =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);
