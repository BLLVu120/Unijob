import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody } from '../../test/mockApi';
import { apiRoutes, employer, employer2 } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

let fetchMock;
const open = async (routes = {}) => {
  fetchMock = mockApi(apiRoutes(routes));
  renderApp('/internal/admin/companies', { role: 'admin' });
  await screen.findByText(employer2.emp_name);
};
const rowOf = (name) => screen.getByText(name).closest('tr');
const names = () => screen.getAllByRole('row').slice(1).map(r => r.textContent);

describe('CompanyManagement', () => {
  it('lọc theo trạng thái, ngành nghề và từ khóa', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /^Chờ xác thực/ }));
    expect(screen.queryByText(employer.emp_name)).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^Tất cả/ })[0]);

    await user.click(screen.getByRole('button', { name: /^F&B/ }));
    expect(screen.queryByText(employer2.emp_name)).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^Tất cả/ })[1]);

    const box = screen.getByPlaceholderText(/Tìm kiếm theo tên công ty/);
    await user.type(box, 'tri thuc{Enter}');
    expect(screen.queryByText(employer.emp_name)).not.toBeInTheDocument();
    await user.clear(box);
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText(employer.emp_name)).toBeInTheDocument();
  });

  it('sắp xếp', async () => {
    const user = userEvent.setup();
    await open();
    const sort = screen.getByTitle('Sắp xếp');
    await user.selectOptions(sort, 'name');
    expect(names()[0]).toContain(employer.emp_name);
    await user.selectOptions(sort, 'oldest');
    await user.selectOptions(sort, 'jobs');
    expect(names()[0]).toContain(employer.emp_name);
  });

  it('xác thực doanh nghiệp', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(employer2.emp_name)).getByTitle('Xem chi tiết'));
    expect(await screen.findByText('Công ty chưa cập nhật phần giới thiệu.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Xác thực doanh nghiệp/ }));
    expect(await screen.findByText(`Đã xác thực doanh nghiệp ${employer2.emp_name}`)).toBeInTheDocument();
    expect(sentBody(fetchMock, 'employer/update_info')).toEqual({ email: employer2.email, is_verified: true });
  });

  it('hủy xác thực doanh nghiệp', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(employer.emp_name)).getByTitle('Xem chi tiết'));
    expect(screen.getByText(employer.description)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Hủy xác thực/ }));
    expect(await screen.findByText(`Đã hủy xác thực doanh nghiệp ${employer.emp_name}`)).toBeInTheDocument();
  });

  it('cập nhật lỗi → thông báo', async () => {
    const user = userEvent.setup();
    await open({ '/v1/employer/update_info': { status: false, error: 'Lỗi cập nhật' } });
    await user.click(within(rowOf(employer2.emp_name)).getByTitle('Xem chi tiết'));
    await user.click(screen.getByRole('button', { name: /Xác thực doanh nghiệp/ }));
    expect(await screen.findByText('Lỗi cập nhật')).toBeInTheDocument();
    await user.click(screen.getAllByTitle('Đóng')[0]);
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/admin/get_all_employers': { status: false, error: 'DB lỗi' } }));
    renderApp('/internal/admin/companies', { role: 'admin' });
    expect(await screen.findByText('Không tải được danh sách: DB lỗi')).toBeInTheDocument();
  });

  it('phân trang', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 16 }, (_, i) => ({
      ...employer, emp_id: `e-${i}`, emp_name: `Công ty ${i + 1}`, email: `c${i}@x.vn`,
      created_at: new Date(2026, 0, i + 1).toISOString()
    }));
    mockApi(apiRoutes({ '/v1/admin/get_all_employers': { status: true, employers: many } }));
    renderApp('/internal/admin/companies', { role: 'admin' });
    await screen.findByText('Công ty 16');
    await user.click(screen.getByRole('button', { name: '→' }));
    expect(screen.getByText('Công ty 11')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '←' }));
    await waitFor(() => expect(screen.getByText('Công ty 11')).toBeInTheDocument());
  });
});
