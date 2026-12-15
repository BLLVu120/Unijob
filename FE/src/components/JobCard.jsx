import { useState, createElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Briefcase, Clock, Bookmark, BadgeCheck } from 'lucide-react';
import { COLORS, SHADOW } from '../constants/colors';
import {
  formatSalary, formatExperience, timeAgo, jobIcon, JOB_TYPE_LABELS,
  readSavedJobs, toggleSavedJob
} from '../utils/jobFormat';

const C = COLORS;

const Chip = ({ icon: Icon, children }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 999,
    background: C.grayBg, color: C.darkGray, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap'
  }}>
    {Icon && <Icon size={13} color={C.gray} />} {children}
  </span>
);

/**
 * Thẻ việc làm dùng chung. job: dữ liệu từ API (đã gắn company / companyVerified).
 */
// onUnsave: gọi khi người dùng bỏ lưu tin (trang "Việc đã lưu" dùng để ẩn thẻ khỏi danh sách)
// hideIcon: ẩn ô icon bên trái tiêu đề (trang Chi tiết công ty)
export default function JobCard({ job, hideCompany = false, hideIcon = false, onUnsave }) {
  const navigate = useNavigate();
  const [saved, setSaved] = useState(() => readSavedJobs().includes(job.job_id));
  const [hover, setHover] = useState(false);
  const icon = createElement(jobIcon(job), { size: 22, color: C.purple });
  const open = () => navigate(`/job-detail/${job.job_id}`);

  return (
    <div
      onClick={open}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: C.white,
        borderRadius: 16,
        border: `1px solid ${hover ? C.blueBorder : C.border}`,
        boxShadow: hover ? SHADOW.md : SHADOW.sm,
        transform: hover ? 'translateY(-2px)' : 'none',
        transition: 'all .2s ease',
        padding: 20,
        minWidth: 0,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}
    >
      {/* Cùng bố cục thẻ ứng tuyển / phỏng vấn: icon 48px | tiêu đề + công ty | nhãn góc phải */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        {!hideIcon && (
          <div style={{
            width: 48, height: 48, borderRadius: 12, background: C.blueLight, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            {icon}
          </div>
        )}
        <div style={{
          flex: 1, minWidth: 0, minHeight: 44,
          display: 'flex', flexDirection: 'column', justifyContent: 'center'
        }}>
          <h3 style={{
            fontSize: 16, fontWeight: 700, color: hover ? C.purple : C.navy, margin: 0, lineHeight: 1.35,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', transition: 'color .2s ease'
          }}>
            {job.title}
          </h3>
          {!hideCompany && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
              <span style={{ fontSize: 13, color: C.gray, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {job.company}
              </span>
              {job.companyVerified && <BadgeCheck size={14} color={C.purple} title="Đã xác thực" />}
            </div>
          )}
          {/* Trang Chi tiết công ty: không có dòng tên công ty → đặt hình thức làm việc dưới tiêu đề */}
          {hideCompany && JOB_TYPE_LABELS[job.job_type] && (
            <span style={{ fontSize: 13, color: C.gray, marginTop: 2 }}>{JOB_TYPE_LABELS[job.job_type]}</span>
          )}
        </div>
        {/* Thời gian đăng ở góc phải, cùng vị trí nhãn trạng thái / giờ phỏng vấn */}
        <span style={{
          alignSelf: 'flex-start', padding: '4px 12px', borderRadius: 999, flexShrink: 0,
          background: C.grayBg, color: C.darkGray, fontSize: 12, fontWeight: 600,
          display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap'
        }}>
          <Clock size={12} /> {timeAgo(job.created_at)}
        </span>
      </div>

      {/* Phần nhãn giãn ra để đường kẻ + dòng lương luôn nằm sát đáy thẻ,
          nhờ đó thẳng hàng với các thẻ khác cùng hàng */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignContent: 'flex-start', flex: 1 }}>
        <Chip icon={MapPin}>{job.location || 'Chưa cập nhật'}</Chip>
        <Chip icon={Briefcase}>{formatExperience(job.experience)}</Chip>
        {!hideCompany && JOB_TYPE_LABELS[job.job_type] && <Chip>{JOB_TYPE_LABELS[job.job_type]}</Chip>}
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        paddingTop: 14, borderTop: `1px solid ${C.border}`
      }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: C.purple }}>
          {formatSalary(job.salary_min, job.salary_max)}
          {(job.salary_min || job.salary_max) && <span style={{ fontSize: 12, fontWeight: 500, color: C.gray }}> /giờ</span>}
        </span>
        <button
          onClick={e => {
            e.stopPropagation();
            const nowSaved = toggleSavedJob(job.job_id);
            setSaved(nowSaved);
            if (!nowSaved) onUnsave?.(job.job_id);
          }}
          title={saved ? 'Bỏ lưu' : 'Lưu tin'}
          style={{
            width: 34, height: 34, borderRadius: 10, flexShrink: 0, cursor: 'pointer',
            border: `1px solid ${saved ? C.blueBorder : C.border}`,
            background: saved ? C.blueLight : C.white,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          <Bookmark size={16} color={saved ? C.purple : C.gray} fill={saved ? C.purple : 'none'} />
        </button>
      </div>
    </div>
  );
}
