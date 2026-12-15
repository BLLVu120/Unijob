import { describe, it, expect } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../../test/mockApi';
import { apiRoutes, candidate, candidate2, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

let fetchMock;
const open = async (routes = {}) => {
  fetchMock = mockApi(apiRoutes(routes));
  renderApp('/internal/admin/users', { role: 'admin' });
  await screen.findByText(candidate2.full_name);
};
const rowOf = (name) => screen.getByText(name).closest('tr');

describe('UserManagement', () => {
  it('lọc theo trạng thái xác thực, từ khóa, ngày đăng ký', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /^Chờ xác thực/ }));
    expect(screen.queryByText(candidate.full_name)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));

    const box = screen.getByPlaceholderText(/Tìm kiếm theo tên/);
    await user.type(box, '0907654321{Enter}');
    expect(screen.queryByText(candidate.full_name)).not.toBeInTheDocument();
    expect(screen.getByText(candidate2.full_name)).toBeInTheDocument();

    await user.clear(box);
    fireEvent.change(screen.getByTitle('Lọc theo ngày đăng ký'), { target: { value: '2000-01-01' } });
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.queryByText(candidate2.full_name)).not.toBeInTheDocument();
  });

  it('khóa tài khoản', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(candidate.full_name)).getByTitle(/bấm để khóa/));
    expect(await screen.findByText(`Đã khóa tài khoản ${candidate.full_name}`)).toBeInTheDocument();
    expect(sentBody(fetchMock, 'lock_candidate')).toEqual({ candidate_id: IDS.cand, locked: true });
  });

  it('mở khóa lỗi → trả lại trạng thái cũ', async () => {
    const user = userEvent.setup();
    await open({ '/v1/admin/lock_candidate': { status: false, error: 'Không tìm thấy ứng viên' } });
    await user.click(within(rowOf(candidate2.full_name)).getByTitle(/bấm để mở khóa/));
    expect(await screen.findByText('Không mở khóa được tài khoản: Không tìm thấy ứng viên')).toBeInTheDocument();
    expect(within(rowOf(candidate2.full_name)).getByTitle(/bấm để mở khóa/)).toBeInTheDocument();
  });

  it('xem chi tiết ứng viên', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(candidate2.full_name)).getByTitle('Xem chi tiết'));
    expect(await screen.findByText('Chờ xác thực email')).toBeInTheDocument();
    expect(screen.getByText('Nữ')).toBeInTheDocument();
    await user.click(screen.getByTitle('Đóng'));
    expect(screen.queryByText('Chờ xác thực email')).not.toBeInTheDocument();
  });

  it('xóa tài khoản', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(candidate.full_name)).getByTitle('Xóa'));
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    await user.click(within(rowOf(candidate.full_name)).getByTitle('Xóa'));
    await user.click(screen.getByRole('button', { name: 'Xóa tài khoản' }));
    expect(await screen.findByText('Đã xóa 1 tài khoản')).toBeInTheDocument();
    expect(calledUrls(fetchMock).some(u => u.includes('candidate/delete?email=an%40student.vn'))).toBe(true);
  });

  it('xóa thất bại', async () => {
    const user = userEvent.setup();
    await open({ '/v1/candidate/delete': { status: false, error: 'x' } });
    await user.click(within(rowOf(candidate.full_name)).getByTitle('Xóa'));
    await user.click(screen.getByRole('button', { name: 'Xóa tài khoản' }));
    expect(await screen.findByText('Đã xóa 0 tài khoản, 1 tài khoản xóa thất bại')).toBeInTheDocument();
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/admin/get_all_candidates': { status: false, error: 'DB lỗi' } }));
    renderApp('/internal/admin/users', { role: 'admin' });
    expect(await screen.findByText('Không tải được danh sách: DB lỗi')).toBeInTheDocument();
  });

  it('phân trang', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 16 }, (_, i) => ({
      ...candidate, candidate_id: `c-${i}`, full_name: `Ứng viên ${i + 1}`, email: `u${i}@x.vn`,
      created_at: new Date(2026, 0, i + 1).toISOString()
    }));
    mockApi(apiRoutes({ '/v1/admin/get_all_candidates': { status: true, candidates: many } }));
    renderApp('/internal/admin/users', { role: 'admin' });
    await screen.findByText('Ứng viên 16');
    await user.click(screen.getByRole('button', { name: '→' }));
    expect(screen.getByText('Ứng viên 11')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '←' }));
    await waitFor(() => expect(screen.getByText('Ứng viên 11')).toBeInTheDocument());
  });
});
