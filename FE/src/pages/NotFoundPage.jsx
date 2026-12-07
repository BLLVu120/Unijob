import { Compass } from 'lucide-react';
import ErrorPage from '../components/ErrorPage';

// 404: đường dẫn không khớp trang nào
export default function NotFoundPage() {
  return (
    <ErrorPage
      code="404"
      icon={Compass}
      title="Không tìm thấy trang"
      message="Trang bạn tìm không tồn tại hoặc đã được chuyển sang địa chỉ khác. Hãy kiểm tra lại đường dẫn, hoặc bắt đầu lại từ trang chủ."
    />
  );
}
