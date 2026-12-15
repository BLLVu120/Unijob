import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody } from '../../test/mockApi';
import { apiRoutes, job, job2, job3, employer } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

let fetchMock;
const open = async (routes = {}) => {
  fetchMock = mockApi(apiRoutes(routes));
  renderApp('/internal/admin/job-approval', { role: 'admin' });
  await screen.findByText(job2.title);
};
const rowOf = (title) => screen.getByText(title).closest('tr');
const view = (user, title) => user.click(within(rowOf(title)).getByTitle('Xem chi tiết'));

describe('JobApproval', () => {
  it('hiện công ty dưới tiêu đề và hạn nộp hồ sơ', async () => {
    await open();
    expect(within(rowOf(job.title)).getByText(employer.emp_name)).toBeInTheDocument();
    expect(within(rowOf(job2.title)).getByText('Không thời hạn')).toBeInTheDocument();
  });

  it('lọc theo tab và từ khóa', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /^Từ chối/ }));
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    expect(screen.getByText(job2.title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));
    const box = screen.getByPlaceholderText(/Tìm kiếm theo tiêu đề/);
    await user.type(box, 'tri thuc{Enter}');
    expect(screen.getByText(job3.title)).toBeInTheDocument();
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    await user.clear(box);
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText(job.title)).toBeInTheDocument();
  });

  it('từ chối tin: nhập lý do, quay lại, xác nhận', async () => {
    const user = userEvent.setup();
    await open();
    await view(user, job.title);
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(screen.getByText('Lý do từ chối')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.queryByText('Lý do từ chối')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    await user.type(screen.getByPlaceholderText(/Nhập nội dung từ chối/), 'Sai thông tin');
    await user.click(screen.getByRole('button', { name: /Xác nhận từ chối/ }));
    expect(await screen.findByText(`Đã từ chối (ẩn) tin "${job.title}"`)).toBeInTheDocument();
    expect(sentBody(fetchMock, '/v1/job/update')).toEqual({ job_id: job.job_id, is_active: false });
  });

  it('duyệt lại tin đã ẩn', async () => {
    const user = userEvent.setup();
    await open();
    await view(user, job2.title);
    await user.click(screen.getByRole('button', { name: /Duyệt tin/ }));
    expect(await screen.findByText(`Đã duyệt tin "${job2.title}"`)).toBeInTheDocument();
  });

  it('cập nhật lỗi → thông báo; đóng hộp thoại', async () => {
    const user = userEvent.setup();
    await open({ '/v1/job/update': { status: false, error: 'Lỗi cập nhật' } });
    await view(user, job2.title);
    await user.click(screen.getByRole('button', { name: /Duyệt tin/ }));
    expect(await screen.findByText('Lỗi cập nhật')).toBeInTheDocument();
    await view(user, job.title);
    await user.click(screen.getAllByTitle('Đóng').at(-1));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Duyệt tin|^Từ chối$/ })).not.toBeInTheDocument());
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/admin/get_all_jobs': { status: false, error: 'DB lỗi' } }));
    renderApp('/internal/admin/job-approval', { role: 'admin' });
    expect(await screen.findByText('Không tải được danh sách tin: DB lỗi')).toBeInTheDocument();
  });

  it('phân trang', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 16 }, (_, i) => ({ ...job, job_id: `j-${i}`, title: `Tin ${i + 1}` }));
    mockApi(apiRoutes({ '/v1/admin/get_all_jobs': { status: true, jobs: many } }));
    renderApp('/internal/admin/job-approval', { role: 'admin' });
    await screen.findByText('Tin 1');
    await user.click(screen.getByRole('button', { name: '→' }));
    expect(screen.getByText('Tin 6')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '←' }));
    await waitFor(() => expect(screen.getByText('Tin 6')).toBeInTheDocument());
  });
});
