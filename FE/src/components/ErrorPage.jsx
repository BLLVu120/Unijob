import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';
import { COLORS, GRADIENT } from '../constants/colors';

const C = COLORS;

const baseBtn = {
  width: '100%', padding: '13px 20px', borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit'
};
const BTN = {
  primary: {
    ...baseBtn, border: 'none', background: GRADIENT.purple, color: C.white,
    boxShadow: '0 10px 24px rgba(109, 93, 252, 0.32)'
  },
  ghost: { ...baseBtn, border: `1px solid ${C.border}`, background: C.white, color: C.navy }
};

/**
 * Khung trang lỗi dùng chung (403, 404, ...).
 * code: mã lỗi hiển thị lớn. icon: icon lucide trong ô màu.
 * Luôn có 2 nút rộng bằng nhau: "Về trang chủ" và "Quay lại".
 */
export default function ErrorPage({ code, icon: Icon, title, message }) {
  const navigate = useNavigate();

  return (
    <main style={{
      minHeight: 'calc(100vh - 64px)', background: C.grayBg, position: 'relative', overflow: 'hidden',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '64px 24px',
      fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    }}>
      {/* Vòng tròn trang trí phía sau */}
      <div aria-hidden style={{
        position: 'absolute', width: 520, height: 520, borderRadius: '50%', top: -180, right: -140,
        background: 'radial-gradient(circle, rgba(109,93,252,0.16) 0%, rgba(109,93,252,0) 70%)'
      }} />
      <div aria-hidden style={{
        position: 'absolute', width: 420, height: 420, borderRadius: '50%', bottom: -160, left: -120,
        background: 'radial-gradient(circle, rgba(14,165,233,0.12) 0%, rgba(14,165,233,0) 70%)'
      }} />

      {/* Thẻ trắng bọc nội dung, có dải gradient phía trên */}
      <div style={{
        position: 'relative', width: '100%', maxWidth: 600, textAlign: 'center', overflow: 'hidden',
        background: C.white, borderRadius: 28, border: `1px solid ${C.border}`,
        boxShadow: '0 24px 60px rgba(15, 23, 42, 0.08), 0 4px 12px rgba(15, 23, 42, 0.04)'
      }}>
        <div aria-hidden style={{ height: 6, background: GRADIENT.hero }} />

        <div style={{ padding: 'clamp(32px, 6vw, 52px) clamp(24px, 6vw, 56px) clamp(32px, 5vw, 48px)' }}>
          {Icon && (
            <div style={{
              width: 60, height: 60, borderRadius: 18, margin: '0 auto 12px', background: C.blueLight,
              border: `1px solid ${C.blueBorder}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Icon size={28} color={C.purple} />
            </div>
          )}

          <div style={{
            fontSize: 'clamp(80px, 14vw, 120px)', fontWeight: 900, lineHeight: 1.05, letterSpacing: '-0.05em',
            background: GRADIENT.hero, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
            marginBottom: 16, userSelect: 'none'
          }}>
            {code}
          </div>

          <h1 style={{ fontSize: 26, fontWeight: 800, color: C.navy, letterSpacing: '-0.02em', marginBottom: 10 }}>
            {title}
          </h1>
          <p style={{ fontSize: 15, color: C.gray, lineHeight: 1.7, maxWidth: 440, margin: '0 auto 32px' }}>
            {message}
          </p>

          {/* 2 cột bằng nhau → 2 nút luôn rộng như nhau */}
          <div style={{ paddingTop: 28, borderTop: `1px solid ${C.border}` }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, maxWidth: 400, margin: '0 auto' }}>
              <button onClick={() => navigate('/')} style={BTN.primary}>
                <Home size={18} />
                Về trang chủ
              </button>
              <button onClick={() => navigate(-1)} style={BTN.ghost}>
                <ArrowLeft size={18} />
                Quay lại
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
