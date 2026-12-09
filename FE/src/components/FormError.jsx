import { AlertCircle } from 'lucide-react';
import { COLORS } from '../constants/colors';

// Thông báo lỗi của form (đăng nhập / đăng ký): nền đỏ nhạt + icon cảnh báo
export default function FormError({ message }) {
  if (!message) return null;
  return (
    <div role="alert" style={{
      display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 14px', marginBottom: 16,
      borderRadius: 12, background: COLORS.redBg, border: `1px solid ${COLORS.redBorder}`,
      color: COLORS.red, fontSize: 14, fontWeight: 400, lineHeight: 1.5
    }}>
      {/* Khung cao đúng một dòng chữ (1.5em = lineHeight) để icon luôn nằm giữa dòng đầu */}
      <span style={{ display: 'flex', alignItems: 'center', height: '1.5em', flexShrink: 0 }}>
        <AlertCircle size={16} />
      </span>
      <span>{message}</span>
    </div>
  );
}
