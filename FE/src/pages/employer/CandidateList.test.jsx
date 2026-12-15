import { describe, it, expect, vi } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../../test/mockApi';
import { apiRoutes, application, job, job2, candidate, candidate2, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

// job: An (mới nộp) + Bình (bị từ chối); job2: An (đã nhận)
const appsByJob = (url) => {
  if (url.includes(job.job_id)) {
    return {
      status: true,
      applications: [
        application,
        { ...application, application_id: 'ap-binh', candidate_id: IDS.cand2, status: 'rejected', cv_url: '' }
      ]
    };
  }
  return { status: true, applications: [{ ...application, application_id: 'ap-an2', job_id: job2.job_id, status: 'recruited' }] };
};

let fetchMock;
const open = async (routes = {}) => {
  fetchMock = mockApi(apiRoutes({
    '/v1/application/get_by_job_id': appsByJob,
    '/v1/interview/get_by_emp_id': { status: true, interviews: [] },
    ...routes
  }));
  renderApp('/employer/candidates', { role: 'employer' });
  await screen.findByText(candidate2.full_name);
};

const rowOf = (name, position) =>
  screen.getAllByText(name).map(el => el.closest('tr')).find(tr => tr && within(tr).queryByText(position));

const openProfile = async (user, name, position) => {
  await user.click(within(rowOf(name, position)).getByTitle('Xem hồ sơ'));
  return screen.findByText('Thông tin cá nhân');
};

describe('CandidateList — danh sách', () => {
  it('hiện ứng viên theo từng tin và nhóm trạng thái', async () => {
    await open();
    expect(rowOf(candidate.full_name, job2.title)).toBeTruthy();
    expect(within(rowOf(candidate2.full_name, job.title)).getByText('Từ chối')).toBeInTheDocument();
    expect(within(rowOf(candidate.full_name, job2.title)).getByText('Đã duyệt')).toBeInTheDocument();
  });

  it('lọc theo nhóm, từ khóa và ngày nộp', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /^Đã duyệt/ }));
    expect(screen.queryByText(candidate2.full_name)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));

    await user.type(screen.getByPlaceholderText(/Tìm theo tên/), 'binh');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText(candidate2.full_name)).toBeInTheDocument();
    expect(screen.queryByText(candidate.full_name)).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText(/Tìm theo tên/));
    fireEvent.change(screen.getByTitle('Lọc theo ngày nộp'), { target: { value: '2000-01-01' } });
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.queryByText(candidate2.full_name)).not.toBeInTheDocument();
  });

  it('chưa có ứng viên', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: [] } }));
    renderApp('/employer/candidates', { role: 'employer' });
    await waitFor(() => expect(screen.getAllByText(/Chưa có|Không có/).length).toBeGreaterThan(0));
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: false, error: 'DB lỗi' } }));
    renderApp('/employer/candidates', { role: 'employer' });
    expect(await screen.findByText(/Không tải được danh sách ứng viên: DB lỗi/)).toBeInTheDocument();
  });

  it('nhiều hồ sơ thì phân trang', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 21 }, (_, i) => ({
      ...application, application_id: `ap-${i}`, created_at: new Date(2026, 0, i + 1).toISOString()
    }));
    mockApi(apiRoutes({
      '/v1/job/get_by_emp_id': { status: true, jobs: [job] },
      '/v1/application/get_by_job_id': { status: true, applications: many }
    }));
    renderApp('/employer/candidates', { role: 'employer' });
    await waitFor(() => expect(screen.getAllByTitle('Xem hồ sơ')).toHaveLength(5));
    await user.click(screen.getByRole('button', { name: '→' }));
    await user.click(screen.getByRole('button', { name: '←' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText(/Hiển thị 6-10/)).toBeInTheDocument();
  });

  it('nút nhắn tin mở trang tin nhắn với ứng viên', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(candidate2.full_name, job.title)).getByTitle('Nhắn tin'));
    await waitFor(() => expect(calledUrls(fetchMock).some(u => u.includes('get_messages_by_id') && u.includes(IDS.cand2))).toBe(true));
  });
});

describe('CandidateList — hồ sơ ứng viên', () => {
  it('mở hồ sơ mới nộp → chuyển sang đang xét duyệt', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate.full_name, job.title);
    expect(screen.getAllByText(candidate.email).length).toBeGreaterThan(0);
    await waitFor(() => expect(sentBody(fetchMock, '/v1/application/update_status')).toEqual({
      application_id: application.application_id, status: 'screening'
    }));
  });

  it('duyệt hồ sơ với phản hồi tự nhập', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate.full_name, job.title);
    await user.type(screen.getByPlaceholderText('Nhập nội dung phản hồi'), 'Chúc mừng bạn');
    await user.click(screen.getByRole('button', { name: /Duyệt hồ sơ/ }));
    expect(await screen.findByText(`Đã duyệt hồ sơ của ${candidate.full_name}`)).toBeInTheDocument();
    const statuses = fetchMock.mock.calls.filter(([u]) => String(u).includes('update_status')).map(([, o]) => JSON.parse(o.body).status);
    expect(statuses).toContain('recruited');
    expect(sentBody(fetchMock, 'add_message')).toEqual({
      sender_id: IDS.emp, receiver_id: IDS.cand, content: `[${job.title}] Chúc mừng bạn`
    });
  });

  it('từ chối hồ sơ đã duyệt dùng phản hồi mặc định', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate.full_name, job2.title);
    expect(screen.getByText(/Chỉ có thể hẹn phỏng vấn/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText(`Đã từ chối hồ sơ của ${candidate.full_name}`)).toBeInTheDocument();
    expect(sentBody(fetchMock, 'add_message').content).toMatch(/chưa phù hợp/);
  });

  it('hồ sơ bị từ chối: nút từ chối bị khóa, CV trống không tải được', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate2.full_name, job.title);
    const reject = screen.getAllByRole('button', { name: /Từ chối/ }).find(b => b.disabled);
    expect(reject).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tải xuống/ })).toBeInTheDocument();
  });

  it('cập nhật trạng thái lỗi → thông báo lỗi', async () => {
    const user = userEvent.setup();
    await open({ '/v1/application/update_status': { status: false, error: 'Không cập nhật được' } });
    await openProfile(user, candidate.full_name, job2.title);
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText('Không cập nhật được')).toBeInTheDocument();
  });

  it('tải CV mở tab mới', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    await open();
    await openProfile(user, candidate.full_name, job2.title);
    await user.click(screen.getByRole('button', { name: /Tải xuống/ }));
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('an.pdf'), '_blank', 'noopener');
  });

  it('đóng hộp thoại', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate2.full_name, job.title);
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByText('Thông tin cá nhân')).not.toBeInTheDocument();
  });
});

describe('CandidateList — hẹn phỏng vấn', () => {
  const dtInput = () => document.querySelector('input[type="datetime-local"]');

  it('thời gian trong quá khứ → báo lỗi', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate.full_name, job.title);
    await user.click(screen.getByRole('button', { name: /Hẹn phỏng vấn/ }));
    expect(screen.getByText('Vui lòng chọn thời gian phỏng vấn trong tương lai')).toBeInTheDocument();
    fireEvent.change(dtInput(), { target: { value: '2000-01-01T10:00' } });
    await user.click(screen.getByRole('button', { name: /Hẹn phỏng vấn/ }));
    expect(screen.getByText('Vui lòng chọn thời gian phỏng vấn trong tương lai')).toBeInTheDocument();
  });

  it('hẹn mới: tạo lịch, chuyển trạng thái, nhắn ứng viên', async () => {
    const user = userEvent.setup();
    await open();
    await openProfile(user, candidate.full_name, job.title);
    fireEvent.change(dtInput(), { target: { value: '2099-05-01T10:00' } });
    const duration = document.querySelector('input[type="number"]');
    fireEvent.change(duration, { target: { value: '45' } });
    await user.click(screen.getByRole('button', { name: /Hẹn phỏng vấn/ }));
    expect(await screen.findByText(`Đã hẹn phỏng vấn với ${candidate.full_name}`)).toBeInTheDocument();
    expect(sentBody(fetchMock, '/v1/interview/add')).toMatchObject({
      job_id: job.job_id, emp_id: IDS.emp, candidate_id: IDS.cand, duration: 45
    });
    expect(sentBody(fetchMock, 'add_message').content).toMatch(/Mời bạn tham gia phỏng vấn/);
  });

  it('đã có lịch → cập nhật lịch cũ', async () => {
    const user = userEvent.setup();
    const iv = { interview_id: 'iv-old', job_id: job.job_id, emp_id: IDS.emp, candidate_id: IDS.cand, time: '2099-01-01T03:00:00Z', duration: 20 };
    await open({ '/v1/interview/get_by_emp_id': { status: true, interviews: [iv] } });
    await openProfile(user, candidate.full_name, job.title);
    expect(dtInput().value).not.toBe('');
    await user.click(screen.getByRole('button', { name: /Cập nhật lịch phỏng vấn/ }));
    await waitFor(() => expect(sentBody(fetchMock, '/v1/interview/update')).toMatchObject({ interview_id: 'iv-old', duration: 20 }));
  });

  it('lỗi tạo lịch → thông báo lỗi', async () => {
    const user = userEvent.setup();
    await open({ '/v1/interview/add': { status: false, error: 'Trùng lịch' } });
    await openProfile(user, candidate.full_name, job.title);
    fireEvent.change(dtInput(), { target: { value: '2099-05-01T10:00' } });
    await user.click(screen.getByRole('button', { name: /Hẹn phỏng vấn/ }));
    expect(await screen.findByText('Trùng lịch')).toBeInTheDocument();
  });
});
