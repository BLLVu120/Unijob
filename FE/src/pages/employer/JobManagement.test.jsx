import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../../test/mockApi';
import { apiRoutes, job, job2, job3, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

const expired = { ...job3, employer_id: IDS.emp };
const manyJobs = Array.from({ length: 20 }, (_, i) => ({
  ...job, job_id: `j-${i}`, title: `Tin số ${i + 1}`, created_at: new Date(2026, 0, i + 1).toISOString()
}));

// Ô nhập nằm cùng khối với nhãn (form không dùng htmlFor)
const fieldOf = (label) => {
  const el = screen.getByText(label, { exact: false, selector: 'label' }).parentElement;
  return el.querySelector('input, textarea, select');
};

let fetchMock;
const open = async (routes = {}) => {
  fetchMock = mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: [job, job2, expired] }, ...routes }));
  renderApp('/employer/jobs', { role: 'employer' });
  await screen.findByText(job.title);
};

const rowOf = (title) => screen.getByText(title).closest('tr');

beforeEach(() => { fetchMock = null; });

describe('JobManagement — danh sách', () => {
  it('hiện thống kê và trạng thái từng tin', async () => {
    await open();
    expect(within(rowOf(job.title)).getByText('Đang hoạt động')).toBeInTheDocument();
    expect(within(rowOf(job2.title)).getByText('Tạm dừng')).toBeInTheDocument();
    expect(within(rowOf(job2.title)).getByText('Không thời hạn')).toBeInTheDocument();
    expect(within(rowOf(expired.title)).getByText('Hết hạn')).toBeInTheDocument();
  });

  it('lọc theo trạng thái và từ khóa', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /^Tạm dừng/ }));
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    expect(screen.getByText(job2.title)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Tất cả/ }));
    await user.type(screen.getByPlaceholderText('Tìm kiếm tin tuyển dụng'), 'gia su');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText(job2.title)).toBeInTheDocument();
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText('Tìm kiếm tin tuyển dụng'));
    await user.type(screen.getByPlaceholderText('Tìm kiếm tin tuyển dụng'), 'khong co');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText('Không có tin phù hợp với bộ lọc')).toBeInTheDocument();
  });

  it('lọc theo ngày đăng', async () => {
    const user = userEvent.setup();
    await open();
    fireEvent.change(screen.getByTitle('Lọc theo ngày đăng'), { target: { value: '2000-01-01' } });
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText('Không có tin phù hợp với bộ lọc')).toBeInTheDocument();
  });

  it('chưa có tin nào', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: [] } }));
    renderApp('/employer/jobs', { role: 'employer' });
    expect(await screen.findByText('Chưa có tin tuyển dụng nào')).toBeInTheDocument();
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: false, error: 'Mất kết nối DB' } }));
    renderApp('/employer/jobs', { role: 'employer' });
    expect(await screen.findByText(/Không tải được tin tuyển dụng: Mất kết nối DB/)).toBeInTheDocument();
  });

  it('phân trang 5 tin mỗi trang (4 trang)', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/job/get_by_emp_id': { status: true, jobs: manyJobs } }));
    renderApp('/employer/jobs', { role: 'employer' });
    await screen.findByText('Tin số 20');
    expect(screen.queryByText('Tin số 15')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '→' }));
    expect(screen.getByText('Tin số 15')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3' }));
    expect(screen.getByText('Tin số 10')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '←' }));
    expect(screen.getByText('Tin số 15')).toBeInTheDocument();
  });
});

describe('JobManagement — thao tác', () => {
  it('bật / tắt hiển thị tin', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(job.title)).getByTitle('Ẩn tin'));
    await waitFor(() => expect(sentBody(fetchMock, '/v1/job/update')).toEqual({ job_id: job.job_id, is_active: false }));
    expect(await within(rowOf(job.title)).findByText('Tạm dừng')).toBeInTheDocument();
  });

  it('tin hết hạn không bật / tắt được', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(expired.title)).getByTitle('Tin đã hết hạn'));
    expect(calledUrls(fetchMock).some(u => u.includes('/v1/job/update'))).toBe(false);
  });

  it('lỗi khi bật / tắt → thông báo', async () => {
    const user = userEvent.setup();
    await open({ '/v1/job/update': { status: false, error: 'Không cập nhật được' } });
    await user.click(within(rowOf(job.title)).getByTitle('Ẩn tin'));
    expect(await screen.findByText('Không cập nhật được')).toBeInTheDocument();
  });

  it('xem chi tiết tin', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(job.title)).getByTitle('Xem chi tiết'));
    expect(await screen.findByText('Pha chế đồ uống.')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Đóng' }).at(-1));
    expect(screen.queryByText('Pha chế đồ uống.')).not.toBeInTheDocument();
  });

  it('xóa tin', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(job.title)).getByTitle('Xóa'));
    expect(screen.getByText('Xác nhận xóa')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xóa tin' }));
    expect(await screen.findByText('Đã xóa tin tuyển dụng')).toBeInTheDocument();
    expect(calledUrls(fetchMock).some(u => u.includes(`/v1/job/delete?job_id=${job.job_id}`))).toBe(true);
  });

  it('xóa lỗi → thông báo lỗi', async () => {
    const user = userEvent.setup();
    await open({ '/v1/job/delete': { status: false, error: 'Job not found' } });
    await user.click(within(rowOf(job.title)).getByTitle('Xóa'));
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByText('Xác nhận xóa')).not.toBeInTheDocument();
    await user.click(within(rowOf(job.title)).getByTitle('Xóa'));
    await user.click(screen.getByRole('button', { name: 'Xóa tin' }));
    expect(await screen.findByText('Job not found')).toBeInTheDocument();
  });

  it('làm mới tin hết hạn → tạo thanh toán VNPay', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(rowOf(expired.title)).getByTitle('Làm mới'));
    expect(screen.getByText('Làm mới tin tuyển dụng')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận thanh toán' }));
    await waitFor(() => expect(sentBody(fetchMock, '/v1/transaction/add')).toMatchObject({
      user_id: IDS.emp, status: 'pending', provider_id: `vnpay|1001|renew|${expired.job_id}`
    }));
  });

  it('làm mới lỗi → hiện lỗi trong hộp thoại', async () => {
    const user = userEvent.setup();
    await open({ '/v1/payment/create_payment_link': { status: false, error: 'VNPay chưa cấu hình' } });
    await user.click(within(rowOf(expired.title)).getByTitle('Làm mới'));
    await user.click(screen.getByRole('button', { name: 'Xác nhận thanh toán' }));
    expect(await screen.findByText('VNPay chưa cấu hình')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByText('Làm mới tin tuyển dụng')).not.toBeInTheDocument();
  });
});

describe('JobManagement — form đăng / sửa tin', () => {
  const fillValid = async (user) => {
    await user.type(fieldOf('Tiêu đề tin tuyển dụng'), 'Phục vụ ca tối');
    await user.type(fieldOf('Phường/Xã'), 'Phường Bến Thành');
    await user.type(fieldOf('Số lượng cần tuyển'), '2');
    await user.type(fieldOf('Lương tối thiểu'), '25000');
    await user.type(fieldOf('Lương tối đa'), '30000');
    fireEvent.change(fieldOf('Hạn nộp hồ sơ'), { target: { value: '2099-01-01' } });
    await user.type(fieldOf('Mô tả công việc'), 'Phục vụ');
    await user.type(fieldOf('Yêu cầu ứng viên'), 'Vui vẻ');
    await user.type(fieldOf('Thời gian làm việc'), 'Tối');
    await user.type(fieldOf('Quyền lợi'), 'Bao cơm');
  };

  it('kiểm tra dữ liệu trước khi đăng', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /Tạo tin mới/ }));
    const submit = screen.getByRole('button', { name: 'Đăng tin' });

    await user.click(submit);
    expect(screen.getByText('Vui lòng nhập tiêu đề tin tuyển dụng')).toBeInTheDocument();
    await user.type(fieldOf('Tiêu đề tin tuyển dụng'), 'A');
    await user.click(submit);
    expect(screen.getByText('Số lượng cần tuyển phải từ 1 trở lên')).toBeInTheDocument();
    await user.type(fieldOf('Số lượng cần tuyển'), '1');
    await user.click(submit);
    expect(screen.getByText('Vui lòng nhập mức lương tối thiểu và tối đa')).toBeInTheDocument();
    await user.type(fieldOf('Lương tối thiểu'), '-5');
    await user.type(fieldOf('Lương tối đa'), '10');
    await user.click(submit);
    expect(screen.getByText('Mức lương không hợp lệ')).toBeInTheDocument();
    await user.clear(fieldOf('Lương tối thiểu'));
    await user.type(fieldOf('Lương tối thiểu'), '50');
    await user.click(submit);
    expect(screen.getByText('Lương tối thiểu không được lớn hơn lương tối đa')).toBeInTheDocument();
    await user.clear(fieldOf('Lương tối đa'));
    await user.type(fieldOf('Lương tối đa'), '100');
    await user.click(submit);
    expect(screen.getByText('Vui lòng chọn hạn nộp hồ sơ')).toBeInTheDocument();
    fireEvent.change(fieldOf('Hạn nộp hồ sơ'), { target: { value: '2000-01-01' } });
    await user.click(submit);
    expect(screen.getByText('Hạn nộp hồ sơ phải từ hôm nay trở đi')).toBeInTheDocument();
    fireEvent.change(fieldOf('Hạn nộp hồ sơ'), { target: { value: '2099-01-01' } });
    await user.click(submit);
    expect(screen.getByText(/Vui lòng nhập đầy đủ mô tả/)).toBeInTheDocument();
    expect(calledUrls(fetchMock).some(u => u.includes('/v1/job/add'))).toBe(false);
  });

  it('đăng tin mới', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: /Tạo tin mới/ }));
    await fillValid(user);
    await user.selectOptions(fieldOf('Tỉnh/Thành phố'), 'Hà Nội');
    await user.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(await screen.findByText('Đã đăng tin tuyển dụng')).toBeInTheDocument();
    expect(sentBody(fetchMock, '/v1/job/add')).toMatchObject({
      employer_id: IDS.emp, title: 'Phục vụ ca tối', location: 'Phường Bến Thành, Hà Nội',
      num_slot: 2, salary_min: 25000, salary_max: 30000, is_active: true
    });
  });

  it('tiêu đề trùng → thông báo dễ hiểu', async () => {
    const user = userEvent.setup();
    await open({ '/v1/job/add': { status: false, error: 'duplicate key value violates unique constraint' } });
    await user.click(screen.getByRole('button', { name: /Tạo tin mới/ }));
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(await screen.findByText('Tiêu đề này đã được sử dụng, vui lòng đặt tiêu đề khác')).toBeInTheDocument();
  });

  it('lỗi khác giữ nguyên thông báo; đóng form', async () => {
    const user = userEvent.setup();
    await open({ '/v1/job/add': { status: false, error: 'Lỗi máy chủ' } });
    await user.click(screen.getByRole('button', { name: /Tạo tin mới/ }));
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Đăng tin' }));
    expect(await screen.findByText('Lỗi máy chủ')).toBeInTheDocument();
    await user.click(screen.getByTitle('Đóng'));
    expect(screen.queryByText('Đăng tin tuyển dụng')).not.toBeInTheDocument();
  });

  it('sửa tin: điền sẵn dữ liệu và lưu', async () => {
    const user = userEvent.setup();
    const located = { ...job, location: 'Quận 3, TP. Hồ Chí Minh' };
    await open({ '/v1/job/get_by_emp_id': { status: true, jobs: [located, job2] } });
    await user.click(within(rowOf(job.title)).getByTitle('Sửa'));
    expect(screen.getByText('Sửa tin tuyển dụng')).toBeInTheDocument();
    expect(fieldOf('Tiêu đề tin tuyển dụng')).toHaveValue(job.title);
    expect(fieldOf('Phường/Xã')).toHaveValue('Quận 3');
    await user.clear(fieldOf('Tiêu đề tin tuyển dụng'));
    await user.type(fieldOf('Tiêu đề tin tuyển dụng'), 'Pha chế ca sáng');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã lưu thay đổi tin tuyển dụng')).toBeInTheDocument();
    expect(sentBody(fetchMock, '/v1/job/update')).toMatchObject({ job_id: job.job_id, title: 'Pha chế ca sáng', location: 'Quận 3, TP. Hồ Chí Minh' });
  });

  it('sửa tin thiếu dữ liệu (không có địa điểm / hạn)', async () => {
    const user = userEvent.setup();
    const bare = { job_id: 'bare', employer_id: IDS.emp, title: 'Tin trống', job_type: 'remote', created_at: job.created_at };
    await open({ '/v1/job/get_by_emp_id': { status: true, jobs: [job, bare] } });
    await user.click(within(rowOf('Tin trống')).getByTitle('Sửa'));
    expect(fieldOf('Phường/Xã')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByText('Sửa tin tuyển dụng')).not.toBeInTheDocument();
  });
});
