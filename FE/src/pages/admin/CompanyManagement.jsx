import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2, CheckCircle, Clock, Search, Eye, X, Layers, Users, Globe, Mail, MapPin, ChevronDown, Filter } from 'lucide-react';
import { flex, txt, card, field } from '../../utils/styles';
import { COLORS, TILE_GRADIENTS } from '../../constants/colors';
import { PAGE_BTN_STYLE } from '../../constants/pageBtnStyle';
import { getAllEmployers, setEmployerVerified } from '../../services/authService';
import { jobService } from '../../services/jobService';
import { isJobOpen, normalize } from '../../utils/jobFormat';
import PageHeader from '../../components/PageHeader';
import { ProfileDialog, ProfileCard, TileGrid, InfoTile, EmailText, SectionHeading } from '../../components/ProfileKit';
import Toast from '../../components/Toast';
import { formatDate } from '../../utils/textUtils';
const C = COLORS;


// Hộp thoại chi tiết doanh nghiệp — cùng bố cục trang hồ sơ công ty
const CompanyDetailModal = ({ open, onClose, company, onApprove, onReject, busy }) => {
  if (!open || !company) return null;

  const verified = company.status === 'verified';
  const fields = [
    { icon: Layers, label: 'Ngành nghề', value: company.field },
    { icon: Users, label: 'Quy mô', value: company.scope },
    { icon: Globe, label: 'Website', value: company.websiteRaw },
    { icon: Mail, label: 'Email', value: company.email && <EmailText email={company.email} /> },
    { icon: MapPin, label: 'Địa chỉ', value: company.addressRaw }
  ].map((f, i) => ({ ...f, gradient: TILE_GRADIENTS[i] }));

  const footer = verified ? (
    <button onClick={onReject} disabled={busy} style={{
      height: 42, padding: '0 22px', borderRadius: 12, border: 'none', background: C.red, color: C.white,
      fontSize: 14, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1, ...flex('center'), gap: 8
    }}>
      <X size={16} /> Hủy xác thực
    </button>
  ) : (
    <button onClick={onApprove} disabled={busy} style={{
      height: 42, padding: '0 22px', borderRadius: 12, border: 'none', background: C.green, color: C.white,
      fontSize: 14, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1, ...flex('center'), gap: 8
    }}>
      <CheckCircle size={16} /> Xác thực doanh nghiệp
    </button>
  );

  return (
    <ProfileDialog open={open} onClose={onClose} footer={footer}>
      <ProfileCard
        flat
        initials={company.avatar}
        name={company.name}
        verified={verified}
        badges={[
          { icon: Building2, label: 'Nhà tuyển dụng', tone: 'purple' },
          // Đã xác thực thì chỉ cần dấu tích cạnh tên; chưa xác thực vẫn hiện nhãn chờ
          ...(verified ? [] : [{ icon: Clock, label: 'Chờ xác thực', tone: 'orange' }])
        ]}
      >
        <SectionHeading icon={Building2}>Thông tin doanh nghiệp</SectionHeading>
        <TileGrid>
          {fields.map(f => <InfoTile key={f.label} {...f} />)}
        </TileGrid>

        {/* Giới thiệu công ty: cùng kiểu trang chi tiết công ty */}
        <div style={{ marginTop: 28 }}>
          <SectionHeading icon={Building2}>Giới thiệu công ty</SectionHeading>
          <div style={{ ...card(), padding: '18px 24px', borderLeft: `4px solid ${C.purple}` }}>
            <p style={{ ...txt(15, 400, company.description ? C.darkGray : C.grayLight), lineHeight: 1.8, whiteSpace: 'pre-line' }}>
              {company.description || 'Công ty chưa cập nhật phần giới thiệu.'}
            </p>
          </div>
        </div>
      </ProfileCard>
    </ProfileDialog>
  );
};

const initials = (name) =>
  (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const STATUS_STYLE = {
  verified: { label: 'Đã xác thực', bg: C.greenBg, text: C.green },
  pending: { label: 'Chờ xác thực', bg: C.yellowBg, text: C.amber }
};

const loadCompanies = async () => {
  const [employers, jobs] = await Promise.all([getAllEmployers(), jobService.getAllJobs()]);
  return employers.map(emp => {
    const status = emp.is_verified ? 'verified' : 'pending';
    const openJobs = jobs.filter(j => j.employer_id === emp.emp_id && isJobOpen(j)).length;
    return {
      id: emp.emp_id,
      email: emp.email,
      name: emp.emp_name,
      industry: emp.field || '—',
      field: emp.field || '',
      jobCount: openJobs,
      jobs: `${openJobs} việc`,
      status,
      statusLabel: STATUS_STYLE[status].label,
      statusColor: STATUS_STYLE[status].bg,
      statusText: STATUS_STYLE[status].text,
      avatar: initials(emp.emp_name),
      bgColor: C.purple,
      registeredDate: formatDate(emp.created_at),
      createdAt: emp.created_at,
      size: emp.scope || '—',
      website: emp.website || '—',
      address: emp.address || '—',
      scope: emp.scope || '',
      websiteRaw: emp.website || '',
      addressRaw: emp.address || '',
      description: emp.description || ''
    };
  });
};

const SORTS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  name: (a, b) => a.name.localeCompare(b.name),
  jobs: (a, b) => b.jobCount - a.jobCount
};

const SELECT_STYLE = {
  ...field({ padding: '0 40px 0 14px' }), minWidth: 170, fontSize: 14, color: C.darkGray,
  outline: 'none', cursor: 'pointer', appearance: 'none', WebkitAppearance: 'none'
};

const STATUS_TABS = [
  { id: '', label: 'Tất cả' },
  { id: 'verified', label: 'Đã xác thực' },
  { id: 'pending', label: 'Chờ xác thực' }
];

export default function CompanyManagement() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', field: '', sort: 'newest' });

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [page, setPage] = useState(1);

  const reload = () =>
    loadCompanies()
      .then(setCompanies)
      .catch(err => setNotice({ type: 'error', text: `Không tải được danh sách: ${err.message}` }))
      .finally(() => setLoading(false));

  useEffect(() => { reload(); }, []);

  const fields = useMemo(() => [...new Set(companies.map(c => c.field).filter(Boolean))].sort(), [companies]);

  const displayCompanies = useMemo(() => {
    const q = normalize(filters.q.trim());
    return companies
      .filter(c =>
        (!q || normalize(`${c.name} ${c.email}`).includes(q)) &&
        (!filters.status || c.status === filters.status) &&
        (!filters.field || c.field === filters.field)
      )
      .sort(SORTS[filters.sort]);
  }, [companies, filters]);

  const rowsPerPage = 5;
  const total = displayCompanies.length;
  const totalPages = Math.max(1, Math.ceil(total / rowsPerPage));
  const start = (page - 1) * rowsPerPage;
  const end = start + rowsPerPage;
  const currentCompanies = displayCompanies.slice(start, end);

  const stats = [
    { icon: Building2, bgColor: C.grayBg, label: 'Tổng doanh nghiệp', value: companies.length },
    { icon: CheckCircle, bgColor: C.greenBg, label: 'Đã xác thực', value: companies.filter(c => c.status === 'verified').length },
    { icon: Clock, bgColor: C.yellowBg, label: 'Chờ xác thực', value: companies.filter(c => c.status === 'pending').length }
  ];

  const applyFilters = () => {
    setFilters(f => ({ ...f, q: searchQuery }));
    setPage(1);
  };

  // Chip trạng thái / ngành nghề: lọc ngay khi bấm
  const selectChip = (key, value) => {
    setFilters(f => ({ ...f, [key]: value }));
    setPage(1);
  };


  const setVerified = async (verified) => {
    const target = selectedCompany;
    setBusy(true);
    try {
      await setEmployerVerified(target.email, verified);
      setNotice({ type: 'success', text: `${verified ? 'Đã xác thực' : 'Đã hủy xác thực'} doanh nghiệp ${target.name}` });
      setViewModalOpen(false);
      setSelectedCompany(null);
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = () => setVerified(true);

  const handleReject = () => {
    if (selectedCompany?.status === 'verified') {
      setVerified(false);
    } else {
      setNotice({ type: 'success', text: `Doanh nghiệp ${selectedCompany?.name} vẫn ở trạng thái chưa xác thực` });
      setViewModalOpen(false);
      setSelectedCompany(null);
    }
  };

  return (
    <div style={{
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      background: C.grayBg,
      minHeight: '100vh'
    }}>
      <main style={{ marginLeft: 240, padding: '40px 48px' }}>
        <PageHeader
          title="Doanh nghiệp"
          subtitle="Quản lý và xác thực các doanh nghiệp trên Unijob"
        />
        <Toast message={notice} onClose={clearNotice} />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 16,
          marginBottom: 24
        }}>
          {stats.map((stat, i) => (
            // Cùng kiểu thẻ thông số trang Tin tuyển dụng: icon trái, nhãn giữa, số sát phải
            <div key={i} style={{
              background: C.white, borderRadius: 16, border: `1px solid ${C.border}`,
              padding: '16px 20px', ...flex('center'), gap: 16
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12, flexShrink: 0,
                background: stat.bgColor, ...flex('center'), justifyContent: 'center'
              }}>
                <stat.icon size={24} color={C.navy} />
              </div>
              <p style={{ ...txt(14, 500, C.gray), flex: 1, minWidth: 0 }}>{stat.label}</p>
              <p style={{ ...txt(26, 700), flexShrink: 0 }}>{loading ? '…' : stat.value}</p>
            </div>
          ))}
        </div>

        {/* Thẻ tìm kiếm: ô tìm + sắp xếp + nút */}
        <div style={{ ...card(), padding: 14, marginBottom: 14, ...flex('center'), gap: 10 }}>
          <div style={{ ...flex('center'), gap: 10, flex: 1, ...field() }}>
            <Search size={18} color={C.grayLight} />
            <input
              placeholder="Tìm kiếm theo tên công ty, email..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && applyFilters()}
              style={{ border: 'none', outline: 'none', boxShadow: 'none', fontSize: 14, flex: 1, background: 'transparent' }}
            />
          </div>
          {/* Ẩn mũi tên mặc định, dùng icon riêng căn giữa (giống dropdown các trang khác) */}
          <div style={{ position: 'relative' }}>
            <select
              value={filters.sort}
              onChange={e => { setFilters(f => ({ ...f, sort: e.target.value })); setPage(1); }}
              title="Sắp xếp"
              style={SELECT_STYLE}
            >
              <option value="newest">Mới đăng ký</option>
              <option value="oldest">Cũ nhất</option>
              <option value="name">Tên A-Z</option>
              <option value="jobs">Nhiều việc làm</option>
            </select>
            <ChevronDown size={16} color={C.gray} style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
          </div>
          <button
            onClick={applyFilters}
            style={{
              height: 44, padding: '0 22px', borderRadius: 12, border: 'none', background: C.purple,
              color: C.white, fontSize: 14, fontWeight: 600, cursor: 'pointer', ...flex('center'), gap: 8
            }}
          >
            <Search size={16} /> Tìm kiếm
          </button>
        </div>

        {/* Thẻ lọc: trạng thái + ngành nghề, bấm chip là lọc ngay */}
        <div style={{ ...card(), padding: '12px 16px', marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { label: 'Trạng thái:', key: 'status', tabs: STATUS_TABS, count: id => companies.filter(c => c.status === id).length },
            {
              label: 'Ngành nghề:', key: 'field',
              tabs: [{ id: '', label: 'Tất cả' }, ...fields.map(f => ({ id: f, label: f }))],
              count: id => companies.filter(c => c.field === id).length
            }
          ].map(group => (
            <div key={group.key} style={{ ...flex('center'), gap: 10, flexWrap: 'wrap' }}>
              <span style={{ ...txt(14, 600, C.gray), ...flex('center'), gap: 6, width: 118, flexShrink: 0 }}><Filter size={15} /> {group.label}</span>
              {group.tabs.map(tab => {
                const active = filters[group.key] === tab.id;
                const n = tab.id ? group.count(tab.id) : companies.length;
                return (
                  <button
                    key={tab.id || 'all'}
                    onClick={() => selectChip(group.key, tab.id)}
                    style={{
                      height: 34, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
                      border: `1px solid ${active ? C.purple : C.border}`,
                      background: active ? C.purple : C.grayBg,
                      color: active ? C.white : C.darkGray,
                      fontSize: 13, fontWeight: 600, ...flex('center'), gap: 8
                    }}
                  >
                    {tab.label}
                    <span style={{
                      minWidth: 20, height: 20, padding: '0 6px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                      background: active ? 'rgba(255,255,255,0.25)' : C.white, color: active ? C.white : C.gray,
                      ...flex('center'), justifyContent: 'center'
                    }}>
                      {n}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div style={{
          background: C.white,
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          {currentCompanies.length > 0 ? (
            <>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: C.grayBg }}>
                    {['DOANH NGHIỆP', 'NGÀNH NGHỀ', 'VIỆC LÀM', 'TRẠNG THÁI', 'THAO TÁC'].map(h => (
                      <th key={h} style={{
                        ...txt(12, 700, C.gray),
                        textAlign: 'left',
                        padding: '16px 20px',
                        textTransform: 'uppercase'
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentCompanies.map(company => (
                    <tr key={company.id} style={{ borderTop: `1px solid ${C.border}` }}>
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ ...flex('center'), gap: 12 }}>
                          <div style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            background: company.bgColor,
                            ...flex('center'),
                            justifyContent: 'center'
                          }}>
                            <span style={{ ...txt(14, 700, C.white) }}>{company.avatar}</span>
                          </div>
                          <div>
                            <p style={{ ...txt(14, 600) }}>{company.name}</p>
                            <p style={{ ...txt(13, 400, C.gray) }}>{company.email || 'Chưa có email'}</p>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ ...txt(14, 400) }}>{company.industry}</span>
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ ...txt(14, 400) }}>{company.jobs}</span>
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{
                          padding: '6px 14px',
                          borderRadius: 16,
                          background: company.statusColor,
                          color: company.statusText,
                          fontSize: 13,
                          fontWeight: 600
                        }}>
                          {company.statusLabel}
                        </span>
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ ...flex('center'), gap: 8 }}>
                          <button
                            onClick={() => {
                              setSelectedCompany(company);
                              setViewModalOpen(true);
                            }}
                            title="Xem chi tiết"
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 10,
                              border: 'none',
                              background: C.blueLight,
                              cursor: 'pointer',
                              ...flex('center'),
                              justifyContent: 'center'
                            }}
                          >
                            <Eye size={17} color={C.purple} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{
                padding: '16px 20px',
                borderTop: `1px solid ${C.border}`,
                ...flex('center'),
                justifyContent: 'space-between'
              }}>
                <span style={{ ...txt(14, 400, C.gray) }}>
                  Hiển thị {start + 1}-{Math.min(end, total)} trong tổng số {total} doanh nghiệp
                </span>
                <div style={{ ...flex('center'), gap: 8 }}>
                  {totalPages > 3 && page > 1 && (
                      <button onClick={() => setPage(page - 1)} style={PAGE_BTN_STYLE}>←</button>
                  )}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p >= page - 1 && p <= page + 1)
                    .map(p => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        style={{
                            ...PAGE_BTN_STYLE,
                            border: p === page ? 'none' : PAGE_BTN_STYLE.border,
                            background: p === page ? C.blue : PAGE_BTN_STYLE.background,
                            color: p === page ? C.white : undefined
                        }}
                      >
                        {p}
                      </button>
                    ))}
                    {totalPages > 3 && page < totalPages && (
                        <button onClick={() => setPage(page + 1)} style={PAGE_BTN_STYLE}>→</button>
                    )}
                </div>
              </div>
            </>
          ) : (
            <div style={{
              padding: '80px 40px',
              textAlign: 'center'
            }}>
              <div style={{
                width: 88,
                height: 88,
                borderRadius: '50%',
                background: C.grayBg,
                margin: '0 auto 20px',
                ...flex('center'),
                justifyContent: 'center'
              }}>
                <Building2 size={40} color={C.grayLight} />
              </div>
              <h3 style={{ ...txt(20, 600), marginBottom: 8 }}>
                {loading ? 'Đang tải...' : companies.length ? 'Không có doanh nghiệp phù hợp với bộ lọc' : 'Chưa có doanh nghiệp nào'}
              </h3>
              <p style={{
                ...txt(15, 400, C.gray),
                maxWidth: 400,
                margin: '0 auto 24px'
              }}>
                Danh sách doanh nghiệp sẽ xuất hiện tại đây khi có công ty đăng ký tài khoản mới.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <CompanyDetailModal
        key={selectedCompany?.id}
        open={viewModalOpen}
        onClose={() => {
          setViewModalOpen(false);
          setSelectedCompany(null);
        }}
        company={selectedCompany}
        onApprove={handleApprove}
        onReject={handleReject}
        busy={busy}
      />

    </div>
  );
}