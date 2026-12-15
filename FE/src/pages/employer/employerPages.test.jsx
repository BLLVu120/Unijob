import { describe, it, expect, vi } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../../test/mockApi';
import { apiRoutes, transactions, job, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

/* ─── Lịch sử giao dịch ─────────────────────────────────────── */
describe('TransactionHistory', () => {
  const open = async (routes = {}) => {
    const f = mockApi(apiRoutes(routes));
    renderApp('/employer/transactions', { role: 'employer' });
    await screen.findByText('#1001');
    return f;
  };

  it('hiện giao dịch, lọc theo trạng thái / dịch vụ / từ khóa / ngày', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByText('#1003')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Thất bại/ }));
    expect(screen.queryByText('#1001')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^Tất cả/ })[0]);

    await user.click(screen.getByRole('button', { name: /^Làm mới tin/ }));
    expect(screen.getByText('#1002')).toBeInTheDocument();
    expect(screen.queryByText('#1001')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^Tất cả/ })[1]);

    await user.type(screen.getByPlaceholderText(/Tìm theo mã giao dịch/), 'basic{Enter}');
    expect(screen.getByText('#1001')).toBeInTheDocument();
    expect(screen.queryByText('#1002')).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText(/Tìm theo mã giao dịch/));
    fireEvent.change(screen.getByTitle('Lọc theo ngày thanh toán'), { target: { value: '2000-01-01' } });
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText('Không có giao dịch phù hợp với bộ lọc')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất báo cáo/ })).toBeDisabled();
  });

  it('xuất báo cáo CSV', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:csv');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await open();
    await user.click(screen.getByRole('button', { name: /Xuất báo cáo/ }));
    expect(click).toHaveBeenCalled();
    const blob = URL.createObjectURL.mock.calls[0][0];
    const text = await blob.text();
    expect(text).toContain('"Mã giao dịch"');
    expect(text).toContain('"#1001"');
  });

  it('chưa có giao dịch / lỗi tải', async () => {
    mockApi(apiRoutes({ '/v1/transaction/get_transaction_by_id': { status: true, transactions: [] } }));
    const { unmount } = renderApp('/employer/transactions', { role: 'employer' });
    expect(await screen.findByText('Chưa có giao dịch nào')).toBeInTheDocument();
    unmount();
    mockApi(apiRoutes({ '/v1/transaction/get_transaction_by_id': { status: false, error: 'DB lỗi' } }));
    renderApp('/employer/transactions', { role: 'employer' });
    expect(await screen.findByText('Không tải được lịch sử giao dịch')).toBeInTheDocument();
  });

  it('phân trang', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 16 }, (_, i) => ({
      ...transactions[0], transaction_id: `t-${i}`, provider_id: `vnpay|${2000 + i}|plan|basic`,
      updated_at: new Date(2026, 0, 20 - i).toISOString()
    }));
    mockApi(apiRoutes({ '/v1/transaction/get_transaction_by_id': { status: true, transactions: many } }));
    renderApp('/employer/transactions', { role: 'employer' });
    await screen.findByText('#2000');
    await user.click(screen.getByRole('button', { name: '→' }));
    expect(screen.getByText('#2005')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '←' }));
    await waitFor(() => expect(screen.getByText('#2005')).toBeInTheDocument());
  });
});

/* ─── Kết quả thanh toán ────────────────────────────────────── */
describe('PaymentResultPage', () => {
  const pending = (extra = {}) => localStorage.setItem('pendingPayment', JSON.stringify({
    transactionId: 'tx-1', orderCode: '1001', kind: 'plan', ref: 'basic', amount: 500000, returnTo: '/employer/subscription', ...extra
  }));

  it('thanh toán thành công → cập nhật giao dịch, nút tiếp tục', async () => {
    const user = userEvent.setup();
    pending();
    const f = mockApi(apiRoutes());
    renderApp('/payment/result?vnp_TxnRef=1001&vnp_ResponseCode=00', { role: 'employer' });
    expect(await screen.findByText('Thanh toán thành công')).toBeInTheDocument();
    expect(screen.getByText('Gói Basic')).toBeInTheDocument();
    expect(screen.getByText('NCB')).toBeInTheDocument();
    expect(sentBody(f, '/v1/transaction/update')).toEqual({ transaction_id: 'tx-1', status: 'completed' });
    await user.click(screen.getByRole('button', { name: /Tiếp tục/ }));
    expect(await screen.findByText('Đăng kí gói')).toBeInTheDocument();
  });

  it('làm mới tin thành công → gia hạn tin', async () => {
    pending({ kind: 'renew', ref: job.job_id, returnTo: '/employer/jobs' });
    const f = mockApi(apiRoutes());
    renderApp('/payment/result?vnp_TxnRef=1001', { role: 'employer' });
    expect(await screen.findByText(/Làm mới tin tuyển dụng \(\+15 ngày\)/)).toBeInTheDocument();
    await waitFor(() => expect(sentBody(f, '/v1/job/update')).toMatchObject({ job_id: job.job_id, is_active: true }));
  });

  it('khách hủy thanh toán', async () => {
    const user = userEvent.setup();
    pending();
    mockApi(apiRoutes({ '/v1/payment/verify_return': { status: true, valid: true, paid: false, responseCode: '24', transactionNo: '0' } }));
    renderApp('/payment/result?vnp_TxnRef=1001', { role: 'employer' });
    expect(await screen.findByText('Thanh toán chưa hoàn tất')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText('Đăng kí gói')).toBeInTheDocument();
  });

  it('không có giao dịch chờ → không xác định, xem lịch sử giao dịch', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/payment/result?vnp_TxnRef=1001', { role: 'employer' });
    expect(await screen.findByText('Không tìm thấy giao dịch')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lịch sử giao dịch|Tiếp tục/ }));
    expect(await screen.findByText('#1001')).toBeInTheDocument();
  });

  it('chữ ký sai → lỗi', async () => {
    pending();
    mockApi(apiRoutes({ '/v1/payment/verify_return': { status: true, valid: false } }));
    renderApp('/payment/result?vnp_TxnRef=1001', { role: 'employer' });
    expect(await screen.findByText('Có lỗi xảy ra')).toBeInTheDocument();
    expect(screen.getByText(/Chữ ký thanh toán không hợp lệ/)).toBeInTheDocument();
  });
});

/* ─── Đăng kí gói ───────────────────────────────────────────── */
describe('Subscription', () => {
  it('đang dùng gói Basic: thông tin gói, gia hạn', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes());
    renderApp('/employer/subscription', { role: 'employer' });
    expect(await screen.findByRole('button', { name: /Gia hạn ngay/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gói hiện tại' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Gia hạn ngay/ }));
    expect(screen.getByText('Gia hạn gói dịch vụ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận thanh toán' }));
    await waitFor(() => expect(sentBody(f, '/v1/transaction/add')).toMatchObject({
      user_id: IDS.emp, amount: 500000, provider_id: 'vnpay|1001|plan|basic'
    }));
  });

  it('chưa có gói: mua gói, lỗi thanh toán, đóng hộp thoại', async () => {
    const user = userEvent.setup();
    const f = mockApi(apiRoutes({
      '/v1/transaction/get_transaction_by_id': { status: true, transactions: [] },
      '/v1/payment/create_payment_link': { status: false, error: 'VNPay lỗi' }
    }));
    renderApp('/employer/subscription', { role: 'employer' });
    expect(await screen.findByText('Chưa đăng ký gói')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Chọn gói này' })[1]);
    expect(screen.getByText('Mua gói dịch vụ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận thanh toán' }));
    expect(await screen.findByText('VNPay lỗi')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByText('Mua gói dịch vụ')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Chọn gói này' })[0]);
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByText('Mua gói dịch vụ')).not.toBeInTheDocument();
    expect(calledUrls(f).some(u => u.includes('/v1/transaction/add'))).toBe(false);
  });

  it('lỗi tải thông tin gói', async () => {
    mockApi(apiRoutes({ '/v1/transaction/get_transaction_by_id': { status: false, error: 'DB lỗi' } }));
    renderApp('/employer/subscription', { role: 'employer' });
    expect(await screen.findByText('Không tải được thông tin gói: DB lỗi')).toBeInTheDocument();
  });

  it('thanh dẫn hướng bên trái: chuyển trang và đăng xuất', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/employer/subscription', { role: 'employer' });
    const nav = screen.getByRole('navigation');
    await user.click(within(nav).getByText('Lịch sử giao dịch'));
    expect(await screen.findByText('#1001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đăng xuất/ }));
    expect(await screen.findByPlaceholderText('Mật khẩu')).toBeInTheDocument();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
