import { describe, it, expect } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, calledUrls } from '../test/mockApi';
import { apiRoutes, job, job2, job3, employer, employer2, feedbacks, IDS } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

const manyJobs = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({
  ...job, job_id: `j-${i}`, title: `Việc số ${i + 1}`, created_at: new Date(Date.now() - i * 3600000).toISOString(), ...extra
}));

/* ─── Trang chủ ─────────────────────────────────────────────── */
describe('Home', () => {
  it('thống kê, tìm việc theo từ khóa + địa điểm', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/');
    expect(await screen.findByText(job.title)).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('Vị trí, kỹ năng hoặc tên công ty'), 'pha che');
    await user.selectOptions(screen.getAllByRole('combobox')[0], 'hcm');
    await user.click(screen.getByRole('button', { name: /Tìm việc/ }));
    expect(await screen.findByText('Việc làm part-time')).toBeInTheDocument();
    await waitFor(() => expect(calledUrls(f).some(u => u.includes('keyword=pha'))).toBe(true));
  });

  it('Enter để tìm, không có từ khóa → trang việc làm', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/');
    await user.type(screen.getByPlaceholderText('Vị trí, kỹ năng hoặc tên công ty'), '{Enter}');
    expect(await screen.findByText('Việc làm part-time')).toBeInTheDocument();
  });

  it('bấm thẻ ngành nghề → lọc việc theo ngành', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/');
    await screen.findByText(job.title);
    const card = screen.getByText('Khám phá theo lĩnh vực').closest('section').querySelector('[style*="cursor: pointer"]');
    fireEvent.mouseEnter(card);
    fireEvent.mouseLeave(card);
    await user.click(card);
    expect(await screen.findByText('Việc làm part-time')).toBeInTheDocument();
  });

  it('phân trang việc làm mới nhất, hover nút xem tất cả', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/job/search': { status: true, jobs: manyJobs(9) } }));
    renderApp('/');
    await screen.findByText('Việc số 1');
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByText('Việc số 5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Trang trước' }));
    const all = screen.getByRole('link', { name: /Xem tất cả/ });
    fireEvent.mouseEnter(all);
    fireEvent.mouseLeave(all);
  });

  it('lỗi tải → thử lại', async () => {
    const user = userEvent.setup();
    let fail = true;
    mockApi(apiRoutes({ '/v1/job/search': () => (fail ? { status: false, error: 'BE lỗi' } : { status: true, jobs: [job] }) }));
    renderApp('/');
    expect(await screen.findByText('Không tải được việc làm')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText(job.title)).toBeInTheDocument();
  });

  it('chưa có tin nào', async () => {
    mockApi(apiRoutes({ '/v1/job/search': { status: true, jobs: [] } }));
    renderApp('/');
    expect(await screen.findByText('Chưa có tin tuyển dụng nào')).toBeInTheDocument();
  });

  it('khách thấy lời mời ứng viên; ứng viên đăng nhập thì không', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    const { unmount } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: /Tạo hồ sơ ứng viên/ }));
    expect(await screen.findByPlaceholderText('Nhập họ tên')).toBeInTheDocument();
    unmount();
    renderApp('/', { role: 'candidate' });
    await screen.findByText(job.title);
    expect(screen.queryByRole('button', { name: /Tạo hồ sơ ứng viên/ })).not.toBeInTheDocument();
  });

  it('thẻ việc làm: lưu tin không mở trang chi tiết, bấm thẻ thì mở', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/');
    await screen.findByText(job.title);
    await user.click(screen.getAllByTitle('Lưu tin')[0]);
    expect(screen.getAllByTitle('Bỏ lưu')).toHaveLength(1);
    const card = screen.getByText(job.title);
    fireEvent.mouseEnter(card.closest('[style*="cursor: pointer"]'));
    await user.click(card);
    expect(await screen.findByText('Quay lại danh sách việc làm')).toBeInTheDocument();
  });
});

/* ─── Việc làm ──────────────────────────────────────────────── */
describe('JobPage', () => {
  it('đọc bộ lọc từ URL, tìm theo từ khóa', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/jobs?q=pha&industry=fnb&location=hcm');
    expect(await screen.findByText(job.title)).toBeInTheDocument();
    const box = screen.getByPlaceholderText('Tìm theo vị trí hoặc tên công ty');
    expect(box).toHaveValue('pha');
    await user.clear(box);
    await user.type(box, 'ban sach{Enter}');
    await waitFor(() => expect(calledUrls(f).some(u => u.includes('keyword=ban'))).toBe(true));
  });

  it('bảng bộ lọc: sắp xếp, thời gian đăng, ngành nghề, xóa bộ lọc', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/jobs');
    await screen.findByText(job.title);
    await user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    await user.click(screen.getByRole('button', { name: 'Lương cao nhất' }));
    await user.click(screen.getByRole('button', { name: '24 giờ qua' }));
    expect(screen.getByText('Không tìm thấy việc làm phù hợp')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Giáo dục' }));
    await user.click(screen.getAllByRole('button', { name: /Xóa bộ lọc/ })[0]);
    expect(await screen.findByText(job.title)).toBeInTheDocument();
  });

  it('không có kết quả → nút xóa bộ lọc trong khung trống', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/jobs');
    await screen.findByText(job.title);
    await user.selectOptions(screen.getAllByRole('combobox')[0], 'education');
    await user.selectOptions(screen.getAllByRole('combobox')[1], 'danang');
    await user.click(screen.getByRole('button', { name: /^Tìm kiếm$|Tìm việc|Tìm kiếm/ }));
    expect(await screen.findByText('Không tìm thấy việc làm phù hợp')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' }).at(-1));
    expect(await screen.findByText(job.title)).toBeInTheDocument();
  });

  it('lỗi tải việc làm', async () => {
    mockApi(apiRoutes({ '/v1/job/search': { status: false, error: 'BE lỗi' } }));
    renderApp('/jobs');
    expect(await screen.findByText('Không tải được việc làm')).toBeInTheDocument();
    expect(screen.getByText('BE lỗi')).toBeInTheDocument();
  });

  it('phân trang 12 tin mỗi trang', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/job/search': { status: true, jobs: manyJobs(25) } }));
    renderApp('/jobs');
    await screen.findByText('Việc số 1');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByText('Việc số 13')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    expect(screen.getByText('Việc số 25')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Trang trước' }));
    expect(screen.getByText('Việc số 13')).toBeInTheDocument();
  });
});

/* ─── Nhà tuyển dụng ────────────────────────────────────────── */
describe('CompanyPage', () => {
  it('tìm theo từ khóa / ngành nghề', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/company');
    await screen.findByText(employer2.emp_name);
    await user.type(screen.getByPlaceholderText(/Tìm theo tên công ty/), 'tri thuc{Enter}');
    expect(screen.queryByText(employer.emp_name)).not.toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText(/Tìm theo tên công ty/));
    await user.selectOptions(screen.getByRole('combobox'), 'F&B');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm|Tìm/ }));
    expect(screen.getByText(employer.emp_name)).toBeInTheDocument();
    expect(screen.queryByText(employer2.emp_name)).not.toBeInTheDocument();
  });

  it('bảng bộ lọc: sắp xếp, xác thực, đang tuyển, xóa bộ lọc', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/company');
    await screen.findByText(employer2.emp_name);
    await user.click(screen.getByRole('button', { name: /Bộ lọc/ }));
    await user.click(screen.getByRole('button', { name: 'Tên A–Z' }));
    await user.click(screen.getByRole('button', { name: 'Nhiều việc nhất' }));
    await user.click(screen.getByRole('button', { name: 'Chưa xác thực' }));
    expect(screen.queryByText(employer.emp_name)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đang tuyển' }));
    await user.click(screen.getAllByRole('button', { name: 'Bán lẻ' }).at(-1));
    await user.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(await screen.findByText(employer.emp_name)).toBeInTheDocument();
  });

  it('bấm thẻ / nút xem công ty → trang chi tiết', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    const { unmount } = renderApp('/company');
    const name = await screen.findByText(employer.emp_name);
    fireEvent.mouseEnter(name.closest('[style*="cursor: pointer"]'));
    fireEvent.mouseLeave(name.closest('[style*="cursor: pointer"]'));
    await user.click(name);
    expect(await screen.findByText('Giới thiệu công ty')).toBeInTheDocument();
    unmount();
    renderApp('/company');
    await screen.findByText(employer.emp_name);
    await user.click(screen.getAllByRole('button', { name: /Xem công ty/ })[0]);
    expect(await screen.findByText('Giới thiệu công ty')).toBeInTheDocument();
  });

  it('lỗi tải / phân trang', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/admin/get_all_employers': { status: false, error: 'BE lỗi' } }));
    const { unmount } = renderApp('/company');
    expect(await screen.findByText(/BE lỗi/)).toBeInTheDocument();
    unmount();

    const many = Array.from({ length: 10 }, (_, i) => ({ ...employer, emp_id: `e-${i}`, emp_name: `Công ty ${String(i + 1).padStart(2, '0')}` }));
    mockApi(apiRoutes({ '/v1/admin/get_all_employers': { status: true, employers: many } }));
    renderApp('/company');
    await screen.findByText('Công ty 01');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByText('Công ty 10')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Trang trước' }));
    expect(screen.getByText('Công ty 01')).toBeInTheDocument();
  });
});

/* ─── Chi tiết nhà tuyển dụng ───────────────────────────────── */
describe('CompanyDetailPage', () => {
  const path = (id = IDS.emp) => `/company-detail/${id}`;

  it('giới thiệu, đánh giá, việc đang tuyển; lọc theo từ khóa và địa điểm', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: [job, { ...job2, is_active: true }] } }));
    renderApp(path());
    expect(await screen.findByText(employer.description)).toBeInTheDocument();
    expect(screen.getByText(`“${feedbacks[0].comment}”`, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(job.title)).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('Tìm vị trí ứng tuyển'), 'gia su{Enter}');
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText('Tìm vị trí ứng tuyển'));
    await user.selectOptions(screen.getByRole('combobox'), 'hcm');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm|Tìm/ }));
    expect(screen.getByText(job.title)).toBeInTheDocument();
  });

  it('chưa có đánh giá, không có giới thiệu', async () => {
    mockApi(apiRoutes({
      '/v1/feedback': { status: true, feedbacks: [] },
      '/v1/job/get_by_emp_id': { status: false, error: 'x' }
    }));
    renderApp(path(IDS.emp2));
    expect(await screen.findByText('Chưa có đánh giá nào')).toBeInTheDocument();
  });

  it('không tìm thấy nhà tuyển dụng', async () => {
    mockApi(apiRoutes());
    renderApp(path('khong-co'));
    expect(await screen.findByText(/Không tìm thấy/)).toBeInTheDocument();
  });

  it('phân trang việc làm', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: manyJobs(8) } }));
    renderApp(path());
    await screen.findByText('Việc số 1');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByText('Việc số 7')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Trang trước' }));
    expect(screen.getByText('Việc số 1')).toBeInTheDocument();
  });

  it('job3 thuộc công ty khác không hiện', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: [job] } }));
    renderApp(path());
    await screen.findByText(job.title);
    expect(screen.queryByText(job3.title)).not.toBeInTheDocument();
  });
});
