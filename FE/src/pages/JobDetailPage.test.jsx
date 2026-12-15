import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { apiRoutes, job, job2, employer, IDS } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

const path = (id = job.job_id) => `/job-detail/${id}`;
const pdf = (name = 'cv.pdf', size = 1000) => {
  const f = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

const openApply = async (user, routes = {}) => {
  const f = mockApi(apiRoutes({
    '/v1/application/get_by_candidate_id': { status: true, applications: [] },
    '/v1/application/upload_cv': { status: true, cv_url: '/src/store/cv/cv.pdf' },
    ...routes
  }));
  renderApp(path(), { role: 'candidate' });
  await user.click(await screen.findByRole('button', { name: /Ứng tuyển ngay/ }));
  return f;
};
const fileInput = () => document.querySelector('input[type="file"]');
const send = (user) => user.click(screen.getByRole('button', { name: /Gửi hồ sơ ứng tuyển/ }));

describe('JobDetailPage — hiển thị', () => {
  it('khách xem tin: thông tin công ty, nút đăng nhập để ứng tuyển', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp(path());
    expect(await screen.findByRole('heading', { name: job.title })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: employer.emp_name })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đăng nhập để ứng tuyển/ }));
    expect(await screen.findAllByRole('button', { name: /Đăng nhập/ })).not.toHaveLength(0);
  });

  it('tin thiếu nội dung → "Chưa cập nhật"', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_id': { status: true, job: { ...job2, description: '', requirements: null, location: '' } } }));
    renderApp(path(job2.job_id));
    await screen.findByRole('heading', { name: job2.title });
    expect(screen.getAllByText('Chưa cập nhật').length).toBeGreaterThan(0);
  });

  it('không tìm thấy tin', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_id': { status: true, job: [] } }));
    renderApp(path('khong-co'));
    expect(await screen.findByText('Không tìm thấy tin tuyển dụng này.')).toBeInTheDocument();
  });

  it('lỗi kết nối cũng báo không tìm thấy', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_id': new TypeError('Failed to fetch') }));
    renderApp(path());
    expect(await screen.findByText('Không tìm thấy tin tuyển dụng này.')).toBeInTheDocument();
  });

  it('lưu / bỏ lưu tin', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp(path(), { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: /Lưu tin/ }));
    expect(screen.getByRole('button', { name: /Đã lưu/ })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('savedJobs') || '[]')).toContain(job.job_id);
    await user.click(screen.getByRole('button', { name: /Đã lưu/ }));
    expect(screen.getByRole('button', { name: /Lưu tin/ })).toBeInTheDocument();
  });
});

describe('JobDetailPage — ứng tuyển', () => {
  it('chưa chọn CV → nhắc tải lên', async () => {
    const user = userEvent.setup();
    await openApply(user);
    await send(user);
    expect(await screen.findByText('Vui lòng upload CV')).toBeInTheDocument();
  });

  it('chỉ nhận PDF tối đa 5MB', async () => {
    const user = userEvent.setup();
    await openApply(user);
    fireEvent.change(fileInput(), { target: { files: [new File(['x'], 'cv.docx', { type: 'application/msword' })] } });
    expect(await screen.findByText('Chỉ chấp nhận file PDF')).toBeInTheDocument();
    fireEvent.change(fileInput(), { target: { files: [pdf('lon.pdf', 6 * 1024 * 1024)] } });
    expect(await screen.findByText('File vượt quá 5MB')).toBeInTheDocument();
    fireEvent.change(fileInput(), { target: { files: [] } });
  });

  it('kéo thả CV rồi gửi thành công', async () => {
    const user = userEvent.setup();
    const f = await openApply(user);
    const zone = screen.getByText('Click để tải file lên').parentElement;
    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [pdf('an.pdf')] } });
    expect(screen.getByText('an.pdf')).toBeInTheDocument();
    await send(user);
    expect(await screen.findByText('Hồ sơ đã được gửi thành công!')).toBeInTheDocument();
    expect(sentBody(f, '/v1/application/add')).toMatchObject({
      job_id: job.job_id, candidate_id: IDS.cand, cv_url: '/cv/cv.pdf', status: 'submitted'
    });
  });

  it('đã ứng tuyển rồi → cảnh báo, không gửi lại', async () => {
    const user = userEvent.setup();
    const f = await openApply(user, {
      '/v1/application/get_by_candidate_id': { status: true, applications: [{ job_id: job.job_id, status: 'submitted' }] }
    });
    fireEvent.change(fileInput(), { target: { files: [pdf()] } });
    await send(user);
    expect(await screen.findByText('Bạn đã ứng tuyển vị trí này rồi')).toBeInTheDocument();
    expect(calledUrls(f).some(u => u.includes('upload_cv'))).toBe(false);
  });

  it('upload lỗi → thông báo lỗi', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await openApply(user, { '/v1/application/upload_cv': { __status: 413, detail: 'File quá lớn' } });
    fireEvent.change(fileInput(), { target: { files: [pdf()] } });
    await send(user);
    expect(await screen.findByText('File quá lớn')).toBeInTheDocument();
  });

  it('đóng hộp thoại', async () => {
    const user = userEvent.setup();
    await openApply(user);
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(screen.queryByText('Nộp hồ sơ ứng tuyển')).not.toBeInTheDocument());
  });

  it('nhà tuyển dụng không thấy nút ứng tuyển (chỉ khi được mở trực tiếp)', async () => {
    // Nhà tuyển dụng bị chặn khỏi trang công khai → về trang hồ sơ công ty
    mockApi(apiRoutes());
    renderApp(path(), { role: 'employer' });
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ứng tuyển ngay/ })).not.toBeInTheDocument());
  });
});
