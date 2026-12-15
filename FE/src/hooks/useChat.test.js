import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { useChat, formatChatTime, formatMessageTime } from './useChat';

afterEach(() => vi.useRealTimers());
const noPeer = async () => ({});

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9, 12, 0, 0);
  return d.toISOString();
};

describe('định dạng thời gian', () => {
  it('rỗng → chuỗi rỗng', () => {
    expect(formatChatTime(null)).toBe('');
    expect(formatMessageTime('')).toBe('');
  });

  it('hôm nay → giờ', () => {
    expect(formatChatTime(daysAgo(0))).toMatch(/09:12/);
    expect(formatMessageTime(daysAgo(0))).toMatch(/^09:12$/);
  });

  it('hôm qua', () => {
    expect(formatChatTime(daysAgo(1))).toBe('Hôm qua');
    expect(formatMessageTime(daysAgo(1))).toMatch(/^Hôm qua, 09:12$/);
  });

  it('cũ hơn → ngày (+ giờ trong bong bóng)', () => {
    const old = '2025-11-21T09:12:00';
    expect(formatChatTime(old)).toBe(new Date(old).toLocaleDateString('vi-VN'));
    expect(formatMessageTime(old)).toMatch(/, 09:12$/);
  });
});

const conversationRows = [
  { sender_id: 'me', receiver_id: 'p1', content: 'Cũ', created_at: '2026-01-01T00:00:00Z' },
  { sender_id: 'p2', receiver_id: 'me', content: 'Mới', created_at: '2026-02-01T00:00:00Z' }
];

const routes = (extra = {}) => ({
  get_conversation_by_id: { status: true, feedback: conversationRows },
  get_messages_by_id: { status: true, messages: [{ message_id: 1, content: 'Mới' }] },
  ...extra
});

describe('useChat', () => {
  it('tải hội thoại, sắp xếp mới nhất, mở cuộc gần nhất và tải đối tác', async () => {
    mockApi(routes());
    const loadPeer = vi.fn(async (id) => ({ name: `Tên ${id}`, position: 'HR' }));
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.conversations).toEqual([
      { peerId: 'p2', lastMessage: 'Mới', lastAt: '2026-02-01T00:00:00Z', lastFromSelf: false },
      { peerId: 'p1', lastMessage: 'Cũ', lastAt: '2026-01-01T00:00:00Z', lastFromSelf: true }
    ]);
    expect(result.current.activePeerId).toBe('p2');
    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    await waitFor(() => expect(result.current.peers.p1).toEqual({ name: 'Tên p1', position: 'HR' }));
    expect(loadPeer).toHaveBeenCalledTimes(2);
  });

  it('không tải được đối tác → tên mặc định', async () => {
    mockApi(routes());
    const loadPeer = vi.fn(() => Promise.reject(new Error('x')));
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer }));
    await waitFor(() => expect(result.current.peers.p2).toEqual({ name: 'Người dùng', position: '' }));
  });

  it('initialPeerId chưa có tin nhắn → hiện "Bắt đầu cuộc trò chuyện" đầu danh sách', async () => {
    mockApi(routes());
    const { result } = renderHook(() =>
      useChat({ selfId: 'me', loadPeer: noPeer, initialPeerId: 'p9' })
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.activePeerId).toBe('p9');
    expect(result.current.conversations[0]).toEqual({ peerId: 'p9', lastMessage: 'Bắt đầu cuộc trò chuyện', lastAt: null });
    expect(result.current.conversations).toHaveLength(3);
  });

  it('chọn cuộc trò chuyện khác thì tải tin nhắn của đối tác đó', async () => {
    const f = mockApi(routes());
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.setActivePeerId('p1'));
    await waitFor(() => expect(calledUrls(f).some(u => u.includes('get_messages_by_id') && u.includes('p1'))).toBe(true));
  });

  it('gửi tin: trim nội dung, gửi rồi làm mới', async () => {
    const f = mockApi(routes());
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.activePeerId).toBe('p2'));

    let ok;
    await act(async () => { ok = await result.current.send('  Xin chào  '); });
    expect(ok).toBe(true);
    expect(sentBody(f, 'add_message')).toEqual({ sender_id: 'me', receiver_id: 'p2', content: 'Xin chào' });
    expect(result.current.sending).toBe(false);
  });

  it('tin rỗng thì không gửi', async () => {
    const f = mockApi(routes());
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.activePeerId).toBe('p2'));
    let ok;
    await act(async () => { ok = await result.current.send('   '); });
    expect(ok).toBe(false);
    expect(calledUrls(f).some(u => u.includes('add_message'))).toBe(false);
  });

  it('gửi lỗi → trả false và báo lỗi', async () => {
    mockApi(routes({ 'add_message': { status: false, error: 'Gửi thất bại' } }));
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.activePeerId).toBe('p2'));
    let ok;
    await act(async () => { ok = await result.current.send('Hi'); });
    expect(ok).toBe(false);
    expect(result.current.error).toBe('Gửi thất bại');
  });

  it('lỗi tải hội thoại / tin nhắn → error', async () => {
    mockApi(routes({ get_conversation_by_id: { status: false, error: 'Lỗi hội thoại' } }));
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.error).toBe('Lỗi hội thoại'));
    expect(result.current.loading).toBe(false);
  });

  it('lỗi tải tin nhắn → error', async () => {
    mockApi(routes({ get_messages_by_id: { status: false, error: 'Lỗi tin nhắn' } }));
    const { result } = renderHook(() =>
      useChat({ selfId: 'me', loadPeer: noPeer, initialPeerId: 'p1' })
    );
    await waitFor(() => expect(result.current.error).toBe('Lỗi tin nhắn'));
  });

  it('chưa đăng nhập (không có selfId) thì không gọi API', async () => {
    const f = mockApi(routes());
    const { result } = renderHook(() => useChat({ selfId: null, loadPeer: noPeer }));
    expect(result.current.conversations).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it('làm mới định kỳ mỗi 5 giây', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const f = mockApi(routes());
    const { result } = renderHook(() => useChat({ selfId: 'me', loadPeer: noPeer }));
    await waitFor(() => expect(result.current.activePeerId).toBe('p2'));
    const count = () => calledUrls(f).filter(u => u.includes('get_conversation_by_id')).length;
    const before = count();
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(count()).toBeGreaterThan(before);
  });
});
