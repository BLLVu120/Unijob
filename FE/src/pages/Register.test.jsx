import { describe, it, expect } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { apiRoutes } from '../test/fixtures';
import { renderApp } from '../test/renderApp';
import { getPendingUser } from '../services/authService';

const ph = (text) => screen.getByPlaceholderText(text);
const submit = (user) => user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

const fillCommon = async (user) => {
  await user.type(ph('Nhập họ tên'), 'Nguyễn An');
  await user.type(ph('Nhập số điện thoại'), '0901234567');
  await user.type(ph('E-mail'), 'an@x.vn');
  await user.type(ph('Tối thiểu 8 ký tự'), 'Secret12!');
  await user.type(ph('Nhập lại mật khẩu'), 'Secret12!');
  await user.click(screen.getByRole('checkbox'));
};

describe('Đăng ký ứng viên', () => {
  it('báo lỗi khi bỏ trống', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/register');
    await submit(user);
    for (const msg of [
      'Vui lòng nhập họ tên', 'Vui lòng nhập số điện thoại', 'Vui lòng nhập email', 'Vui lòng nhập mật khẩu',
      'Vui lòng chọn ngày sinh', 'Vui lòng chọn giới tính', 'Bạn phải đồng ý điều khoản',
      'Vui lòng nhập địa chỉ'
    ]) expect(screen.getByText(msg)).toBeInTheDocument();
    expect(calledUrls(f).some(u => u.includes('candidate/add'))).toBe(false);
  });

  it('báo lỗi định dạng', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/register');
    await user.type(ph('Nhập số điện thoại'), '12');
    await user.type(ph('E-mail'), 'a@b');
    await user.type(ph('Tối thiểu 8 ký tự'), 'abc');
    await user.type(ph('Nhập lại mật khẩu'), 'xyz');
    fireEvent.change(document.querySelector('input[type="date"]'), { target: { value: `${new Date().getFullYear() - 10}-01-01` } });
    await submit(user);
    expect(screen.getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText(/^Mật khẩu chưa đạt:/)).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu không khớp')).toBeInTheDocument();
    expect(screen.getByText('Bạn phải từ 16 tuổi trở lên')).toBeInTheDocument();
  });

  it('ẩn / hiện mật khẩu', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/register');
    const pw = ph('Tối thiểu 8 ký tự');
    const confirm = ph('Nhập lại mật khẩu');
    expect(pw).toHaveAttribute('type', 'password');
    const toggles = [pw, confirm].map(el => el.parentElement.querySelector('button'));
    await user.click(toggles[0]);
    await user.click(toggles[1]);
    expect(pw).toHaveAttribute('type', 'text');
    expect(confirm).toHaveAttribute('type', 'text');
  });

  it('đăng ký thành công → trang xác thực email', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/register');
    await fillCommon(user);
    fireEvent.change(document.querySelector('input[type="date"]'), { target: { value: '2004-05-01' } });
    await user.selectOptions(screen.getByRole('combobox'), 'female');
    await user.type(ph('Nhập địa chỉ nhà'), 'Hà Nội');
    await submit(user);
    expect(await screen.findByText(/an@x.vn/)).toBeInTheDocument();
    expect(sentBody(f, 'candidate/add')).toMatchObject({ full_name: 'Nguyễn An', gender: 'female' });
    expect(getPendingUser()).toMatchObject({ email: 'an@x.vn', role: 'candidate' });
  });

  it('email trùng → hiện lỗi', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/candidate/add': { status: false, error: 'duplicate key email' } }));
    renderApp('/register');
    await fillCommon(user);
    fireEvent.change(document.querySelector('input[type="date"]'), { target: { value: '2004-05-01' } });
    await user.selectOptions(screen.getByRole('combobox'), 'male');
    await user.type(ph('Nhập địa chỉ nhà'), 'Hà Nội');
    await submit(user);
    expect(await screen.findByText('Email đã được sử dụng')).toBeInTheDocument();
  });
});

describe('Đăng ký nhà tuyển dụng', () => {
  it('?role=employer chọn sẵn vai trò; báo lỗi khi bỏ trống', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/register?role=employer');
    expect(ph('Nhập tên công ty')).toBeInTheDocument();
    await submit(user);
    expect(screen.getByText('Vui lòng nhập tên công ty')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập họ tên')).toBeInTheDocument();
  });

  it('báo lỗi định dạng', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/register?role=employer');
    await user.type(ph('Nhập số điện thoại'), 'abc');
    await user.type(ph('E-mail'), 'x@y');
    await user.type(ph('Tối thiểu 8 ký tự'), 'short');
    await submit(user);
    expect(screen.getByText('Số điện thoại không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu không khớp')).toBeInTheDocument();
  });

  it('chuyển vai trò bằng thẻ chọn, ẩn / hiện mật khẩu', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/register');
    await user.click(screen.getByRole('button', { name: /Nhà tuyển dụng/ }));
    const pw = ph('Tối thiểu 8 ký tự');
    await user.click(pw.parentElement.querySelector('button'));
    await user.click(ph('Nhập lại mật khẩu').parentElement.querySelector('button'));
    expect(pw).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: /Ứng viên/ }));
    expect(screen.queryByPlaceholderText('Nhập tên công ty')).not.toBeInTheDocument();
  });

  it('đăng ký thành công', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/register?role=employer');
    await fillCommon(user);
    await user.type(ph('Nhập tên công ty'), 'Cty A');
    await user.type(ph('Nhập địa chỉ'), 'HCM');
    await submit(user);
    expect(await screen.findByText(/an@x.vn/)).toBeInTheDocument();
    expect(sentBody(f, 'employer/add')).toMatchObject({ emp_name: 'Cty A', address: 'HCM' });
  });

  it('email trùng → hiện lỗi', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/employer/add': { status: false, error: 'duplicate key email' } }));
    renderApp('/register?role=employer');
    await fillCommon(user);
    await user.type(ph('Nhập tên công ty'), 'Cty A');
    await user.type(ph('Nhập địa chỉ'), 'HCM');
    await submit(user);
    expect(await screen.findByText('Email đã được sử dụng')).toBeInTheDocument();
  });
});
