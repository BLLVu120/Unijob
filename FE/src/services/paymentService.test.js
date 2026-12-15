import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockApi, sentBody } from '../test/mockApi';
import { saveSession } from './authService';
import {
  PLANS, parseProvider, describeTransaction, getTransactions, getActivePlan, startPayment, completePayment
} from './paymentService';

const DAY = 86400000;
const tx = (overrides) => ({ status: 'completed', created_at: new Date().toISOString(), ...overrides });

describe('parseProvider / describeTransaction', () => {
  it('tách provider_id dạng "vnpay|mã|loại|tham chiếu"', () => {
    expect(parseProvider('vnpay|123|plan|basic')).toEqual({ provider: 'vnpay', orderCode: '123', kind: 'plan', ref: 'basic' });
    expect(parseProvider(null)).toEqual({ provider: '', orderCode: undefined, kind: undefined, ref: undefined });
  });

  it('mô tả giao dịch theo loại', () => {
    expect(describeTransaction({ provider_id: 'vnpay|1|plan|professional' })).toBe('Gói Professional');
    expect(describeTransaction({ provider_id: 'vnpay|1|plan|vip' })).toBe('Gói vip');
    expect(describeTransaction({ provider_id: 'vnpay|1|renew|job-1' })).toBe('Làm mới tin tuyển dụng');
    expect(describeTransaction({ provider_id: '' })).toBe('Thanh toán dịch vụ');
  });
});

describe('getTransactions / getActivePlan', () => {
  it('sắp xếp giao dịch mới nhất trước', async () => {
    mockApi({ get_transaction_by_id: { transactions: [
      tx({ transaction_id: 'cu', created_at: '2026-01-01' }), tx({ transaction_id: 'moi', created_at: '2026-06-01' })
    ] } });
    expect((await getTransactions('e1')).map(t => t.transaction_id)).toEqual(['moi', 'cu']);
  });

  it('không có giao dịch → mảng rỗng, không có gói', async () => {
    mockApi({ get_transaction_by_id: {} });
    expect(await getTransactions('e1')).toEqual([]);
    expect(await getActivePlan('e1')).toBeNull();
  });

  it('gói còn hạn được suy ra từ giao dịch mua gói thành công', async () => {
    const paidAt = new Date(Date.now() - 2 * DAY).toISOString();
    mockApi({ get_transaction_by_id: { transactions: [
      tx({ provider_id: 'vnpay|1|plan|basic', updated_at: paidAt }),
      tx({ provider_id: 'vnpay|2|renew|job', updated_at: paidAt }),
      tx({ provider_id: 'vnpay|3|plan|enterprise', status: 'failed' }),
      tx({ provider_id: 'vnpay|4|plan|khong-co', updated_at: paidAt })
    ] } });
    const plan = await getActivePlan('e1');
    expect(plan.key).toBe('basic');
    expect(plan.expiresAt.getTime()).toBe(new Date(paidAt).getTime() + PLANS.basic.days * DAY);
  });

  it('gia hạn khi còn hạn thì nối tiếp ngày hết hạn cũ', async () => {
    const first = new Date(Date.now() - 10 * DAY);
    const second = new Date(Date.now() - 5 * DAY);
    mockApi({ get_transaction_by_id: { transactions: [
      tx({ provider_id: 'vnpay|1|plan|basic', created_at: first.toISOString() }),
      tx({ provider_id: 'vnpay|2|plan|basic', created_at: second.toISOString() })
    ] } });
    const plan = await getActivePlan('e1');
    expect(plan.startedAt.getTime()).toBe(first.getTime());
    expect(plan.expiresAt.getTime()).toBe(first.getTime() + 2 * PLANS.basic.days * DAY);
  });

  it('gói đã hết hạn → null', async () => {
    mockApi({ get_transaction_by_id: { transactions: [
      tx({ provider_id: 'vnpay|1|plan|basic', created_at: new Date(Date.now() - 60 * DAY).toISOString() })
    ] } });
    expect(await getActivePlan('e1')).toBeNull();
  });
});

describe('startPayment', () => {
  beforeEach(() => {
    vi.stubGlobal('location', { origin: 'http://localhost:5173', href: '' });
    vi.stubGlobal('crypto', { randomUUID: () => 'tx-uuid' });
  });

  it('chưa đăng nhập nhà tuyển dụng → báo lỗi', async () => {
    await expect(startPayment({ amount: 1, description: 'x' })).rejects.toThrow('nhà tuyển dụng');
  });

  it('tạo link VNPay, ghi giao dịch pending, lưu thông tin chờ và chuyển trang', async () => {
    saveSession({ emp_id: 'e1', role: 'employer' });
    const fetch = mockApi({
      create_payment_link: { status: true, orderCode: 999, checkoutUrl: 'https://vnpay.test/pay' }
    });
    await startPayment({ amount: 500000, description: 'Mua gói', kind: 'plan', ref: 'basic', returnTo: '/employer/subscription' });

    expect(sentBody(fetch, 'create_payment_link')).toEqual({
      amount: 500000, description: 'Mua gói', return_url: 'http://localhost:5173/payment/result'
    });
    expect(sentBody(fetch, '/v1/transaction/add')).toMatchObject({
      transaction_id: 'tx-uuid', user_id: 'e1', status: 'pending', provider_id: 'vnpay|999|plan|basic'
    });
    expect(JSON.parse(localStorage.getItem('pendingPayment'))).toMatchObject({ orderCode: '999', kind: 'plan' });
    expect(window.location.href).toBe('https://vnpay.test/pay');
  });
});

describe('completePayment', () => {
  const pending = { transactionId: 'tx1', orderCode: '999', kind: 'renew', ref: 'job-1', amount: 50000 };
  const params = (extra = {}) => new URLSearchParams({ vnp_TxnRef: '999', ...extra });

  it('không có giao dịch chờ hoặc sai mã đơn → unknown', async () => {
    mockApi();
    expect(await completePayment(params())).toEqual({ status: 'unknown', payment: null });
    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    expect((await completePayment(new URLSearchParams({ vnp_TxnRef: '1' }))).status).toBe('unknown');
    localStorage.setItem('pendingPayment', '{hỏng');
    expect((await completePayment(params())).payment).toBeNull();
  });

  it('chữ ký sai → báo lỗi, không cập nhật giao dịch', async () => {
    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    const fetch = mockApi({ verify_return: { valid: false } });
    await expect(completePayment(params())).rejects.toThrow('Chữ ký');
    expect(sentBody(fetch, '/v1/transaction/update')).toBeUndefined();
  });

  it('thanh toán thành công: cập nhật completed và gia hạn tin còn hạn', async () => {
    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    const fetch = mockApi({
      verify_return: { valid: true, paid: true, bankCode: 'NCB', transactionNo: '1', responseCode: '00' },
      get_by_id: { status: true, job: { job_id: 'job-1', expiry_date: '2999-01-01' } }
    });
    const res = await completePayment(params());
    expect(res.status).toBe('success');
    expect(res.detail.bankCode).toBe('NCB');
    expect(sentBody(fetch, '/v1/transaction/update')).toEqual({ transaction_id: 'tx1', status: 'completed' });
    expect(sentBody(fetch, '/v1/job/update')).toEqual({ job_id: 'job-1', expiry_date: '2999-01-16', is_active: true });
    expect(localStorage.getItem('pendingPayment')).toBeNull();
  });

  it('tin đã hết hạn: gia hạn tính từ hôm nay; tin không còn thì bỏ qua', async () => {
    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    let fetch = mockApi({
      verify_return: { valid: true, paid: true },
      get_by_id: { status: true, job: { job_id: 'job-1', expiry_date: '2000-01-01' } }
    });
    await completePayment(params());
    const expected = new Date(new Date().toDateString());
    expected.setDate(expected.getDate() + 15);
    expect(sentBody(fetch, '/v1/job/update').expiry_date).toBe(expected.toISOString().slice(0, 10));

    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    fetch = mockApi({ verify_return: { valid: true, paid: true }, get_by_id: { status: true, job: [] } });
    await completePayment(params());
    expect(sentBody(fetch, '/v1/job/update')).toBeUndefined();
  });

  it('mua gói thành công không cần cập nhật tin; huỷ thanh toán → failed', async () => {
    localStorage.setItem('pendingPayment', JSON.stringify({ ...pending, kind: 'plan', ref: 'basic' }));
    let fetch = mockApi({ verify_return: { valid: true, paid: true } });
    expect((await completePayment(params())).status).toBe('success');
    expect(sentBody(fetch, '/v1/job/update')).toBeUndefined();

    localStorage.setItem('pendingPayment', JSON.stringify(pending));
    fetch = mockApi({ verify_return: { valid: true, paid: false } });
    expect((await completePayment(params())).status).toBe('cancelled');
    expect(sentBody(fetch, '/v1/transaction/update').status).toBe('failed');
  });
});
