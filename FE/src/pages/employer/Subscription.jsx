import { useState, useEffect } from 'react';
import { History, Award, Calendar, Clock, Briefcase, CheckCircle, X, QrCode, AlertCircle, Check } from 'lucide-react';
import { COLORS, GRADIENT } from '../../constants/colors';
import { flex, txt } from '../../utils/styles';
import { getCurrentUser } from '../../services/authService';
import { jobService } from '../../services/jobService';
import { PLANS, getActivePlan, startPayment } from '../../services/paymentService';
import PageHeader from '../../components/PageHeader';
import { InfoTile } from '../../components/ProfileKit';
import { formatDate, formatNumber } from '../../utils/textUtils';

const C = COLORS;

// Nền khung "gói hiện tại" theo màu của gói đang dùng
// Ô thông tin trong suốt (kính mờ) đặt trên banner màu
const GLASS_TILE = {
  background: 'rgba(255,255,255,0.12)',
  border: '1px solid rgba(255,255,255,0.24)',
  boxShadow: 'none',
  backdropFilter: 'blur(6px)'
};

const PLAN_BANNER = {
  basic: GRADIENT.planBasic,
  professional: GRADIENT.planProfessional,
  enterprise: GRADIENT.planEnterprise,
  none: GRADIENT.planNone
};

const PACKAGE_ICONS = { basic: Briefcase, professional: CheckCircle, enterprise: Award };

// Gói trong PLANS → dữ liệu hiển thị của thẻ gói
const toPackage = (key, activePlan) => {
  const plan = PLANS[key];
  // Gia hạn khi còn hạn thì cộng nối tiếp từ ngày hết hạn hiện tại
  const from = activePlan?.key === key ? activePlan.expiresAt : new Date();
  const expiry = new Date(new Date(from).getTime() + plan.days * 86400000);
  return {
    id: key,
    name: plan.name,
    icon: PACKAGE_ICONS[key],
    posts: `${plan.posts} tin`,
    visibility: `${plan.visibilityDays} ngày/tin`,
    price: `${formatNumber(plan.price)}đ`,
    duration: plan.durationLabel,
    features: [
      `Đăng ${plan.posts} tin tuyển dụng`,
      `Hiển thị ${plan.visibilityDays} ngày/tin`,
      'Hỗ trợ qua email',
      'Thống kê cơ bản'
    ],
    paymentData: {
      key,
      name: plan.name,
      duration: plan.durationLabel,
      posts: `${plan.posts} tin`,
      visibility: `${plan.visibilityDays} ngày/tin`,
      expiry: formatDate(expiry, '—'),
      price: `${formatNumber(plan.price)}đ`,
      amount: plan.price
    },
    isCurrent: activePlan?.key === key
  };
};

const PaymentModal = ({ open, onClose, type, packageData }) => {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  if (!open) return null;

  const handlePay = async () => {
    setPaying(true);
    setError('');
    try {
      await startPayment({
        amount: packageData.amount,
        description: `Unijob ${packageData.key}`,
        kind: 'plan',
        ref: packageData.key,
        returnTo: '/employer/subscription'
      });
    } catch (err) {
      setError(err.message);
      setPaying(false);
    }
  };
  const isRenewal = type === 'renewal';
  const title = isRenewal ? 'Gia hạn gói dịch vụ' : 'Mua gói dịch vụ';
  return (
    <>
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 998
      }} />
      <div style={{
        position: 'fixed', inset: 0, zIndex: 999,
        ...flex('center', 'column'), justifyContent: 'center', padding: 24
      }}>
        <div style={{
          background: C.white, borderRadius: 16, width: '100%', maxWidth: 520,
          maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)'
        }}>
          <div style={{
            ...flex('center'), justifyContent: 'space-between',
            padding: '24px 28px', borderBottom: `1px solid ${C.border}`
          }}>
            <div>
              <h3 style={{ ...txt(20, 700), marginBottom: 4 }}>{title}</h3>
              <p style={{ ...txt(13, 400, C.gray) }}>Xác nhận thông tin thanh toán</p>
            </div>
            <button onClick={onClose} aria-label="Đóng" style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 4
            }}>
              <X size={22} color={C.gray} />
            </button>
          </div>

          <div style={{ padding: '28px' }}>
            <div style={{
              background: C.grayCard, borderRadius: 12, padding: '20px', marginBottom: 24
            }}>
              <h4 style={{ ...txt(18, 700), marginBottom: 16 }}>{packageData.name}</h4>
              {[
                { label: 'Thời hạn', value: packageData.duration },
                { label: 'Số tin đăng', value: packageData.posts },
                { label: 'Thời gian hiển thị tin', value: packageData.visibility },
                {
                  label: isRenewal ? 'Ngày hết hạn mới' : 'Ngày hết hạn',
                  value: packageData.expiry
                }
              ].map(({ label, value }, i) => (
                <div key={i} style={{
                  ...flex('center'), justifyContent: 'space-between',
                  paddingBottom: i < 3 ? 12 : 0, marginBottom: i < 3 ? 12 : 0,
                  borderBottom: i < 3 ? `1px solid ${C.border}` : 'none'
                }}>
                  <span style={{ ...txt(14, 400, C.gray) }}>{label}</span>
                  <span style={{ ...txt(14, 600) }}>{value}</span>
                </div>
              ))}
            </div>

            <div style={{
              background: `linear-gradient(135deg, ${C.blue}, ${C.purple})`,
              borderRadius: 12, padding: '16px 20px', marginBottom: 24,
              ...flex('center'), justifyContent: 'space-between'
            }}>
              <span style={{ ...txt(16, 600, C.white) }}>Tổng thanh toán</span>
              <span style={{ ...txt(24, 700, C.white) }}>{packageData.price}</span>
            </div>

            {/* Thẻ phương thức thanh toán — cùng kiểu với thẻ thông tin gói */}
            <div style={{ background: C.grayCard, borderRadius: 12, padding: '20px', marginBottom: error ? 12 : 28 }}>
              <h4 style={{ ...txt(18, 700), marginBottom: 16 }}>Phương thức thanh toán</h4>
              <div style={{
                ...flex('center'), gap: 12,
                padding: '14px 16px', borderRadius: 10,
                border: `2px solid ${C.purple}`, background: C.white
              }}>
                <span style={{
                  width: 36, height: 36, borderRadius: 10, background: C.blueLight, flexShrink: 0,
                  ...flex('center'), justifyContent: 'center'
                }}>
                  <QrCode size={18} color={C.purple} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ ...txt(14, 600) }}>VNPay</p>
                  <p style={{ ...txt(12, 400, C.gray) }}>Thẻ ATM / QR / ví điện tử · Môi trường thử nghiệm (Sandbox)</p>
                </div>
                {/* Đã chọn: hình tròn xanh dương + dấu check trắng */}
                <span style={{
                  width: 20, height: 20, borderRadius: '50%', background: C.info, flexShrink: 0,
                  ...flex('center'), justifyContent: 'center', boxShadow: `0 0 0 3px ${COLORS.infoLight}`
                }}>
                  <Check size={12} color={C.white} strokeWidth={3} />
                </span>
              </div>
            </div>
            {error && (
              <div role="alert" style={{
                ...flex('flex-start'), gap: 10, padding: '12px 14px', borderRadius: 12, marginBottom: 24,
                background: C.redBg, border: `1px solid ${COLORS.redBorderSoft}`, animation: 'slideDown .2s ease'
              }}>
                <AlertCircle size={18} color={C.red} style={{ flexShrink: 0, marginTop: 1 }} />
                <span style={{ ...txt(14, 500, C.red), lineHeight: 1.5 }}>{error}</span>
              </div>
            )}

            <div style={{ ...flex('center'), gap: 12 }}>
              <button
                onClick={onClose}
                style={{
                  flex: 1, padding: '12px', borderRadius: 10,
                  border: `1px solid ${C.border}`, background: C.white,
                  color: C.navy, fontSize: 15, fontWeight: 600, cursor: 'pointer'
                }}
              >
                Hủy
              </button>
              <button
                onClick={handlePay}
                disabled={paying}
                style={{
                  flex: 1, padding: '12px', borderRadius: 10, border: 'none',
                  background: C.blue, color: C.white, fontSize: 15, fontWeight: 600,
                  cursor: paying ? 'wait' : 'pointer', opacity: paying ? 0.7 : 1,
                  boxShadow: '0 2px 8px rgba(109, 93, 252, 0.3)'
                }}
              >
                {paying ? 'Đang chuyển đến VNPay...' : 'Xác nhận thanh toán'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};


const PackageCard = ({ pkg, isCurrent, onSelect }) => {
  const baseName = pkg.name.replace('Gói ', '');

  // Mỗi gói một gradient đậm làm nền thẻ (chữ trắng); accent = màu đậm nhất, dùng cho chữ trên nút trắng
  const THEMES = {
    'Basic': { bg: GRADIENT.planCardBasic, accent: COLORS.cyanDark },
    'Professional': { bg: GRADIENT.planCardProfessional, accent: COLORS.purpleDeep },
    'Enterprise': { bg: GRADIENT.planCardEnterprise, accent: COLORS.orangeDeep }
  };

  const IconComp = pkg.icon;
  const theme = THEMES[baseName] || THEMES.Professional;

  return (
    <div style={{
      background: theme.bg, borderRadius: 20, padding: 28, position: 'relative', overflow: 'hidden',
      display: 'flex', flexDirection: 'column', height: '100%',
      // Gói đang dùng: thêm vòng viền trắng + viền màu gói bên ngoài
      boxShadow: isCurrent
        ? `0 0 0 3px ${C.white}, 0 0 0 5px ${theme.accent}, 0 10px 24px rgba(15, 23, 42, 0.18)`
        : '0 10px 24px rgba(15, 23, 42, 0.15)'
    }}>
      {/* Vòng tròn trang trí góc phải */}
      <span aria-hidden="true" style={{
        position: 'absolute', top: -60, right: -60, width: 180, height: 180, borderRadius: '50%',
        background: 'rgba(255,255,255,0.1)', pointerEvents: 'none'
      }} />

      {/* Icon + tên gói */}
      <div style={{ ...flex('center'), gap: 14, position: 'relative' }}>
        <div style={{
          width: 52, height: 52, borderRadius: 14, flexShrink: 0,
          background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.35)',
          ...flex('center'), justifyContent: 'center'
        }}>
          <IconComp size={26} color={C.white} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ ...txt(20, 700, C.white), lineHeight: 1.25 }}>{pkg.name}</h3>
          <p style={{ ...txt(13, 500, 'rgba(255,255,255,0.8)'), marginTop: 2 }}>Thời hạn {pkg.duration}</p>
        </div>
      </div>

      {/* Giá */}
      <div style={{ ...flex('baseline'), flexWrap: 'wrap', columnGap: 6, marginTop: 24, position: 'relative' }}>
        <span style={{ ...txt(34, 800, C.white), lineHeight: 1.1, letterSpacing: '-0.02em' }}>
          {pkg.price.split('/')[0]}
        </span>
        <span style={{ ...txt(15, 400, 'rgba(255,255,255,0.85)') }}>/ {pkg.duration}</span>
      </div>

      <div style={{ height: 1, background: 'rgba(255,255,255,0.25)', margin: '22px 0' }} />

      {/* Quyền lợi: mỗi dòng một dấu tích trong ô tròn trong suốt */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
        {pkg.features.map((feature, i) => (
          <div key={i} style={{ ...flex('center'), gap: 10 }}>
            <span style={{
              width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
              background: 'rgba(255,255,255,0.2)', ...flex('center'), justifyContent: 'center'
            }}>
              <Check size={13} color={C.white} strokeWidth={3} />
            </span>
            <span style={{ ...txt(14, 500, C.white) }}>{feature}</span>
          </div>
        ))}
      </div>

      {isCurrent ? (
        <button
          disabled
          style={{
            width: '100%', padding: '12px', borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.5)', background: 'rgba(255,255,255,0.15)',
            color: C.white, fontSize: 15, fontWeight: 600, cursor: 'not-allowed'
          }}
        >
          Gói hiện tại
        </button>
      ) : (
        <button
          onClick={onSelect}
          style={{
            width: '100%', padding: '12px', borderRadius: 10, border: 'none',
            background: C.white, color: theme.accent, fontSize: 15, fontWeight: 700,
            cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 6px 16px rgba(15, 23, 42, 0.18)'
          }}
        >
          Chọn gói này
        </button>
      )}
    </div>
  );
};

export default function Subscription() {
  const [modalType, setModalType] = useState(null);
  const [selectedPackage, setSelectedPackage] = useState(null);

  const [activePlan, setActivePlan] = useState(null);
  const [jobsInPlan, setJobsInPlan] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const user = getCurrentUser();
    Promise.all([getActivePlan(user.emp_id), jobService.getJobsByEmployer(user.emp_id)])
      .then(([plan, jobs]) => {
        setActivePlan(plan);
        if (plan) {
          setJobsInPlan(jobs.filter(j => new Date(j.created_at) >= plan.startedAt).length);
        }
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const daysLeft = activePlan
    ? Math.max(0, Math.ceil((activePlan.expiresAt - new Date()) / 86400000))
    : 0;

  const currentPlan = activePlan
    ? {
        name: activePlan.name,
        subtitle: 'Gói dịch vụ hiện tại của bạn',
        startDate: formatDate(activePlan.startedAt, '—'),
        endDate: formatDate(activePlan.expiresAt, '—'),
        daysLeft,
        postsUsed: Math.max(0, activePlan.posts - jobsInPlan),
        postsTotal: activePlan.posts
      }
    : {
        name: loading ? 'Đang tải...' : 'Chưa đăng ký gói',
        subtitle: error ? `Không tải được thông tin gói: ${error}` : 'Chọn một gói bên dưới để bắt đầu đăng tin',
        startDate: '—',
        endDate: '—',
        daysLeft: 0,
        postsUsed: 0,
        postsTotal: 0
      };

  const packages = Object.keys(PLANS).map(key => toPackage(key, activePlan));

  const openModal = (type, pkg) => {
    setModalType(type);
    setSelectedPackage(pkg);
  };

  const closeModal = () => {
    setModalType(null);
    setSelectedPackage(null);
  };

  return (
    <div style={{
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      background: C.grayBg, minHeight: '100vh'
    }}>

      <main style={{ padding: '40px 48px' }}>
        <PageHeader title="Đăng kí gói" subtitle="Chọn gói dịch vụ phù hợp với nhu cầu tuyển dụng" />

        <div style={{
          background: PLAN_BANNER[activePlan?.key] || PLAN_BANNER.none, // màu theo gói đang dùng
          borderRadius: 16, padding: '32px 40px', marginBottom: 32,
          position: 'relative', overflow: 'hidden'
        }}>
          <div style={{ ...flex('center'), justifyContent: 'space-between' }}>
            <div>
              {/* Tên gói + nhãn mô tả ngay bên cạnh */}
              <div style={{ ...flex('center'), gap: 12, flexWrap: 'wrap' }}>
                <h2 style={{ ...txt(28, 700, C.white), fontStyle: activePlan ? 'normal' : 'italic' }}>{currentPlan.name}</h2>
                <span style={{
                  padding: '5px 12px', borderRadius: 999, fontSize: 13, fontWeight: 600, color: C.white,
                  background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.3)'
                }}>
                  {currentPlan.subtitle}
                </span>
              </div>
            </div>

            {activePlan && <button
              onClick={() => openModal('renewal', packages.find(p => p.isCurrent))}
              style={{
                padding: '10px 28px', borderRadius: 10,
                border: 'none', background: C.white, color: C.blue,
                fontSize: 15, fontWeight: 600, cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                ...flex('center'), gap: 8
              }}
            >
              <History size={18} /> Gia hạn ngay
            </button>}
          </div>

          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16, marginTop: 28
          }}>
            {[
              { icon: Calendar, label: 'Ngày bắt đầu', value: currentPlan.startDate },
              { icon: Calendar, label: 'Ngày hết hạn', value: currentPlan.endDate },
              { icon: Clock, label: 'Số ngày còn lại', value: `${currentPlan.daysLeft} ngày` },
              { icon: Briefcase, label: 'Tin còn lại có thể đăng', value: `${currentPlan.postsUsed}/${currentPlan.postsTotal}` }
            ].map(f => (
              // Ô kính mờ trong suốt trên nền banner của gói hiện tại
              <InfoTile key={f.label} {...f} gradient={GLASS_TILE.background} style={GLASS_TILE} />
            ))}
          </div>
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24
        }}>
          {packages.map(pkg => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              isCurrent={pkg.isCurrent}
              onSelect={() => openModal('purchase', pkg)}
              onRenew={() => openModal('renewal', pkg)}
            />
          ))}
        </div>
      </main>

      {selectedPackage && (
        <PaymentModal
          open={!!modalType}
          onClose={closeModal}
          type={modalType}
          packageData={selectedPackage.paymentData}
        />
      )}
    </div>
  );
}