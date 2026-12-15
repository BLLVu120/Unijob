import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  toSessionUser, saveSession, getCurrentUser, logout, login, refreshSession,
  setPendingUser, getPendingUser, clearPendingUser, changePassword, loginAdmin,
  setCandidateLocked
} from './authService';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

// Giả lập BE: trả JSON theo URL được gọi
const mockApi = (routes) => {
  const fn = vi.fn((url) => {
    const key = Object.keys(routes).find(k => url.includes(k));
    const body = key ? routes[key] : { status: true };
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
};

describe('toSessionUser', () => {
  it('ứng viên: bỏ mật khẩu, gắn id / name / role', () => {
    const user = toSessionUser({ candidate_id: 3, full_name: 'Trần Thu Hà', email: 'a@x.vn', password: 'secret' }, 'candidate');
    expect(user).not.toHaveProperty('password');
    expect(user).toMatchObject({ id: 3, name: 'Trần Thu Hà', role: 'candidate', roleName: 'Ứng viên' });
  });
  it('nhà tuyển dụng: dùng emp_id / emp_name', () => {
    const user = toSessionUser({ emp_id: 9, emp_name: 'Unijob Studio', password: 'x' }, 'employer');
    expect(user).not.toHaveProperty('password');
    expect(user).toMatchObject({ id: 9, name: 'Unijob Studio', role: 'employer', roleName: 'Nhà tuyển dụng' });
  });
});

describe('phiên đăng nhập', () => {
  it('lưu, đọc và đăng xuất', () => {
    expect(getCurrentUser()).toBeNull();
    saveSession({ id: 1, role: 'candidate' });
    expect(getCurrentUser()).toEqual({ id: 1, role: 'candidate' });
    logout();
    expect(getCurrentUser()).toBeNull();
  });
  it('ghi nhớ đăng nhập → localStorage', () => {
    saveSession({ id: 1 }, true);
    expect(localStorage.getItem('user')).not.toBeNull();
    expect(sessionStorage.getItem('user')).toBeNull();
  });
  it('không ghi nhớ → sessionStorage, cập nhật phiên vẫn giữ nơi lưu', () => {
    saveSession({ id: 1 }, false);
    saveSession({ id: 1, name: 'A' });
    expect(localStorage.getItem('user')).toBeNull();
    expect(getCurrentUser()).toEqual({ id: 1, name: 'A' });
    logout();
    expect(getCurrentUser()).toBeNull();
  });
  it('dữ liệu hỏng thì coi như chưa đăng nhập', () => {
    localStorage.setItem('user', '{hỏng');
    expect(getCurrentUser()).toBeNull();
  });
});

describe('ghi nhớ đăng nhập', () => {
  const candidate = { email: 'a@x.vn', candidate_id: 2, full_name: 'B', password: 'secret', is_verified: true };

  it('login có ghi nhớ → localStorage, không lưu mật khẩu', async () => {
    mockApi({ '/v1/candidate/get_by_email': { candidate } });
    await login('candidate', 'a@x.vn', 'secret', true);
    expect(JSON.parse(localStorage.getItem('user'))).toMatchObject({ id: 2, role: 'candidate' });
    expect(localStorage.getItem('user')).not.toContain('secret');
    expect(sessionStorage.getItem('user')).toBeNull();
  });

  it('login không ghi nhớ → sessionStorage', async () => {
    mockApi({ '/v1/candidate/get_by_email': { candidate } });
    await login('candidate', 'a@x.vn', 'secret', false);
    expect(JSON.parse(sessionStorage.getItem('user'))).toMatchObject({ id: 2, role: 'candidate' });
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('login mặc định là ghi nhớ', async () => {
    mockApi({ '/v1/candidate/get_by_email': { candidate } });
    await login('candidate', 'a@x.vn', 'secret');
    expect(localStorage.getItem('user')).not.toBeNull();
  });

  it('login không ghi nhớ xoá phiên ghi nhớ cũ', async () => {
    saveSession({ id: 99, role: 'employer' }, true);
    mockApi({ '/v1/candidate/get_by_email': { candidate } });
    await login('candidate', 'a@x.vn', 'secret', false);
    expect(localStorage.getItem('user')).toBeNull();
    expect(getCurrentUser()).toMatchObject({ id: 2 });
  });

  it('sai mật khẩu thì không lưu phiên ở đâu cả', async () => {
    mockApi({ '/v1/candidate/get_by_email': { candidate } });
    await expect(login('candidate', 'a@x.vn', 'wrong', false)).rejects.toThrow('Sai email hoặc mật khẩu');
    expect(localStorage.getItem('user')).toBeNull();
    expect(sessionStorage.getItem('user')).toBeNull();
  });

  it('refreshSession giữ phiên không ghi nhớ trong sessionStorage', async () => {
    saveSession({ email: 'a@x.vn', role: 'candidate', id: 2, name: 'B' }, false);
    mockApi({ '/v1/candidate/get_by_email': { candidate: { ...candidate, full_name: 'Tên mới' } } });
    const user = await refreshSession();
    expect(user.name).toBe('Tên mới');
    expect(JSON.parse(sessionStorage.getItem('user')).name).toBe('Tên mới');
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('refreshSession giữ phiên ghi nhớ trong localStorage', async () => {
    saveSession({ email: 'a@x.vn', role: 'candidate', id: 2, name: 'B' }, true);
    mockApi({ '/v1/candidate/get_by_email': { candidate: { ...candidate, full_name: 'Tên mới' } } });
    await refreshSession();
    expect(JSON.parse(localStorage.getItem('user')).name).toBe('Tên mới');
    expect(sessionStorage.getItem('user')).toBeNull();
  });
});

describe('tài khoản chờ xác thực email', () => {
  it('lưu, đọc và xoá', () => {
    expect(getPendingUser()).toBeNull();
    setPendingUser({ email: 'a@x.vn', role: 'candidate' });
    expect(getPendingUser()).toEqual({ email: 'a@x.vn', role: 'candidate' });
    clearPendingUser();
    expect(getPendingUser()).toBeNull();
  });
});

describe('changePassword', () => {
  it('sai mật khẩu hiện tại thì báo lỗi và không cập nhật', async () => {
    saveSession({ email: 'hr@x.vn', role: 'employer' });
    const fetch = mockApi({ '/v1/employer/get_by_email': { employer: { email: 'hr@x.vn', password: 'old' } } });
    await expect(changePassword('wrong', 'New@1234')).rejects.toThrow('Mật khẩu hiện tại không đúng');
    expect(fetch.mock.calls.some(([url]) => url.includes('update_info'))).toBe(false);
  });

  it('nhà tuyển dụng đổi mật khẩu gọi đúng API employer', async () => {
    saveSession({ email: 'hr@x.vn', role: 'employer' });
    const fetch = mockApi({
      '/v1/employer/get_by_email': { employer: { email: 'hr@x.vn', emp_id: 1, emp_name: 'A', password: 'old' } },
      '/v1/employer/update_info': { status: true }
    });
    await changePassword('old', 'New@1234');
    const update = fetch.mock.calls.find(([url]) => url.includes('/v1/employer/update_info'));
    expect(update).toBeTruthy();
    expect(JSON.parse(update[1].body)).toMatchObject({ email: 'hr@x.vn', password: 'New@1234' });
  });

  it('ứng viên đổi mật khẩu gọi API candidate', async () => {
    saveSession({ email: 'a@x.vn', role: 'candidate' });
    const fetch = mockApi({
      '/v1/candidate/get_by_email': { candidate: { email: 'a@x.vn', candidate_id: 2, full_name: 'B', password: 'old' } }
    });
    await changePassword('old', 'New@1234');
    expect(fetch.mock.calls.some(([url]) => url.includes('/v1/candidate/update_info'))).toBe(true);
  });
});

describe('loginAdmin (quản trị viên)', () => {
  const admin = { admin_id: 'a1', full_name: 'Quản trị viên', email: 'admin@example.com' };

  it('gửi email / mật khẩu lên BE và lưu phiên vai trò admin', async () => {
    const fetch = mockApi({ '/v1/admin/login': { status: true, admin } });
    const user = await loginAdmin(' admin@example.com ', 'Unijob@123', true);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain('/v1/admin/login');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ email: 'admin@example.com', password: 'Unijob@123' });
    expect(user).toMatchObject({ id: 'a1', name: 'Quản trị viên', role: 'admin', roleName: 'Quản trị viên' });
    expect(JSON.parse(localStorage.getItem('user'))).toMatchObject({ id: 'a1', role: 'admin' });
  });

  it('BE báo sai mật khẩu → ném lỗi, không lưu phiên', async () => {
    mockApi({ '/v1/admin/login': { status: false, error: 'Sai email hoặc mật khẩu' } });
    await expect(loginAdmin('x@example.com', 'sai')).rejects.toThrow('Sai email hoặc mật khẩu');
    expect(getCurrentUser()).toBeNull();
  });
});

describe('khóa tài khoản ứng viên', () => {
  it('tài khoản bị khóa thì không đăng nhập được, không lưu phiên', async () => {
    mockApi({
      '/v1/candidate/get_by_email': {
        status: true,
        candidate: { candidate_id: 'c1', full_name: 'An', email: 'an@x.vn', password: 'pw', is_verified: true, is_locked: true }
      }
    });
    await expect(login('candidate', 'an@x.vn', 'pw')).rejects.toThrow('bị khóa');
    expect(getCurrentUser()).toBeNull();
  });

  it('setCandidateLocked gửi candidate_id + locked lên API admin', async () => {
    const fetch = mockApi({ '/v1/admin/lock_candidate': { status: true } });
    await setCandidateLocked('c1', true);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain('/v1/admin/lock_candidate');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ candidate_id: 'c1', locked: true });
  });
});
