import { describe, it, expect } from 'vitest';
import { mockApi, sentBody, calledUrls } from '../test/mockApi';
import {
  getAllEmployers, setEmployerVerified, deleteCandidate, getAllCandidates,
  getCandidateById, getEmployerById, registerCandidate, registerEmployer,
  getPendingUser, sendOtp, verifyOtp, login, UnverifiedAccountError,
  saveSession, refreshSession, updateCandidateProfile, updateEmployerProfile
} from './authService';

const candidateForm = {
  fullName: ' An ', birthDate: '2004-01-01', gender: 'Nam', email: ' an@x.vn ',
  password: 'Secret1!', phone: ' 0901 ', address: ' HN '
};
const employerForm = {
  companyName: ' Cty A ', fullName: ' Bình ', email: ' hr@a.vn ', password: 'Secret1!',
  phone: ' 0902 ', address: ' HCM '
};

describe('danh sách cho admin', () => {
  it('getAllEmployers / getAllCandidates bỏ mật khẩu', async () => {
    mockApi({
      get_all_employers: { status: true, employers: [{ emp_id: 1, password: 'x' }] },
      get_all_candidates: { status: true, candidates: [{ candidate_id: 2, password: 'y' }] }
    });
    expect(await getAllEmployers()).toEqual([{ emp_id: 1 }]);
    expect(await getAllCandidates()).toEqual([{ candidate_id: 2 }]);
  });

  it('thiếu dữ liệu thì trả mảng rỗng', async () => {
    mockApi({});
    expect(await getAllEmployers()).toEqual([]);
    expect(await getAllCandidates()).toEqual([]);
  });

  it('setEmployerVerified / deleteCandidate gọi đúng API', async () => {
    const f = mockApi({});
    await setEmployerVerified('hr@a.vn', true);
    await deleteCandidate('a+b@x.vn');
    expect(sentBody(f, 'employer/update_info')).toEqual({ email: 'hr@a.vn', is_verified: true });
    expect(calledUrls(f)[1]).toContain('candidate/delete?email=a%2Bb%40x.vn');
    expect(f.mock.calls[1][1].method).toBe('DELETE');
  });
});

describe('lấy hồ sơ theo id', () => {
  it('tìm thấy thì bỏ mật khẩu', async () => {
    mockApi({
      'candidate/get_by_id': { status: true, candidate: { email: 'a@x.vn', password: 'p' } },
      'employer/get_by_id': { status: true, employer: { email: 'hr@a.vn', password: 'p' } }
    });
    expect(await getCandidateById('c1')).toEqual({ email: 'a@x.vn' });
    expect(await getEmployerById('e1')).toEqual({ email: 'hr@a.vn' });
  });

  it('không tìm thấy → null', async () => {
    mockApi({
      'candidate/get_by_id': { status: true, candidate: [] },
      'employer/get_by_id': { status: false, error: 'Employer not found' }
    });
    expect(await getCandidateById('c1')).toBeNull();
    expect(await getEmployerById('e1')).toBeNull();
  });

  it('employer trả status true nhưng rỗng → null', async () => {
    mockApi({ 'employer/get_by_id': { status: true, employer: [] } });
    expect(await getEmployerById('e1')).toBeNull();
  });
});

describe('đăng ký', () => {
  it('ứng viên: trim dữ liệu, lưu tài khoản chờ xác thực', async () => {
    const f = mockApi({});
    await registerCandidate(candidateForm);
    expect(sentBody(f, 'candidate/add')).toEqual({
      full_name: 'An', dob: '2004-01-01', gender: 'Nam', email: 'an@x.vn', password: 'Secret1!',
      phone_number: '0901', address: 'HN'
    });
    expect(getPendingUser()).toEqual({ email: 'an@x.vn', role: 'candidate', name: 'An' });
  });

  it.each([
    ['duplicate key value violates unique constraint "candidates_email_key"', 'Email đã được sử dụng'],
    ['duplicate key (phone_number)', 'Số điện thoại đã được sử dụng'],
    ['unique violation', 'Thông tin đã tồn tại trong hệ thống'],
    ['Lỗi khác', 'Lỗi khác']
  ])('lỗi BE "%s" → "%s"', async (error, expected) => {
    mockApi({ 'candidate/add': { status: false, error } });
    await expect(registerCandidate(candidateForm)).rejects.toThrow(expected);
    expect(getPendingUser()).toBeNull();
  });

  it('nhà tuyển dụng: trim dữ liệu, tạo tài khoản chờ xác thực', async () => {
    const f = mockApi({});
    await registerEmployer(employerForm);
    expect(sentBody(f, 'employer/add')).toEqual({
      emp_name: 'Cty A', representative_name: 'Bình', email: 'hr@a.vn', password: 'Secret1!',
      phone_number: '0902', address: 'HCM', is_verified: false
    });
    expect(getPendingUser()).toEqual({ email: 'hr@a.vn', role: 'employer', name: 'Cty A' });
  });

  it('nhà tuyển dụng trùng email', async () => {
    mockApi({ 'employer/add': { status: false, error: 'duplicate email' } });
    await expect(registerEmployer(employerForm)).rejects.toThrow('Email đã được sử dụng');
  });
});

describe('OTP', () => {
  it('sendOtp gửi email', async () => {
    const f = mockApi({});
    await sendOtp('a@x.vn');
    expect(sentBody(f, 'send_otp')).toEqual({ email: 'a@x.vn' });
  });

  it.each([
    ['candidate', 'candidate/update_info'],
    ['employer', 'employer/update_info']
  ])('verifyOtp (%s) kiểm tra OTP rồi đánh dấu đã xác thực', async (role, url) => {
    const f = mockApi({});
    await verifyOtp({ email: 'a@x.vn', role }, '123456');
    expect(sentBody(f, 'verify_otp')).toEqual({ email: 'a@x.vn', otp: '123456' });
    expect(sentBody(f, url)).toEqual({ email: 'a@x.vn', is_verified: true });
  });

  it('OTP sai thì không đánh dấu', async () => {
    const f = mockApi({ 'verify_otp': { status: false, error: 'OTP sai' } });
    await expect(verifyOtp({ email: 'a@x.vn', role: 'candidate' }, '1')).rejects.toThrow('OTP sai');
    expect(calledUrls(f).some(u => u.includes('update_info'))).toBe(false);
  });
});

describe('đăng nhập — các nhánh còn lại', () => {
  it('ứng viên chưa xác thực → UnverifiedAccountError + lưu tài khoản chờ', async () => {
    mockApi({
      'candidate/get_by_email': {
        status: true, candidate: { email: 'a@x.vn', password: 'p', full_name: 'An', is_verified: false }
      }
    });
    await expect(login('candidate', 'a@x.vn', 'p')).rejects.toBeInstanceOf(UnverifiedAccountError);
    expect(getPendingUser()).toEqual({ email: 'a@x.vn', role: 'candidate', name: 'An' });
  });

  it('không tìm thấy nhà tuyển dụng → sai email hoặc mật khẩu', async () => {
    mockApi({ 'employer/get_by_email': { status: false, error: 'Employer not found' } });
    await expect(login('employer', 'hr@a.vn', 'p')).rejects.toThrow('Sai email hoặc mật khẩu');
  });

  it('mất kết nối khi tìm nhà tuyển dụng → báo lỗi kết nối', async () => {
    mockApi({ 'employer/get_by_email': new TypeError('Failed to fetch') });
    await expect(login('employer', 'hr@a.vn', 'p')).rejects.toThrow(/Không kết nối/);
  });

  it('nhà tuyển dụng đăng nhập thành công', async () => {
    mockApi({
      'employer/get_by_email': { status: true, employer: { emp_id: 'e1', emp_name: 'Cty', email: 'hr@a.vn', password: 'p' } }
    });
    const user = await login('employer', ' hr@a.vn ', 'p');
    expect(user).toMatchObject({ id: 'e1', name: 'Cty', role: 'employer' });
  });
});

describe('cập nhật hồ sơ', () => {
  it('refreshSession không có phiên → null', async () => {
    expect(await refreshSession()).toBeNull();
  });

  it('refreshSession không tìm thấy hồ sơ → giữ phiên cũ', async () => {
    saveSession({ email: 'a@x.vn', role: 'candidate', name: 'An' });
    mockApi({ 'candidate/get_by_email': { status: true, candidate: [] } });
    expect(await refreshSession()).toEqual({ email: 'a@x.vn', role: 'candidate', name: 'An' });
  });

  it('ứng viên: gửi kèm email + is_verified hiện tại rồi tải lại', async () => {
    saveSession({ email: 'a@x.vn', role: 'candidate', is_verified: true });
    const f = mockApi({
      'candidate/get_by_email': { status: true, candidate: { candidate_id: 'c1', full_name: 'An Mới', email: 'a@x.vn' } }
    });
    const user = await updateCandidateProfile({ full_name: 'An Mới' });
    expect(sentBody(f, 'candidate/update_info')).toEqual({ full_name: 'An Mới', email: 'a@x.vn', is_verified: true });
    expect(user.name).toBe('An Mới');
  });

  it('nhà tuyển dụng gọi API employer', async () => {
    saveSession({ email: 'hr@a.vn', role: 'employer' });
    const f = mockApi({
      'employer/get_by_email': { status: true, employer: { emp_id: 'e1', emp_name: 'Cty B', email: 'hr@a.vn' } }
    });
    const user = await updateEmployerProfile({ emp_name: 'Cty B' });
    expect(sentBody(f, 'employer/update_info')).toEqual({ emp_name: 'Cty B', email: 'hr@a.vn', is_verified: false });
    expect(user.name).toBe('Cty B');
  });
});
