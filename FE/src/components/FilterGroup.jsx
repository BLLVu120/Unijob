import { COLORS } from '../constants/colors';

const C = COLORS;

/**
 * Một nhóm điều kiện lọc dạng chip (dùng trong bảng "Bộ lọc" ở trang Việc làm, Nhà tuyển dụng):
 * nhãn bên trái (rộng cố định để các hàng chip thẳng cột), chip cùng hàng bên phải.
 * options: [{ value, label }]; chip có value === value đang chọn được tô tím.
 */
export default function FilterGroup({ icon: Icon, title, options, value, onChange, last }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: last ? 0 : 12 }}>
      <p style={{ width: 140, flexShrink: 0, fontSize: 13, fontWeight: 700, color: C.darkGray, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Icon size={15} color={C.purple} /> {title}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
        {options.map(opt => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value || 'all'}
              onClick={() => onChange(opt.value)}
              style={{
                padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                border: `1px solid ${active ? C.purple : C.border}`,
                background: active ? C.purple : C.white, color: active ? C.white : C.darkGray
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
