// Các service mỏng: gọi đúng API, đúng tham số, và xử lý khi BE không trả dữ liệu
import { describe, it, expect, vi } from 'vitest';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import { interviewService } from './interviewService';
import { applicationService, APPLICATION_STATUS } from './applicationService';
import { getConversations, getMessages, sendMessage } from './messageService';

describe('interviewService', () => {
  it('thêm lịch kèm interview_id mới, cập nhật và lấy danh sách', async () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'iv-1' });
    const fetch = mockApi({
      get_by_candidate_id: { interviews: [{ interview_id: 'a' }] },
      get_by_emp_id: {}
    });
    await interviewService.add({ job_id: 'j', duration: 30 });
    expect(sentBody(fetch, '/v1/interview/add')).toEqual({ interview_id: 'iv-1', job_id: 'j', duration: 30 });
    await interviewService.update({ interview_id: 'a', duration: 45 });
    expect(sentBody(fetch, '/v1/interview/update')).toEqual({ interview_id: 'a', duration: 45 });
    expect(await interviewService.getByCandidate('c 1')).toEqual([{ interview_id: 'a' }]);
    expect(await interviewService.getByEmployer('e1')).toEqual([]);
    expect(calledUrls(fetch).some(u => u.endsWith('/v1/interview/get_by_candidate_id?candidate_id=c%201'))).toBe(true);
  });
});

describe('applicationService', () => {
  it('có nhãn cho mọi trạng thái hồ sơ', () => {
    expect(Object.keys(APPLICATION_STATUS)).toEqual(['submitted', 'screening', 'interview', 'recruited', 'rejected', 'withdrawn']);
  });

  it('nộp hồ sơ, đổi trạng thái và lấy danh sách', async () => {
    const fetch = mockApi({
      get_by_job_id: { applications: [{ application_id: 'a1' }] },
      get_by_candidate_id: {},
      get_all_applications: { applications: [{ application_id: 'a2' }] }
    });
    await applicationService.addApplication({ job_id: 'j', candidate_id: 'c' });
    expect(sentBody(fetch, '/v1/application/add')).toEqual({ job_id: 'j', candidate_id: 'c' });
    await applicationService.updateStatus('a1', 'recruited');
    expect(sentBody(fetch, 'update_status')).toEqual({ application_id: 'a1', status: 'recruited' });
    expect(await applicationService.getByJobId('j')).toEqual([{ application_id: 'a1' }]);
    expect(await applicationService.getByCandidateId('c')).toEqual([]);
    expect(await applicationService.getAll()).toEqual([{ application_id: 'a2' }]);
    mockApi({ get_all_applications: {} });
    expect(await applicationService.getAll()).toEqual([]);
  });

  describe('uploadCV', () => {
    const file = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' });

    it('gửi multipart và đổi đường dẫn /src/store/cv → /cv', async () => {
      const fetch = mockApi({ 'upload_cv': { status: true, cv_url: '/src/store/cv/abc.pdf' } });
      const res = await applicationService.uploadCV(file);
      expect(res.cv_url).toBe('/cv/abc.pdf');
      expect(fetch.mock.calls[0][1].body.get('cv')).toBeInstanceOf(File);
    });

    it('BE trả đường dẫn ở khóa "path" hoặc không trả gì', async () => {
      mockApi({ 'upload_cv': { status: true, path: '/src/store/cv/x.pdf' } });
      expect((await applicationService.uploadCV(file)).cv_url).toBe('/cv/x.pdf');
      mockApi({ 'upload_cv': { status: true } });
      expect((await applicationService.uploadCV(file)).cv_url).toBe('');
    });

    it('báo lỗi từ BE (detail / error / mặc định) và lỗi mạng', async () => {
      mockApi({ 'upload_cv': { __status: 400, detail: 'Only PDF allowed' } });
      await expect(applicationService.uploadCV(file)).rejects.toThrow('Only PDF allowed');
      mockApi({ 'upload_cv': { status: false, error: 'File too large' } });
      await expect(applicationService.uploadCV(file)).rejects.toThrow('File too large');
      mockApi({ 'upload_cv': { __status: 500 } });
      await expect(applicationService.uploadCV(file)).rejects.toThrow('Upload CV thất bại');
      mockApi({ 'upload_cv': new TypeError('Failed to fetch') });
      await expect(applicationService.uploadCV(file)).rejects.toThrow('Không kết nối được máy chủ');
    });

    it('BE trả nội dung không phải JSON', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 502, text: () => Promise.resolve('<html>') })));
      await expect(applicationService.uploadCV(file)).rejects.toThrow('Upload CV thất bại');
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 502, text: () => Promise.resolve('') })));
      await expect(applicationService.uploadCV(file)).rejects.toThrow('Upload CV thất bại');
    });
  });
});

describe('messageService', () => {
  it('danh sách hội thoại đọc khóa "feedback" (hoặc "conversations")', async () => {
    mockApi({ get_conversation_by_id: { feedback: [{ message_id: 1 }] } });
    expect(await getConversations('u1')).toEqual([{ message_id: 1 }]);
    mockApi({ get_conversation_by_id: { conversations: [{ message_id: 2 }] } });
    expect(await getConversations('u1')).toEqual([{ message_id: 2 }]);
    mockApi({ get_conversation_by_id: {} });
    expect(await getConversations('u1')).toEqual([]);
  });

  it('tin nhắn sắp xếp cũ → mới; gửi tin đúng payload', async () => {
    const fetch = mockApi({ get_messages_by_id: { messages: [
      { content: 'sau', created_at: '2026-01-02' }, { content: 'trước', created_at: '2026-01-01' }
    ] } });
    expect((await getMessages('a', 'b')).map(m => m.content)).toEqual(['trước', 'sau']);
    expect(calledUrls(fetch)[0]).toContain('user1_id=a&user2_id=b');
    await sendMessage({ sender_id: 'a', receiver_id: 'b', content: 'hi' });
    expect(sentBody(fetch, 'add_message')).toEqual({ sender_id: 'a', receiver_id: 'b', content: 'hi' });
    mockApi({ get_messages_by_id: {} });
    expect(await getMessages('a', 'b')).toEqual([]);
  });
});
