/*
 * Dữ liệu mẫu dùng chung cho test giao diện — cùng dạng với phản hồi của BE.
 */
const iso = (daysFromNow, hour = 9) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const day = (daysFromNow) => iso(daysFromNow).slice(0, 10);

export const IDS = {
  cand: 'c0000000-0000-0000-0000-000000000001',
  cand2: 'c0000000-0000-0000-0000-000000000002',
  emp: 'e0000000-0000-0000-0000-000000000001',
  emp2: 'e0000000-0000-0000-0000-000000000002',
  job: 'j0000000-0000-0000-0000-000000000001',
  job2: 'j0000000-0000-0000-0000-000000000002',
  job3: 'j0000000-0000-0000-0000-000000000003',
  admin: 'a0000000-0000-0000-0000-000000000001'
};

export const candidate = {
  candidate_id: IDS.cand, full_name: 'Nguyễn Văn An', dob: '2004-05-01', gender: 'Nam',
  email: 'an@student.vn', phone_number: '0901234567', password: 'Secret1!', address: 'Hà Nội',
  is_verified: true, is_locked: false, created_at: iso(-30), updated_at: iso(-2)
};

export const candidate2 = {
  ...candidate, candidate_id: IDS.cand2, full_name: 'Trần Thị Bình', email: 'binh@student.vn',
  phone_number: '0907654321', gender: 'Nữ', is_verified: false, is_locked: true
};

export const employer = {
  emp_id: IDS.emp, emp_name: 'Công ty Cà phê Sáng', address: 'Quận 1, TP.HCM', website: 'https://sang.vn',
  email: 'hr@sang.vn', password: 'Secret1!', phone_number: '0281234567',
  description: 'Chuỗi cà phê dành cho sinh viên.', field: 'F&B', scope: '50-100 nhân viên',
  representative_name: 'Lê Minh', is_verified: true, score: 100,
  created_at: iso(-60), updated_at: iso(-1)
};

export const employer2 = {
  ...employer, emp_id: IDS.emp2, emp_name: 'Nhà sách Tri Thức', email: 'hr@trithuc.vn', website: null,
  description: '', field: 'Bán lẻ', is_verified: false
};

export const job = {
  job_id: IDS.job, employer_id: IDS.emp, title: 'Nhân viên pha chế part-time',
  description: 'Pha chế đồ uống.\nPhục vụ khách.', requirements: 'Nhanh nhẹn', benefits: 'Thưởng lễ',
  salary_min: 25000, salary_max: 30000, location: 'TP.HCM', role: 'Pha chế', education_level: 'Đại học',
  experience: 0, num_slot: 3, job_type: 'offline', working_shifts: 'Sáng, Chiều', is_active: true,
  expiry_date: day(20), created_at: iso(-3), updated_at: iso(-3)
};

export const job2 = {
  ...job, job_id: IDS.job2, title: 'Gia sư Toán online', job_type: 'remote', location: 'Hà Nội',
  salary_min: null, salary_max: null, is_active: false, expiry_date: null, created_at: iso(-10)
};

export const job3 = {
  ...job, job_id: IDS.job3, employer_id: IDS.emp2, title: 'Nhân viên bán sách', job_type: 'hybrid',
  expiry_date: day(-1), created_at: iso(-1)
};

export const application = {
  application_id: 'ap000000-0000-0000-0000-000000000001', job_id: IDS.job, candidate_id: IDS.cand,
  cv_url: '/store/cv/an.pdf', status: 'submitted', created_at: iso(-2), updated_at: iso(-1)
};

export const applications = [
  application,
  { ...application, application_id: 'ap2', job_id: IDS.job2, status: 'interview', created_at: iso(-5) },
  { ...application, application_id: 'ap3', job_id: IDS.job3, status: 'recruited', created_at: iso(-8) },
  { ...application, application_id: 'ap4', job_id: IDS.job, candidate_id: IDS.cand2, status: 'rejected' }
];

export const interviews = [
  { interview_id: 'iv1', job_id: IDS.job, emp_id: IDS.emp, candidate_id: IDS.cand, time: iso(2, 10), duration: 30 },
  { interview_id: 'iv2', job_id: IDS.job2, emp_id: IDS.emp, candidate_id: IDS.cand, time: iso(-3, 14), duration: 60 },
  { interview_id: 'iv3', job_id: IDS.job, emp_id: IDS.emp, candidate_id: IDS.cand, time: new Date(Date.now() - 5 * 60000).toISOString(), duration: 60 }
];

export const messages = [
  { message_id: 'm1', sender_id: IDS.cand, receiver_id: IDS.emp, content: 'Chào anh chị', created_at: iso(-1, 8) },
  { message_id: 'm2', sender_id: IDS.emp, receiver_id: IDS.cand, content: 'Chào bạn', created_at: iso(0, 8) }
];

export const feedbacks = [
  { feedback_id: 'f1', job_id: IDS.job, emp_id: IDS.emp, candidate_id: IDS.cand, rate: 5, comment: 'Rất tốt', created_at: iso(-4) }
];

export const transactions = [
  { transaction_id: 't1', user_id: IDS.emp, amount: 199000, currency: 'VND', status: 'completed', provider_id: 'vnpay|1001|plan|basic', updated_at: iso(-5), created_at: iso(-5) },
  { transaction_id: 't2', user_id: IDS.emp, amount: 99000, currency: 'VND', status: 'pending', provider_id: 'vnpay|1002|renew|'+IDS.job, created_at: iso(-1) },
  { transaction_id: 't3', user_id: IDS.emp, amount: 499000, currency: 'VND', status: 'failed', provider_id: 'vnpay|1003|plan|professional', created_at: iso(-20) }
];

export const admin = { admin_id: IDS.admin, full_name: 'Quản trị', email: 'admin@unijob.vn' };

const byId = (list, key, url) => list.find(x => url.includes(encodeURIComponent(x[key]))) || null;

/* Phản hồi mặc định cho mọi API — dùng với mockApi(apiRoutes({ ...ghi đè })) */
export const apiRoutes = (overrides = {}) => ({
  '/v1/job/search': { status: true, jobs: [job, job3] },
  '/v1/job/get_by_id': (url) => ({ status: true, job: byId([job, job2, job3], 'job_id', url) || [] }),
  '/v1/job/get_by_emp_id': { status: true, jobs: [job, job2] },
  '/v1/admin/get_all_jobs': { status: true, jobs: [job, job2, job3] },
  '/v1/admin/get_all_employers': { status: true, employers: [employer, employer2] },
  '/v1/admin/get_all_candidates': { status: true, candidates: [candidate, candidate2] },
  '/v1/admin/get_all_applications': { status: true, applications },
  '/v1/admin/login': { status: true, admin },
  '/v1/candidate/get_by_email': { status: true, candidate },
  '/v1/candidate/get_by_id': (url) => ({ status: true, candidate: byId([candidate, candidate2], 'candidate_id', url) || [] }),
  '/v1/employer/get_by_email': { status: true, employer },
  '/v1/employer/get_by_id': (url) => {
    const e = byId([employer, employer2], 'emp_id', url);
    return e ? { status: true, employer: e } : { status: false, error: 'Employer not found' };
  },
  '/v1/application/get_by_candidate_id': { status: true, applications: applications.slice(0, 3) },
  '/v1/application/get_by_job_id': { status: true, applications: [applications[0], applications[3]] },
  '/v1/interview/get_by_candidate_id': { status: true, interviews },
  '/v1/interview/get_by_emp_id': { status: true, interviews },
  '/v1/message/get_conversation_by_id': { status: true, feedback: [messages[1]] },
  '/v1/message/get_messages_by_id': { status: true, messages },
  '/v1/feedback': { status: true, feedbacks },
  '/v1/transaction/get_transaction_by_id': { status: true, transactions },
  '/v1/payment/create_payment_link': { status: true, orderCode: 1001, checkoutUrl: 'https://pay.test/1001' },
  '/v1/payment/verify_return': { status: true, valid: true, paid: true, bankCode: 'NCB', transactionNo: '999', responseCode: '00' },
  ...overrides
});
