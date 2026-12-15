import { useState, useEffect, useCallback } from 'react';
import { getCurrentUser, refreshSession, updateCandidateProfile } from '../../services/authService';
import { User, Calendar, Mail, Phone, MapPin, Heart, ShieldAlert, Eye, Edit2 } from 'lucide-react';
import { COLORS, TILE_GRADIENTS } from '../../constants/colors';
import PageHeader from '../../components/PageHeader';
import { flex } from '../../utils/styles';
import { getInitials } from '../../utils/textUtils';
import {
  MessageBanner, ProfileCard, TileGrid, InfoTile, EmailText, ProfileModal, FormField, FormSelect, FormSection,
  SectionHeading, ProfileDialog
} from '../../components/ProfileKit';

const C = COLORS;

// BE lưu giới tính dạng male/female/other
const GENDER_LABELS = { male: 'Nam', female: 'Nữ', other: 'Khác' };
const GENDER_OPTIONS = Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label }));

const toProfile = (user) => ({
  name: user?.full_name || user?.name || '',
  gender: user?.gender || '',
  dob: user?.dob ? String(user.dob).slice(0, 10) : '',
  email: user?.email || '',
  phone: user?.phone_number || '',
  address: user?.address || ''
});

export default function CandidateProfile() {
  const [editing, setEditing] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [user, setUser] = useState(getCurrentUser);
  const [profile, setProfile] = useState(() => toProfile(getCurrentUser()));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  // Lấy hồ sơ mới nhất từ BE khi mở trang
  useEffect(() => {
    refreshSession()
      .then(fresh => {
        if (fresh) {
          setUser(fresh);
          setProfile(toProfile(fresh));
        }
      })
      .catch(err => setMessage({ type: 'error', text: `Không tải được hồ sơ: ${err.message}` }));
  }, []);

  // Hồ sơ đang hiển thị luôn lấy từ user đã lưu, không lấy từ bản nháp trong form
  const view = toProfile(user);
  const verified = !!user?.is_verified;
  const set = (field) => (value) => setProfile(p => ({ ...p, [field]: value }));

  const fields = [
    { icon: Heart, label: 'Giới tính', value: GENDER_LABELS[view.gender] || view.gender },
    { icon: Calendar, label: 'Ngày sinh', value: view.dob ? new Date(view.dob).toLocaleDateString('vi-VN') : '' },
    { icon: Phone, label: 'Số điện thoại', value: view.phone },
    { icon: Mail, label: 'Email', value: view.email && <EmailText email={view.email} /> },
    { icon: MapPin, label: 'Địa chỉ', value: view.address }
  ].map((f, i) => ({ ...f, gradient: TILE_GRADIENTS[i] }));

  const openEdit = () => {
    setMessage(null);
    setProfile(toProfile(user));
    setEditing(true);
  };
  const closeEdit = () => setEditing(false);
  const clearMessage = useCallback(() => setMessage(null), []);

  const saveEdit = async () => {
    if (profile.phone && !/^\d{9,11}$/.test(profile.phone.replace(/\s/g, ''))) {
      setMessage({ type: 'error', text: 'Số điện thoại không hợp lệ' });
      return;
    }
    setSaving(true);
    try {
      const fresh = await updateCandidateProfile({
        gender: profile.gender,
        dob: profile.dob,
        phone_number: profile.phone.replace(/\s/g, ''),
        address: profile.address.trim()
      });
      setUser(fresh);
      setProfile(toProfile(fresh));
      setMessage({ type: 'success', text: 'Đã cập nhật hồ sơ' });
      closeEdit();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const badges = [
    { icon: User, label: 'Ứng viên', tone: 'purple' },
    ...(verified ? [] : [{ icon: ShieldAlert, label: 'Email chưa xác thực', tone: 'orange' }])
  ];

  return (
    <div style={{
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      background: C.grayBg, minHeight: '100vh'
    }}>
      <main style={{ padding: '40px 48px' }}>
        <PageHeader title="Hồ sơ cá nhân" subtitle="Thông tin này được nhà tuyển dụng xem khi bạn ứng tuyển" />

        {!editing && <MessageBanner message={message} onClose={clearMessage} />}

        <ProfileCard
          initials={getInitials(view.name)}
          name={view.name || 'Ứng viên'}
          verified={verified}
          badges={badges}
          actions={
            <button onClick={() => setViewing(true)} style={{
              height: 42, padding: '0 18px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.5)',
              background: 'rgba(255,255,255,0.15)', color: C.white, fontSize: 14, fontWeight: 600,
              cursor: 'pointer', ...flex('center'), gap: 8
            }}>
              <Eye size={16} /> Chi tiết
            </button>
          }
          editLabel="Chỉnh sửa"
          onEdit={openEdit}
        />
      </main>

      {/* Hộp thoại xem thông tin cá nhân — cùng kiểu trang hồ sơ công ty */}
      <ProfileDialog
        open={viewing}
        onClose={() => setViewing(false)}
        maxWidth={1080}
        footer={
          <button onClick={() => { setViewing(false); openEdit(); }} style={{
            height: 42, padding: '0 20px', borderRadius: 12, border: 'none', background: C.purple, color: C.white,
            fontSize: 14, fontWeight: 600, cursor: 'pointer', ...flex('center'), gap: 8
          }}>
            <Edit2 size={16} /> Chỉnh sửa
          </button>
        }
      >
        <ProfileCard flat initials={getInitials(view.name)} name={view.name || 'Ứng viên'} verified={verified} badges={badges}>
          <SectionHeading icon={User}>Thông tin cá nhân</SectionHeading>
          <TileGrid>
            {fields.map(f => <InfoTile key={f.label} {...f} />)}
          </TileGrid>
        </ProfileCard>
      </ProfileDialog>

      <ProfileModal
        open={editing}
        onClose={closeEdit}
        title="Chỉnh sửa hồ sơ cá nhân"
        onSave={saveEdit}
        saving={saving}
        error={message?.type === 'error' ? message.text : ''}
      >
        <FormSection icon={User} title="Thông tin cá nhân">
          <FormField label="Họ và tên" value={profile.name} onChange={set('name')} disabled full />
          <FormSelect
            label="Giới tính" value={profile.gender} onChange={set('gender')}
            options={GENDER_OPTIONS} placeholder="Chọn giới tính"
          />
          <FormField label="Ngày sinh" type="date" value={profile.dob} onChange={set('dob')} />
        </FormSection>
        <FormSection icon={Phone} title="Liên hệ & địa chỉ">
          <FormField label="Email" value={profile.email} onChange={set('email')} disabled />
          <FormField label="Số điện thoại" value={profile.phone} onChange={set('phone')} placeholder="Nhập số điện thoại" />
          <FormField
            label="Địa chỉ" value={profile.address} onChange={set('address')}
            placeholder="Nhập địa chỉ" textarea rows={2} full
          />
        </FormSection>
      </ProfileModal>
    </div>
  );
}
