import { describe, it, expect } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, sentBody } from '../test/mockApi';
import { apiRoutes, candidate, employer, messages, IDS } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

/* ─── Chat ──────────────────────────────────────────────────── */
describe.each([
  ['ứng viên', 'candidate', '/candidate/messages', IDS.cand, IDS.emp, employer.emp_name],
  ['nhà tuyển dụng', 'employer', '/employer/messages', IDS.emp, IDS.cand, candidate.full_name]
])('Chat (%s)', (_, role, path, selfId, peerId, peerName) => {
  const routes = () => apiRoutes({
    '/v1/message/get_conversation_by_id': { status: true, feedback: [{ ...messages[0], sender_id: selfId, receiver_id: peerId }] },
    '/v1/message/get_messages_by_id': {
      status: true,
      messages: [
        { ...messages[0], sender_id: selfId, receiver_id: peerId },
        { ...messages[1], sender_id: peerId, receiver_id: selfId }
      ]
    }
  });

  it('mở cuộc trò chuyện gần nhất, gửi tin bằng nút và Enter', async () => {
    const user = userEvent.setup();
    const f = mockApi(routes());
    renderApp(path, { role });
    expect((await screen.findAllByText(peerName)).length).toBeGreaterThan(0);
    expect(await screen.findByText('Chào bạn')).toBeInTheDocument();
    expect(screen.getByText(`Bạn: ${messages[0].content}`)).toBeInTheDocument();

    const box = screen.getByPlaceholderText('Nhập tin nhắn...');
    await user.type(box, 'Xin chào');
    await user.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
    await waitFor(() => expect(sentBody(f, 'add_message')).toEqual({ sender_id: selfId, receiver_id: peerId, content: 'Xin chào' }));
    await waitFor(() => expect(box).toHaveValue(''));

    await user.type(box, 'Dòng 2{Enter}');
    await waitFor(() => expect(sentBody(f, 'add_message', 1)).toMatchObject({ content: 'Dòng 2' }));
  });

  it('tìm cuộc trò chuyện, chọn cuộc trò chuyện', async () => {
    const user = userEvent.setup();
    mockApi(routes());
    renderApp(path, { role });
    await screen.findAllByText(peerName);
    const search = screen.getByPlaceholderText('Tìm kiếm cuộc trò chuyện');
    await user.type(search, 'khong ai');
    expect(screen.queryByText(`Bạn: ${messages[0].content}`)).not.toBeInTheDocument();
    await user.clear(search);
    await user.click(screen.getByText(`Bạn: ${messages[0].content}`));
  });

  it('chưa có cuộc trò chuyện', async () => {
    mockApi(apiRoutes({ '/v1/message/get_conversation_by_id': { status: true, feedback: [] } }));
    renderApp(path, { role });
    expect(await screen.findByText('Chưa có cuộc trò chuyện')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Chọn một cuộc trò chuyện để nhắn tin')).toBeInTheDocument();
  });

  it('?with= mở cuộc trò chuyện mới chưa có tin', async () => {
    mockApi(apiRoutes({
      '/v1/message/get_conversation_by_id': { status: true, feedback: [] },
      '/v1/message/get_messages_by_id': { status: true, messages: [] }
    }));
    renderApp(`${path}?with=${peerId}`, { role });
    expect(await screen.findByText('Bắt đầu cuộc trò chuyện')).toBeInTheDocument();
    expect(await screen.findByText('Chưa có tin nhắn')).toBeInTheDocument();
  });

  it('không tải được thông tin đối tác → tên mặc định', async () => {
    mockApi({
      ...routes(),
      '/v1/employer/get_by_id': { status: false, error: 'x' },
      '/v1/candidate/get_by_id': { status: false, error: 'x' },
      '/v1/application/get_by_candidate_id': { status: false, error: 'x' },
      '/v1/job/get_by_emp_id': { status: false, error: 'x' }
    });
    renderApp(path, { role });
    expect(await screen.findByText('Chào bạn')).toBeInTheDocument();
  });
});

/* ─── Thanh điều hướng ──────────────────────────────────────── */
describe('Navbar', () => {
  it('khách: nút đăng nhập / đăng ký', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/company');
    await user.click(screen.getAllByRole('button', { name: 'Đăng ký' })[0]);
    expect(await screen.findByPlaceholderText('Nhập họ tên')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Đăng nhập' })[0]);
    expect(await screen.findByPlaceholderText('Mật khẩu')).toBeInTheDocument();
  });

  it('ứng viên: menu tài khoản, chuyển trang, bấm ra ngoài để đóng, đăng xuất', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/', { role: 'candidate' });
    const avatar = screen.getAllByText(candidate.full_name)[0];
    await user.click(avatar);
    const item = screen.getAllByText('Việc đã ứng tuyển').at(-1);
    fireEvent.mouseEnter(item.parentElement);
    fireEvent.mouseLeave(item.parentElement);
    await user.click(item);
    expect(await screen.findByText('Theo dõi trạng thái các công việc bạn đã ứng tuyển')).toBeInTheDocument();

    await user.click(screen.getAllByText(candidate.full_name)[0]);
    fireEvent.mouseDown(document.body);
    await waitFor(() => expect(screen.queryByText(/Đăng xuất/)).toBeNull());

    await user.click(screen.getAllByText(candidate.full_name)[0]);
    const logout = screen.getByText(/Đăng xuất/);
    fireEvent.mouseEnter(logout);
    fireEvent.mouseLeave(logout);
    await user.click(logout);
    expect(await screen.findAllByRole('button', { name: 'Đăng nhập' })).not.toHaveLength(0);
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('thanh bên ứng viên: chuyển trang, hover', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/candidate/profile', { role: 'candidate' });
    const links = await screen.findAllByText('Việc đã lưu');
    const side = links.at(-1);
    fireEvent.mouseEnter(side);
    fireEvent.mouseLeave(side);
    await user.click(side);
    expect(await screen.findByText('Những công việc bạn quan tâm, sẵn sàng để ứng tuyển')).toBeInTheDocument();
  });

  it('thanh bên quản trị: hover, chuyển trang, đăng xuất', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/internal/admin/users', { role: 'admin' });
    const item = (await screen.findAllByText('Doanh nghiệp'))[0];
    fireEvent.mouseEnter(item);
    fireEvent.mouseLeave(item);
    await user.click(item);
    expect(await screen.findByText('Quản lý và xác thực các doanh nghiệp trên Unijob')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đăng xuất/ }));
    expect(await screen.findByPlaceholderText('Mật khẩu')).toBeInTheDocument();
  });
});
