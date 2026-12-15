import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { apiRoutes, candidate, employer, job, job2, job3, interviews, IDS } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

afterEach(() => vi.useRealTimers());

// Ô nhập nằm cùng khối với nhãn <label> (form không dùng htmlFor)
const fieldOf = (label) =>
  screen.getByText((_, el) => el.tagName === 'LABEL' && el.textContent.replace('*', '').trim() === label)
    .parentElement.querySelector('input, textarea, select');

/* ─── Hồ sơ ứng viên ────────────────────────────────────────── */
describe('CandidateProfile', () => {
  it('xem chi tiết rồi chỉnh sửa từ hộp thoại', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes({
      '/v1/candidate/get_by_email': () => ({ status: true, candidate: { ...candidate, address: 'Đà Nẵng' } })
    }));
    renderApp('/candidate/profile', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /Chi tiết/ }));
    expect(screen.getByText('Thông tin cá nhân')).toBeInTheDocument();
    await user.click(within(screen.getByText('Thông tin cá nhân').closest('div[style*="fixed"]') || document.body)
      .getAllByRole('button', { name: /Chỉnh sửa/ }).at(-1));
    expect(screen.getByText('Chỉnh sửa hồ sơ cá nhân')).toBeInTheDocument();
    expect(fieldOf('Họ và tên')).toBeDisabled();
    await user.clear(fieldOf('Địa chỉ'));
    await user.type(fieldOf('Địa chỉ'), 'Đà Nẵng');
    await user.selectOptions(fieldOf('Giới tính'), fieldOf('Giới tính').options[2].value);
    fireEvent.change(fieldOf('Ngày sinh'), { target: { value: '2003-03-03' } });
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã cập nhật hồ sơ')).toBeInTheDocument();
    expect(sentBody(f, 'candidate/update_info')).toMatchObject({ address: 'Đà Nẵng', dob: '2003-03-03', email: candidate.email });
  });

  it('số điện thoại sai → báo lỗi; lỗi lưu; hủy', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/candidate/update_info': { status: false, error: 'Số điện thoại đã tồn tại' } }));
    renderApp('/candidate/profile', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /^Chỉnh sửa$/ }));
    await user.clear(fieldOf('Số điện thoại'));
    await user.type(fieldOf('Số điện thoại'), '12ab');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(screen.getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    await user.clear(fieldOf('Số điện thoại'));
    await user.type(fieldOf('Số điện thoại'), '0911 222 333');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Số điện thoại đã tồn tại')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByText('Chỉnh sửa hồ sơ cá nhân')).not.toBeInTheDocument();
  });

  it('lỗi tải hồ sơ mới nhất', async () => {
    mockApi(apiRoutes({ '/v1/candidate/get_by_email': { status: false, error: 'DB lỗi' } }));
    renderApp('/candidate/profile', { role: 'candidate' });
    expect(await screen.findByText('Không tải được hồ sơ: DB lỗi')).toBeInTheDocument();
  });
});

/* ─── Hồ sơ công ty ─────────────────────────────────────────── */
describe('CompanyProfile', () => {
  it('xem chi tiết, chỉnh sửa và lưu', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/employer/company-profile', { role: 'employer' });
    await user.click(await screen.findByRole('button', { name: /Chi tiết/ }));
    expect(screen.getByText(employer.description)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /Chỉnh sửa/ }).at(-1));
    expect(screen.getByText('Chỉnh sửa thông tin công ty')).toBeInTheDocument();
    await user.clear(fieldOf('Tên công ty'));
    await user.type(fieldOf('Tên công ty'), 'Cà phê Sáng Mới');
    await user.selectOptions(fieldOf('Quy mô'), fieldOf('Quy mô').options[1].value);
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã lưu thông tin công ty')).toBeInTheDocument();
    expect(sentBody(f, 'employer/update_info')).toMatchObject({ emp_name: 'Cà phê Sáng Mới', email: employer.email, is_verified: true });
  });

  it('kiểm tra dữ liệu và lỗi lưu', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/employer/update_info': { status: false, error: 'Lỗi lưu' } }));
    renderApp('/employer/company-profile', { role: 'employer' });
    await user.click(await screen.findByRole('button', { name: /^Chỉnh sửa$/ }));
    await user.clear(fieldOf('Tên công ty'));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(screen.getByText('Tên công ty và địa chỉ không được để trống')).toBeInTheDocument();
    await user.type(fieldOf('Tên công ty'), 'Cty');
    await user.clear(fieldOf('Website'));
    await user.type(fieldOf('Website'), 'sang.vn');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(screen.getByText('Website phải bắt đầu bằng http:// hoặc https://')).toBeInTheDocument();
    await user.clear(fieldOf('Website'));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Lỗi lưu')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByText('Chỉnh sửa thông tin công ty')).not.toBeInTheDocument();
  });
});

/* ─── Lịch phỏng vấn ────────────────────────────────────────── */
describe('InterviewSchedule', () => {
  it('sắp tới / đã qua / tất cả, thu gọn ngày', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/candidate/interviews', { role: 'candidate' });
    expect(await screen.findByText('Đang diễn ra')).toBeInTheDocument();
    expect(screen.getByText('Hôm nay')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Đã qua/ }));
    expect(screen.getByText('Đã kết thúc')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));
    const dayBtn = screen.getByText('Hôm nay').closest('button');
    await user.click(dayBtn);
    expect(dayBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(dayBtn);
    expect(dayBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('thêm vào lịch (.ics), xem tin, nhắn tin', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:ics');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const f = mockApi(apiRoutes({ '/v1/interview/get_by_candidate_id': { status: true, interviews: [interviews[0]] } }));
    renderApp('/candidate/interviews', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /Thêm vào lịch/ }));
    expect(click).toHaveBeenCalled();
    const ics = await URL.createObjectURL.mock.calls[0][0].text();
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain(`SUMMARY:Phỏng vấn: ${job.title}`);

    await user.click(screen.getByRole('button', { name: /Nhắn tin/ }));
    await waitFor(() => expect(calledUrls(f).some(u => u.includes('get_messages_by_id') && u.includes(IDS.emp))).toBe(true));
  });

  it('xem tin → trang chi tiết', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/interview/get_by_candidate_id': { status: true, interviews: [interviews[0]] } }));
    renderApp('/candidate/interviews', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /Xem tin/ }));
    expect(await screen.findByText('Quay lại danh sách việc làm')).toBeInTheDocument();
  });

  it('chưa có lịch → nút xem việc đã ứng tuyển; tin bị xóa', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/interview/get_by_candidate_id': { status: true, interviews: [] } }));
    const { unmount } = renderApp('/candidate/interviews', { role: 'candidate' });
    expect(await screen.findByText('Chưa có lịch phỏng vấn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem việc đã ứng tuyển' }));
    expect(await screen.findByText(job3.title)).toBeInTheDocument();
    unmount();

    mockApi(apiRoutes({
      '/v1/interview/get_by_candidate_id': { status: true, interviews: [{ ...interviews[0], job_id: 'xoa', duration: null }, { ...interviews[0], interview_id: 'x', time: null }] }
    }));
    renderApp('/candidate/interviews', { role: 'candidate' });
    expect(await screen.findByText('Tin tuyển dụng đã bị xóa')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xem tin/ })).toBeDisabled();
  });

  it('lỗi tải → thử lại; tự cập nhật mỗi phút', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let fail = true;
    mockApi(apiRoutes({ '/v1/interview/get_by_candidate_id': () => (fail ? { status: false, error: 'DB lỗi' } : { status: true, interviews }) }));
    renderApp('/candidate/interviews', { role: 'candidate' });
    expect(await screen.findByText('Không tải được lịch phỏng vấn')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText('Đang diễn ra')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(60000);
  });
});

/* ─── Việc đã lưu ───────────────────────────────────────────── */
describe('SavedJobs', () => {
  const save = (...ids) => localStorage.setItem('savedJobs', JSON.stringify(ids));

  it('lọc theo hình thức, tìm kiếm, bỏ lưu', async () => {
    const user = userEvent.setup();
    save(job.job_id, job3.job_id);
    mockApi(apiRoutes());
    renderApp('/candidate/saved-jobs', { role: 'candidate' });
    expect(await screen.findByText(job.title)).toBeInTheDocument();
    expect(screen.getByText(job3.title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Kết hợp|^Hybrid/ }));
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));
    await user.type(screen.getByPlaceholderText(/Tìm theo tên việc/), 'pha che{Enter}');
    expect(screen.queryByText(job3.title)).not.toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText(/Tìm theo tên việc/));
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    await user.click(screen.getAllByTitle('Bỏ lưu')[0]);
    await waitFor(() => expect(screen.getAllByTitle('Bỏ lưu')).toHaveLength(1));
  });

  it('chưa lưu việc nào → khám phá việc làm', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/candidate/saved-jobs', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /Khám phá việc làm|Tìm việc/ }));
    expect(await screen.findByText('Việc làm part-time')).toBeInTheDocument();
  });

  it('lỗi tải → thử lại', async () => {
    const user = userEvent.setup();
    save(job2.job_id, job.job_id);
    let fail = true;
    mockApi(apiRoutes({ '/v1/job/search': () => (fail ? { status: false, error: 'BE lỗi' } : { status: true, jobs: [job] }) }));
    renderApp('/candidate/saved-jobs', { role: 'candidate' });
    expect(await screen.findByText('Không tải được danh sách')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText(job.title)).toBeInTheDocument();
  });
});
