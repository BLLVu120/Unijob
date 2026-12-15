import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { mockApi } from './test/mockApi';
import { apiRoutes } from './test/fixtures';
import { renderApp } from './test/renderApp';

/*
 * Smoke test: mở từng trang qua App (định tuyến + layout thật), BE giả lập bằng dữ liệu mẫu.
 * Mỗi trang phải hiển thị được nội dung chính, không lỗi.
 */
const PAGES = [
  ['/', null, /part-time/i],
  ['/login', null, /Đăng nhập/],
  ['/register', null, /Đăng ký/],
  ['/verify-email', null, /xác thực/i],
  ['/verify-success', null, /xác thực/i],
  ['/jobs', null, 'Nhân viên pha chế part-time'],
  ['/job-detail/j0000000-0000-0000-0000-000000000001', null, 'Nhân viên pha chế part-time'],
  ['/company', null, 'Công ty Cà phê Sáng'],
  ['/company-detail/e0000000-0000-0000-0000-000000000001', null, 'Công ty Cà phê Sáng'],
  ['/candidate/profile', 'candidate', 'Nguyễn Văn An'],
  ['/candidate/change-password', 'candidate', /Mật khẩu hiện tại/],
  ['/candidate/messages', 'candidate', 'Chào bạn'],
  ['/candidate/applied-jobs', 'candidate', 'Nhân viên pha chế part-time'],
  ['/candidate/saved-jobs', 'candidate', /lưu/i],
  ['/candidate/interviews', 'candidate', /phỏng vấn/i],
  ['/employer/company-profile', 'employer', 'Công ty Cà phê Sáng'],
  ['/employer/subscription', 'employer', 'Gói Basic'],
  ['/employer/transactions', 'employer', /Giao dịch|giao dịch/],
  ['/employer/messages', 'employer', 'Chào bạn'],
  ['/employer/candidates', 'employer', 'Nguyễn Văn An'],
  ['/employer/jobs', 'employer', 'Nhân viên pha chế part-time'],
  ['/employer/change-password', 'employer', /Mật khẩu hiện tại/],
  ['/payment/result', 'employer', /thanh toán/i],
  ['/internal/admin', 'admin', 'Nguyễn Văn An'],
  ['/internal/admin/companies', 'admin', 'Công ty Cà phê Sáng'],
  ['/internal/admin/job-approval', 'admin', 'Nhân viên pha chế part-time'],
  ['/khong-ton-tai', null, /404|Không tìm thấy/i]
];

describe('mở từng trang', () => {
  it.each(PAGES)('%s (%s)', async (path, role, text) => {
    mockApi(apiRoutes());
    renderApp(path, { role });
    await waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
  });
});

describe('phân quyền', () => {
  it('chưa đăng nhập vào trang ứng viên → trang đăng nhập', async () => {
    mockApi(apiRoutes());
    renderApp('/candidate/profile');
    expect((await screen.findAllByRole('button', { name: /Đăng nhập/ })).length).toBeGreaterThan(0);
  });

  it('ứng viên vào trang admin → 403', async () => {
    mockApi(apiRoutes());
    renderApp('/internal/admin/users', { role: 'candidate' });
    expect(await screen.findByText('Bạn không có quyền truy cập')).toBeInTheDocument();
  });

  it('nhà tuyển dụng vào trang công khai → về trang hồ sơ công ty', async () => {
    mockApi(apiRoutes());
    renderApp('/jobs', { role: 'employer' });
    expect((await screen.findAllByText('Công ty Cà phê Sáng')).length).toBeGreaterThan(0);
  });

  it('/employer → chuyển tới hồ sơ công ty', async () => {
    mockApi(apiRoutes());
    renderApp('/employer', { role: 'employer' });
    expect((await screen.findAllByText('Công ty Cà phê Sáng')).length).toBeGreaterThan(0);
  });
});
