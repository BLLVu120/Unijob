import { describe, it, expect, vi } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody, calledUrls } from '../../test/mockApi';
import { apiRoutes, application, job, job2, job3, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

let fetchMock;
const open = async (routes = {}, waitFor = job3.title) => {
  fetchMock = mockApi(apiRoutes(routes));
  renderApp('/candidate/applied-jobs', { role: 'candidate' });
  await screen.findByText(waitFor);
};
const cardOf = (title) => {
  let el = screen.getByText(title);
  while (el && !within(el).queryByRole('button', { name: /Chi tiết/ })) el = el.parentElement;
  return el;
};
const openDetail = async (user, title) => {
  await user.click(within(cardOf(title)).getByRole('button', { name: /Chi tiết/ }));
  return screen.findByTitle('Đóng');
};

describe('JobApplied — danh sách', () => {
  it('hiện hồ sơ theo nhóm trạng thái và lọc', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByText(job.title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Đã chấp nhận/ }));
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    expect(screen.getByText(job3.title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Đã từ chối/ }));
    expect(screen.getByText('Không có hồ sơ phù hợp')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Đang chờ/ }));
    expect(screen.getByText(job2.title)).toBeInTheDocument();
  });

  it('tìm theo từ khóa (nút và phím Enter)', async () => {
    const user = userEvent.setup();
    await open();
    const box = screen.getByPlaceholderText('Tìm kiếm công việc đã ứng tuyển');
    await user.type(box, 'gia su');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm/ }));
    expect(screen.getByText(job2.title)).toBeInTheDocument();
    expect(screen.queryByText(job.title)).not.toBeInTheDocument();
    await user.clear(box);
    await user.type(box, 'sach{Enter}');
    expect(screen.getByText(job3.title)).toBeInTheDocument();
  });

  it('chưa ứng tuyển → nút khám phá việc làm', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes({ '/v1/application/get_by_candidate_id': { status: true, applications: [] } }));
    renderApp('/candidate/applied-jobs', { role: 'candidate' });
    await user.click(await screen.findByRole('button', { name: 'Khám phá việc làm' }));
    expect(await screen.findByText(job.title)).toBeInTheDocument();
  });

  it('lỗi tải danh sách', async () => {
    mockApi(apiRoutes({ '/v1/application/get_by_candidate_id': { status: false, error: 'DB lỗi' } }));
    renderApp('/candidate/applied-jobs', { role: 'candidate' });
    expect(await screen.findByText('Không tải được danh sách')).toBeInTheDocument();
    expect(screen.getByText('DB lỗi')).toBeInTheDocument();
  });

  it('tin đã bị xóa vẫn hiện hồ sơ', async () => {
    mockApi(apiRoutes({
      '/v1/application/get_by_candidate_id': { status: true, applications: [{ ...application, job_id: 'xoa', status: 'withdrawn' }] }
    }));
    renderApp('/candidate/applied-jobs', { role: 'candidate' });
    expect(await screen.findByText('Tin tuyển dụng đã bị xóa')).toBeInTheDocument();
  });

  it('nhắn tin với nhà tuyển dụng', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(within(cardOf(job.title)).getByRole('button', { name: /Nhắn tin/ }));
    await waitFor(() => expect(calledUrls(fetchMock).some(u => u.includes('get_messages_by_id') && u.includes(IDS.emp))).toBe(true));
  });
});

describe('JobApplied — chi tiết hồ sơ', () => {
  it('hồ sơ đang phỏng vấn: tiến trình có lịch phỏng vấn', async () => {
    const user = userEvent.setup();
    await open();
    await openDetail(user, job2.title);
    expect(screen.getByText('Thời lượng dự kiến 60 phút')).toBeInTheDocument();
    expect(screen.getByText('Đang xem xét')).toBeInTheDocument();
    await user.click(screen.getByTitle('Đóng'));
    expect(screen.queryByText('Thời lượng dự kiến 60 phút')).not.toBeInTheDocument();
  });

  it('tải CV mở tab mới', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(window, 'open').mockImplementation(() => null);
    await open();
    await openDetail(user, job.title);
    await user.click(screen.getByRole('button', { name: /Tải xuống|Xem CV|Tải CV/ }));
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('an.pdf'), '_blank', 'noopener');
  });

  it('hồ sơ bị từ chối / đã rút', async () => {
    const user = userEvent.setup();
    await open({
      '/v1/application/get_by_candidate_id': {
        status: true,
        applications: [
          { ...application, status: 'rejected' },
          { ...application, application_id: 'w', job_id: job2.job_id, status: 'withdrawn' }
        ]
      },
      '/v1/admin/get_all_jobs': { status: true, jobs: [job, job2, job3] }
    }, job.title);
    await openDetail(user, job.title);
    expect(screen.getByText('Hồ sơ chưa phù hợp')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Đóng' }).at(-1));
    await openDetail(user, job2.title);
    expect(screen.getByText('Đã rút hồ sơ')).toBeInTheDocument();
  });

  it('hồ sơ được nhận: gửi đánh giá nhà tuyển dụng', async () => {
    const user = userEvent.setup();
    await open();
    await openDetail(user, job3.title);
    expect(screen.getByText('Hồ sơ của bạn đã được chấp nhận')).toBeInTheDocument();
    const sendBtn = await screen.findByRole('button', { name: /Gửi đánh giá/ });
    expect(sendBtn).toBeDisabled();
    await user.hover(screen.getByRole('button', { name: '3 sao' }));
    await user.click(screen.getByRole('button', { name: '4 sao' }));
    await user.type(screen.getByPlaceholderText(/Chia sẻ trải nghiệm/), 'Môi trường tốt');
    await user.click(sendBtn);
    expect(await screen.findByText('“Môi trường tốt”')).toBeInTheDocument();
    expect(screen.getByText('Tốt')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'add_feedback')).toMatchObject({ job_id: job3.job_id, emp_id: job3.employer_id, rate: 4, comment: 'Môi trường tốt' });
  });

  it('gửi đánh giá lỗi', async () => {
    const user = userEvent.setup();
    await open({ '/v1/feedback/add_feedback': { status: false, error: 'Bạn đã đánh giá rồi' } });
    await openDetail(user, job3.title);
    await user.click(await screen.findByRole('button', { name: '5 sao' }));
    await user.click(screen.getByRole('button', { name: /Gửi đánh giá/ }));
    expect(await screen.findByText('Bạn đã đánh giá rồi')).toBeInTheDocument();
  });

  it('đã đánh giá trước đó → hiện đánh giá cũ', async () => {
    const user = userEvent.setup();
    await open({
      '/v1/feedback': { status: true, feedbacks: [{ feedback_id: 'f', job_id: job3.job_id, candidate_id: IDS.cand, rate: 5, comment: '', created_at: job3.created_at }] }
    });
    await openDetail(user, job3.title);
    expect(await screen.findByText('Tuyệt vời')).toBeInTheDocument();
    expect(screen.getByText(/Đã gửi/)).toBeInTheDocument();
  });

  it('không tải được đánh giá → vẫn cho đánh giá', async () => {
    const user = userEvent.setup();
    await open({ '/v1/feedback': { status: false, error: 'x' } });
    await openDetail(user, job3.title);
    expect(await screen.findByRole('button', { name: /Gửi đánh giá/ })).toBeInTheDocument();
  });
});
