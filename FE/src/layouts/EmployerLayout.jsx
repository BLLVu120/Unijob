import { Outlet } from 'react-router-dom';
import DarkSidebar from '../components/DarkSidebar';
import { COLORS } from '../constants/colors';
import { EMPLOYER_MENU } from '../constants/menus';
import { ROLE_HOME } from '../constants/routes';

// Khung khu vực nhà tuyển dụng: giống khu vực admin — thanh bên tối cố định, không có navbar / footer công khai
const EmployerLayout = ({ onLogout }) => (
  <div style={{ display: 'flex', minHeight: '100vh', background: COLORS.grayBg }}>
    <DarkSidebar
      handleLogout={onLogout}
      menu={EMPLOYER_MENU}
      homePath={ROLE_HOME.employer}
      subtitle="Nhà tuyển dụng"
    />
    <div style={{ flex: 1, minWidth: 0, marginLeft: 240 }}>
      <Outlet />
    </div>
  </div>
);

export default EmployerLayout;
