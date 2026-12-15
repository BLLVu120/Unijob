import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { apiRoutes, candidate, employer } from '../test/fixtures';
import { renderApp } from '../test/renderApp';
import { getCurrentUser, setPendingUser, getPendingUser } from '../services/authService';

afterEach(() => vi.useRealTimers());

/* ─── Đăng nhập ─────────────────────────────────────────────── */
describe('Login', () => {
  const fill = async (user, email, password) => {
    await user.type(screen.getByPlaceholderText('E-mail'), email);
    await user.type(screen.getByPlaceholderText('Mật khẩu'), password);
  };
  const submit = (user) => user.click(screen.getAllByRole('button', { name: 'Đăng nhập' }).at(-1));

  it('ứng viên đăng nhập → trang hồ sơ, không ghi nhớ', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/login');
    await fill(user, candidate.email, candidate.password);
    await user.click(screen.getByRole('checkbox'));
    await submit(user);
    expect((await screen.findAllByText(candidate.full_name)).length).toBeGreaterThan(0);
    expect(sessionStorage.getItem('user')).not.toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('sai mật khẩu → báo lỗi; ẩn/hiện mật khẩu', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/login');
    await submit(user);
    expect(screen.getByText('Email không được để trống')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu không được để trống')).toBeInTheDocument();
    await fill(user, 'a@b', '123');
    await submit(user);
    expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu tối thiểu 6 ký tự')).toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText('E-mail'));
    await user.clear(screen.getByPlaceholderText('Mật khẩu'));
    await fill(user, candidate.email, 'SaiMatKhau1');
    const pw = screen.getByPlaceholderText('Mật khẩu');
    await user.click(pw.parentElement.querySelector('button'));
    expect(pw).toHaveAttribute('type', 'text');
    await submit(user);
    expect(await screen.findByText('Sai email hoặc mật khẩu')).toBeInTheDocument();
    expect(getCurrentUser()).toBeNull();
  });

  it('ứng viên chưa xác thực → trang nhập OTP', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/candidate/get_by_email': { status: true, candidate: { ...candidate, is_verified: false } } }));
    renderApp('/login');
    await fill(user, candidate.email, candidate.password);
    await submit(user);
    expect(await screen.findByRole('heading', { name: 'Xác thực email' })).toBeInTheDocument();
  });

  it('nhà tuyển dụng (?role=employer) → hồ sơ công ty', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/login?role=employer');
    await fill(user, employer.email, employer.password);
    await submit(user);
    expect((await screen.findAllByText(employer.emp_name)).length).toBeGreaterThan(0);
    expect(getCurrentUser().role).toBe('employer');
  });

  it('quản trị viên chọn thẻ vai trò → trang quản trị', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/login');
    await user.click(screen.getByRole('button', { name: /Quản trị viên/ }));
    await fill(user, 'admin@unijob.vn', 'Admin123!');
    await submit(user);
    expect((await screen.findAllByText(candidate.full_name)).length).toBeGreaterThan(0);
    expect(sentBody(f, 'admin/login')).toEqual({ email: 'admin@unijob.vn', password: 'Admin123!' });
  });
});

/* ─── Xác thực email (OTP) ──────────────────────────────────── */
describe('EmailVerificationPage', () => {
  const pending = { email: 'an@x.vn', role: 'candidate', name: 'An' };
  const boxes = () => screen.getAllByRole('textbox');

  it('không có tài khoản chờ → về trang đăng ký', async () => {
    mockApi(apiRoutes());
    renderApp('/verify-email');
    expect(await screen.findByPlaceholderText('Nhập họ tên')).toBeInTheDocument();
  });

  it('tự gửi mã khi mở trang; nhập đủ 6 số → xác thực thành công', async () => {
    const user = userEvent.setup();
    setPendingUser(pending);
    const f = mockApi(apiRoutes());
    renderApp('/verify-email');
    expect(await screen.findByText(/Đã gửi mã xác nhận/)).toBeInTheDocument();
    expect(sentBody(f, 'send_otp')).toEqual({ email: 'an@x.vn' });

    await user.type(boxes()[0], 'a');
    expect(boxes()[0]).toHaveValue('');
    for (const [i, d] of ['1', '2', '3', '4', '5', '6'].entries()) await user.type(boxes()[i], d);
    expect(await screen.findByText('Xác thực thành công!')).toBeInTheDocument();
    expect(screen.getByText('an@x.vn')).toBeInTheDocument();
    expect(sentBody(f, 'verify_otp')).toEqual({ email: 'an@x.vn', otp: '123456' });
    expect(getPendingUser()).toBeNull();
    await user.click(screen.getByRole('button', { name: /Đi tới trang đăng nhập/ }));
    expect(await screen.findByPlaceholderText('Mật khẩu')).toBeInTheDocument();
  });

  it('dán mã; mã sai → báo lỗi và xóa ô', async () => {
    setPendingUser(pending);
    mockApi(apiRoutes({ '/v1/verification/verify_otp': { status: false, error: 'Mã OTP không đúng' } }));
    renderApp('/verify-email');
    await screen.findByText(/Đã gửi mã xác nhận/);
    fireEvent.paste(boxes()[0], { clipboardData: { getData: () => 'abc' } });
    expect(boxes()[0]).toHaveValue('');
    fireEvent.paste(boxes()[0], { clipboardData: { getData: () => '654321' } });
    expect(await screen.findByText('Mã OTP không đúng')).toBeInTheDocument();
    expect(boxes()[0]).toHaveValue('');
  });

  it('dán thiếu số rồi bấm xác nhận; Backspace lùi ô', async () => {
    const user = userEvent.setup();
    setPendingUser(pending);
    const f = mockApi(apiRoutes());
    renderApp('/verify-email');
    await screen.findByText(/Đã gửi mã xác nhận/);
    fireEvent.paste(boxes()[0], { clipboardData: { getData: () => '12345' } });
    await user.click(boxes()[5]);
    await user.keyboard('{Backspace}');
    expect(boxes()[4]).toHaveFocus();
    await user.type(boxes()[5], '9');
    await waitFor(() => expect(sentBody(f, 'verify_otp')).toEqual({ email: 'an@x.vn', otp: '123459' }));
  });

  it('gửi mã lỗi; gửi lại sau khi hết đếm ngược', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setPendingUser(pending);
    let fail = true;
    mockApi(apiRoutes({ '/v1/verification/send_otp': () => (fail ? { status: false, error: 'SendGrid lỗi' } : { status: true }) }));
    renderApp('/verify-email');
    expect(await screen.findByText('Không gửi được mã: SendGrid lỗi')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: /Gửi lại mã/ }));
    expect(await screen.findByText(/Đã gửi mã xác nhận/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi lại \(\d+s\)/ })).toBeDisabled();
    for (let i = 0; i < 61; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.getByRole('button', { name: /Gửi lại mã/ })).toBeEnabled();
  });
});

describe('VerificationConfirmationPage', () => {
  it('mở trực tiếp (không có email) → về trang đăng nhập', async () => {
    mockApi(apiRoutes());
    renderApp('/verify-success');
    expect(await screen.findByPlaceholderText('Mật khẩu')).toBeInTheDocument();
  });
});

/* ─── Đổi mật khẩu ──────────────────────────────────────────── */
describe('ChangePassword', () => {
  const ph = (t) => screen.getByPlaceholderText(t);
  const submit = (user) => user.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/ }));

  it('kiểm tra từng điều kiện', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/candidate/change-password', { role: 'candidate' });
    await submit(user);
    expect(await screen.findByText('Vui lòng nhập mật khẩu hiện tại')).toBeInTheDocument();
    await user.type(ph('Nhập mật khẩu hiện tại'), 'Secret1!');
    await user.type(ph('Nhập mật khẩu mới'), 'abc');
    await submit(user);
    expect(screen.getByText(/Mật khẩu mới chưa đạt yêu cầu/)).toBeInTheDocument();
    await user.clear(ph('Nhập mật khẩu mới'));
    await user.type(ph('Nhập mật khẩu mới'), 'Secret1!');
    await user.type(ph('Nhập lại mật khẩu mới'), 'Khac123!');
    await submit(user);
    expect(screen.getByText('Xác nhận mật khẩu không khớp')).toBeInTheDocument();
    await user.clear(ph('Nhập lại mật khẩu mới'));
    await user.type(ph('Nhập lại mật khẩu mới'), 'Secret1!');
    await submit(user);
    expect(screen.getByText('Mật khẩu mới phải khác mật khẩu hiện tại')).toBeInTheDocument();
    expect(calledUrls(f).some(u => u.includes('update_info'))).toBe(false);

    await user.click(screen.getByRole('button', { name: /Nhập lại/ }));
    expect(ph('Nhập mật khẩu hiện tại')).toHaveValue('');
  });

  it('đổi mật khẩu thành công; ẩn/hiện mật khẩu', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/candidate/change-password', { role: 'candidate' });
    await user.type(ph('Nhập mật khẩu hiện tại'), candidate.password);
    await user.type(ph('Nhập mật khẩu mới'), 'NewPass9!');
    await user.type(ph('Nhập lại mật khẩu mới'), 'NewPass9!');
    await user.click(screen.getAllByTitle('Hiện mật khẩu')[0]);
    expect(ph('Nhập mật khẩu hiện tại')).toHaveAttribute('type', 'text');
    await submit(user);
    expect(await screen.findByText('Đổi mật khẩu thành công')).toBeInTheDocument();
    expect(sentBody(f, 'candidate/update_info')).toMatchObject({ password: 'NewPass9!', email: candidate.email });
  });

  it('mật khẩu hiện tại sai → báo lỗi', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/employer/change-password', { role: 'employer' });
    await user.type(ph('Nhập mật khẩu hiện tại'), 'Wrong123!');
    await user.type(ph('Nhập mật khẩu mới'), 'NewPass9!');
    await user.type(ph('Nhập lại mật khẩu mới'), 'NewPass9!');
    await submit(user);
    expect(await screen.findByText('Mật khẩu hiện tại không đúng')).toBeInTheDocument();
  });
});
