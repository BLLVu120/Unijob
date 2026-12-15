-- File lưu UTF-8: báo psql đọc đúng tiếng Việt (psql trên Windows mặc định WIN1252)
SET client_encoding = 'UTF8';

-- Dữ liệu mẫu cho môi trường phát triển (công ty, tin tuyển dụng, ứng viên, đơn ứng tuyển, đánh giá).
-- Tên công ty và người đều là hư cấu; email dùng đuôi @example.com.
-- Chạy lại nhiều lần không bị trùng (ON CONFLICT / NOT EXISTS).
--
-- Chạy (từ thư mục BE):
--   psql -h localhost -U unijob_user -d unijob_db -f scripts/seed.sql
--
-- Mật khẩu mọi tài khoản mẫu: Unijob@123
-- Tài khoản quản trị viên: admin@example.com

BEGIN;

/* ─── Nhà tuyển dụng ─────────────────────────────────────────── */

INSERT INTO employers
    (emp_name, address, website, email, password, phone_number, description,
     field, scope, representative_name, is_verified, score)
VALUES
    ('Công ty TNHH Cà Phê Mây Chiều', '45 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', 'https://maychieu.example.com',
     'tuyendung@maychieu.example.com', 'Unijob@123', '0901000001',
     'Chuỗi 12 quán cà phê specialty tại TP.HCM, môi trường trẻ trung, linh hoạt ca cho sinh viên.',
     'F&B', '50-100 nhân viên', 'Trần Minh Khoa', TRUE, 100),
    ('Nhà hàng Bếp Nhà Sen', '12 Hàng Bài, Hoàn Kiếm, Hà Nội', 'https://bepnhasen.example.com',
     'hr@bepnhasen.example.com', 'Unijob@123', '0901000002',
     'Nhà hàng món Việt truyền thống, phục vụ khách trong nước và quốc tế.',
     'F&B', '20-50 nhân viên', 'Nguyễn Thu Hà', TRUE, 95),
    ('Siêu thị Tiện Lợi Xanh', '88 Lê Văn Việt, TP. Thủ Đức, TP. Hồ Chí Minh', 'https://tienloixanh.example.com',
     'nhansu@tienloixanh.example.com', 'Unijob@123', '0901000003',
     'Hệ thống cửa hàng tiện lợi mở 24/7, ưu tiên tuyển sinh viên làm ca.',
     'Bán lẻ', '100-500 nhân viên', 'Lê Quốc Bảo', TRUE, 90),
    ('Trung tâm Gia sư Ánh Dương', '230 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'https://anhduong-edu.example.com',
     'lienhe@anhduong-edu.example.com', 'Unijob@123', '0901000004',
     'Kết nối gia sư sinh viên với phụ huynh, các môn Toán, Lý, Hóa, Tiếng Anh.',
     'Giáo dục', '10-20 nhân viên', 'Phạm Thị Lan', TRUE, 100),
    ('Công ty Cổ phần Phần mềm Lam Sơn', 'Tòa nhà Sông Đà, Cầu Giấy, Hà Nội', 'https://lamsonsoft.example.com',
     'careers@lamsonsoft.example.com', 'Unijob@123', '0901000005',
     'Phát triển phần mềm quản lý cho doanh nghiệp vừa và nhỏ, có chương trình thực tập cho sinh viên IT.',
     'Công nghệ thông tin', '50-100 nhân viên', 'Đỗ Văn Hùng', TRUE, 98),
    ('Agency Sáng Tạo Cầu Vồng', '15 Trần Quang Khải, Quận 1, TP. Hồ Chí Minh', 'https://cauvong.example.com',
     'jobs@cauvong.example.com', 'Unijob@123', '0901000006',
     'Agency marketing và thiết kế cho các thương hiệu tiêu dùng.',
     'Marketing', '20-50 nhân viên', 'Võ Ngọc Anh', TRUE, 92),
    ('Giao Nhận Nhanh Bắc Nam', '5 Phạm Hùng, Nam Từ Liêm, Hà Nội', NULL,
     'tuyendung@giaonhanbn.example.com', 'Unijob@123', '0901000007',
     'Dịch vụ giao hàng nội thành, nhận shipper bán thời gian.',
     'Vận chuyển', '100-500 nhân viên', 'Hoàng Đức Long', FALSE, 100),
    ('Văn phòng Luật Minh Tâm', '99 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội', NULL,
     'vanphong@minhtam.example.com', 'Unijob@123', '0901000008',
     'Văn phòng luật nhỏ, cần trợ lý hành chính part-time.',
     'Hành chính', 'Dưới 10 nhân viên', 'Bùi Thanh Tâm', FALSE, 100)
ON CONFLICT (email) DO NOTHING;

/* ─── Tin tuyển dụng ─────────────────────────────────────────── */

INSERT INTO jobs
    (employer_id, title, description, requirements, benefits, salary_min, salary_max, location,
     role, education_level, experience, num_slot, job_type, working_shifts, expiry_date, created_at)
SELECT e.emp_id, v.title, v.description, v.requirements, v.benefits, v.salary_min, v.salary_max, v.location,
       v.role, v.education_level, v.experience, v.num_slot, v.job_type, v.working_shifts,
       CURRENT_DATE + v.expires_in, NOW() - make_interval(hours => v.posted_hours_ago)
FROM (VALUES
    ('tuyendung@maychieu.example.com', 'Nhân viên pha chế (Barista) part-time',
     'Pha chế đồ uống theo công thức, giữ quầy bar sạch sẽ, tư vấn món cho khách.',
     'Sinh viên, nhanh nhẹn, giao tiếp tốt. Chưa có kinh nghiệm sẽ được đào tạo.',
     'Lương theo giờ + thưởng doanh số, đồ uống miễn phí trong ca, xếp ca linh hoạt.',
     3500000, 6000000, 'Quận 1, TP. Hồ Chí Minh', 'Nhân viên', 'Không yêu cầu', 0, 4, 'offline',
     'Ca sáng 7h-12h, ca chiều 12h-17h, ca tối 17h-22h', 30, 2),
    ('tuyendung@maychieu.example.com', 'Nhân viên phục vụ quán cà phê ca tối',
     'Order, mang đồ uống, dọn bàn và hỗ trợ thu ngân khi đông khách.',
     'Làm tối thiểu 4 ca/tuần, thái độ vui vẻ.',
     'Phụ cấp gửi xe, thưởng lễ Tết, môi trường trẻ.',
     3000000, 5000000, 'Quận 3, TP. Hồ Chí Minh', 'Nhân viên', 'Không yêu cầu', 0, 3, 'offline',
     'Ca tối 17h-22h30', 21, 20),
    ('hr@bepnhasen.example.com', 'Nhân viên phục vụ nhà hàng cuối tuần',
     'Đón khách, giới thiệu thực đơn, phục vụ món và thanh toán.',
     'Ngoại hình gọn gàng, biết tiếng Anh giao tiếp là lợi thế.',
     'Bao ăn ca, tip chia đều, được đào tạo kỹ năng phục vụ chuyên nghiệp.',
     2500000, 4500000, 'Hoàn Kiếm, Hà Nội', 'Nhân viên', 'THPT', 0, 5, 'offline',
     'Thứ 7 - Chủ nhật, 10h-14h và 17h-22h', 25, 30),
    ('hr@bepnhasen.example.com', 'Phụ bếp part-time',
     'Sơ chế nguyên liệu, hỗ trợ đầu bếp chính, vệ sinh khu bếp.',
     'Chịu được áp lực giờ cao điểm, ưu tiên có kinh nghiệm bếp.',
     'Bao ăn, học nghề từ đầu bếp chính.',
     4000000, 6500000, 'Hoàn Kiếm, Hà Nội', 'Nhân viên', 'Không yêu cầu', 1, 2, 'offline',
     'Ca chiều tối 15h-22h', 14, 50),
    ('nhansu@tienloixanh.example.com', 'Nhân viên bán hàng cửa hàng tiện lợi',
     'Thu ngân, sắp xếp hàng hóa, kiểm hàng nhập và giữ cửa hàng sạch sẽ.',
     'Trung thực, cẩn thận, có thể làm ca xoay.',
     'Lương 25.000đ/giờ, phụ cấp ca đêm, đóng BHXH khi làm đủ giờ.',
     4000000, 7000000, 'TP. Thủ Đức, TP. Hồ Chí Minh', 'Nhân viên', 'THPT', 0, 6, 'offline',
     'Ca 6h-14h, 14h-22h, 22h-6h', 45, 5),
    ('nhansu@tienloixanh.example.com', 'Thu ngân siêu thị ca sáng',
     'Tính tiền, xuất hóa đơn, hỗ trợ khách thanh toán qua ví điện tử.',
     'Thao tác máy tính cơ bản, cẩn thận với tiền mặt.',
     'Thưởng chuyên cần hằng tháng, giảm giá mua hàng cho nhân viên.',
     3500000, 5500000, 'Quận 7, TP. Hồ Chí Minh', 'Nhân viên', 'THPT', 0, 2, 'offline',
     'Ca sáng 6h-12h', 20, 72),
    ('lienhe@anhduong-edu.example.com', 'Gia sư Toán lớp 9 ôn thi vào 10',
     'Dạy kèm 1-1 tại nhà học sinh, bám sát đề thi vào lớp 10.',
     'Sinh viên năm 2 trở lên, điểm Toán đầu vào đại học từ 8.',
     'Học phí trả theo buổi, được hỗ trợ tài liệu và giáo án.',
     3000000, 5000000, 'Hải Châu, Đà Nẵng', 'Cộng tác viên', 'Đại học', 0, 3, 'offline',
     '3 buổi/tuần, 19h-21h', 40, 8),
    ('lienhe@anhduong-edu.example.com', 'Gia sư Tiếng Anh giao tiếp online',
     'Dạy tiếng Anh giao tiếp cho học sinh tiểu học qua Google Meet.',
     'IELTS 6.5 trở lên hoặc tương đương, phát âm chuẩn.',
     'Làm tại nhà, chủ động lịch dạy.',
     4000000, 8000000, 'Online / Từ xa', 'Cộng tác viên', 'Đại học', 0, 5, 'remote',
     'Tối các ngày trong tuần, tự chọn khung giờ', 60, 26),
    ('lienhe@anhduong-edu.example.com', 'Trợ giảng lớp luyện thi IELTS',
     'Hỗ trợ giáo viên chấm bài, kèm học viên yếu, điểm danh lớp.',
     'IELTS 7.0, ưu tiên sinh viên ngành ngôn ngữ Anh.',
     'Được học miễn phí các khóa nâng cao của trung tâm.',
     3500000, 5000000, 'Thanh Khê, Đà Nẵng', 'Thực tập sinh', 'Đại học', 0, 2, 'hybrid',
     'Tối thứ 2-4-6, 18h-21h', 18, 96),
    ('careers@lamsonsoft.example.com', 'Thực tập sinh Frontend Developer (ReactJS)',
     'Xây dựng giao diện web bằng ReactJS, làm việc cùng team sản phẩm.',
     'Nắm vững HTML, CSS, JavaScript; biết React là lợi thế lớn.',
     'Trợ cấp thực tập, mentor 1-1, cơ hội lên chính thức.',
     4000000, 7000000, 'Cầu Giấy, Hà Nội', 'Thực tập sinh', 'Đại học', 0, 3, 'hybrid',
     'Tối thiểu 4 buổi/tuần, giờ hành chính', 35, 4),
    ('careers@lamsonsoft.example.com', 'Thực tập sinh Backend Developer (Python)',
     'Phát triển API bằng FastAPI, viết test và tài liệu.',
     'Biết Python, SQL cơ bản; hiểu REST API.',
     'Trợ cấp thực tập, laptop làm việc, giờ giấc linh hoạt.',
     5000000, 8000000, 'Cầu Giấy, Hà Nội', 'Thực tập sinh', 'Đại học', 0, 2, 'hybrid',
     'Tối thiểu 3 buổi/tuần', 35, 4),
    ('careers@lamsonsoft.example.com', 'Tester phần mềm part-time',
     'Viết test case, kiểm thử thủ công các tính năng mới, báo lỗi trên Jira.',
     'Tỉ mỉ, logic tốt, biết cơ bản về web.',
     'Làm từ xa, được đào tạo kiểm thử tự động.',
     4000000, 6000000, 'Online / Từ xa', 'Cộng tác viên', 'Cao đẳng', 0, 2, 'remote',
     '20 giờ/tuần, tự sắp xếp', 28, 120),
    ('jobs@cauvong.example.com', 'Cộng tác viên viết Content Marketing',
     'Viết bài blog, caption mạng xã hội cho các thương hiệu khách hàng.',
     'Viết tiếng Việt tốt, có portfolio bài viết là lợi thế.',
     'Nhuận bút theo bài, làm online.',
     3000000, 7000000, 'Online / Từ xa', 'Cộng tác viên', 'Không yêu cầu', 0, 5, 'remote',
     'Linh hoạt, nhận bài theo tuần', 50, 10),
    ('jobs@cauvong.example.com', 'Thực tập sinh Thiết kế đồ họa',
     'Thiết kế banner, ấn phẩm social bằng Figma / Photoshop.',
     'Biết Figma hoặc Photoshop, có mắt thẩm mỹ, gửi kèm portfolio.',
     'Trợ cấp, được góp mặt trong các dự án thương hiệu lớn.',
     3500000, 5500000, 'Quận 1, TP. Hồ Chí Minh', 'Thực tập sinh', 'Cao đẳng', 0, 2, 'hybrid',
     'Thứ 2 - Thứ 6, 9h-17h (tối thiểu 3 ngày)', 30, 48),
    ('jobs@cauvong.example.com', 'Nhân viên Marketing quản lý fanpage',
     'Lên lịch đăng bài, trả lời tin nhắn, theo dõi chỉ số quảng cáo.',
     'Hiểu Facebook / TikTok, ưu tiên sinh viên ngành marketing.',
     'Thưởng theo KPI tương tác.',
     4000000, 6000000, 'Quận 1, TP. Hồ Chí Minh', 'Nhân viên', 'Cao đẳng', 0, 1, 'hybrid',
     'Ca chiều 13h-18h', 22, 60),
    ('tuyendung@giaonhanbn.example.com', 'Shipper giao hàng nội thành',
     'Nhận và giao đơn hàng trong nội thành Hà Nội bằng xe máy cá nhân.',
     'Có xe máy, bằng lái A1, điện thoại smartphone.',
     'Thu nhập theo đơn, thưởng giờ cao điểm, chủ động thời gian.',
     5000000, 10000000, 'Nam Từ Liêm, Hà Nội', 'Cộng tác viên', 'Không yêu cầu', 0, 10, 'offline',
     'Tự chọn ca, tối thiểu 4 giờ/ngày', 60, 3),
    ('vanphong@minhtam.example.com', 'Trợ lý hành chính văn phòng part-time',
     'Soạn thảo văn bản, lưu trữ hồ sơ, tiếp khách và nghe điện thoại.',
     'Thành thạo Word, Excel; ưu tiên sinh viên ngành luật.',
     'Môi trường chuyên nghiệp, được hướng dẫn nghiệp vụ pháp lý.',
     3500000, 5000000, 'Hoàn Kiếm, Hà Nội', 'Nhân viên', 'Cao đẳng', 0, 1, 'offline',
     'Sáng thứ 2 - thứ 6, 8h-12h', 15, 36),
    ('vanphong@minhtam.example.com', 'Lễ tân văn phòng ca chiều',
     'Đón tiếp khách, đặt lịch hẹn cho luật sư, sắp xếp phòng họp.',
     'Giao tiếp lịch sự, tác phong chuyên nghiệp.',
     'Phụ cấp ăn trưa, được tham gia đào tạo nội bộ.',
     3000000, 4500000, 'Hoàn Kiếm, Hà Nội', 'Nhân viên', 'THPT', 0, 1, 'offline',
     'Chiều thứ 2 - thứ 6, 13h30-17h30', 12, 84)
) AS v(emp_email, title, description, requirements, benefits, salary_min, salary_max, location,
       role, education_level, experience, num_slot, job_type, working_shifts, expires_in, posted_hours_ago)
JOIN employers e ON e.email = v.emp_email
ON CONFLICT (title) DO NOTHING;

/* ─── Ứng viên ───────────────────────────────────────────────── */

INSERT INTO candidates
    (full_name, dob, gender, email, phone_number, password, address, is_verified)
VALUES
    ('Nguyễn Văn An', '2004-03-12', 'Nam', 'an.nguyen@example.com', '0912000001', 'Unijob@123',
     'Quận Bình Thạnh, TP. Hồ Chí Minh', TRUE),
    ('Trần Thị Bích', '2003-07-25', 'Nữ', 'bich.tran@example.com', '0912000002', 'Unijob@123',
     'Quận Cầu Giấy, Hà Nội', TRUE),
    ('Lê Hoàng Châu', '2005-01-08', 'Nam', 'chau.le@example.com', '0912000003', 'Unijob@123',
     'Quận Hải Châu, Đà Nẵng', TRUE),
    ('Phạm Minh Duyên', '2004-11-30', 'Nữ', 'duyen.pham@example.com', '0912000004', 'Unijob@123',
     'TP. Thủ Đức, TP. Hồ Chí Minh', TRUE)
ON CONFLICT (email) DO NOTHING;

/* ─── Đơn ứng tuyển ──────────────────────────────────────────── */

INSERT INTO applications (job_id, candidate_id, cv_url, status, created_at)
SELECT j.job_id, c.candidate_id, v.cv_url, v.status, NOW() - make_interval(hours => v.hours_ago)
FROM (VALUES
    ('an.nguyen@example.com',    'Nhân viên pha chế (Barista) part-time',          '/cv/sample-an.pdf',    'interview', 30),
    ('an.nguyen@example.com',    'Thực tập sinh Backend Developer (Python)',       '/cv/sample-an.pdf',    'submitted', 3),
    ('bich.tran@example.com',    'Thực tập sinh Frontend Developer (ReactJS)',     '/cv/sample-bich.pdf',  'screening', 2),
    ('bich.tran@example.com',    'Nhân viên phục vụ nhà hàng cuối tuần',           '/cv/sample-bich.pdf',  'recruited', 26),
    ('chau.le@example.com',      'Gia sư Toán lớp 9 ôn thi vào 10',                '/cv/sample-chau.pdf',  'submitted', 6),
    ('duyen.pham@example.com',   'Nhân viên bán hàng cửa hàng tiện lợi',           '/cv/sample-duyen.pdf', 'rejected', 4),
    ('duyen.pham@example.com',   'Thực tập sinh Thiết kế đồ họa',                  '/cv/sample-duyen.pdf', 'screening', 40)
) AS v(cand_email, job_title, cv_url, status, hours_ago)
JOIN candidates c ON c.email = v.cand_email
JOIN jobs j ON j.title = v.job_title
WHERE NOT EXISTS (
    SELECT 1 FROM applications a WHERE a.job_id = j.job_id AND a.candidate_id = c.candidate_id
);

/* ─── Lịch phỏng vấn ─────────────────────────────────────────── */

INSERT INTO interviews (job_id, emp_id, candidate_id, time, duration)
SELECT j.job_id, j.employer_id, c.candidate_id, date_trunc('hour', NOW()) + INTERVAL '2 days 9 hours', 30
FROM jobs j
JOIN candidates c ON c.email = 'an.nguyen@example.com'
WHERE j.title = 'Nhân viên pha chế (Barista) part-time'
  AND NOT EXISTS (SELECT 1 FROM interviews i WHERE i.job_id = j.job_id AND i.candidate_id = c.candidate_id);

/* ─── Đánh giá nhà tuyển dụng ────────────────────────────────── */

INSERT INTO feedbacks (job_id, emp_id, candidate_id, rate, comment)
SELECT j.job_id, j.employer_id, c.candidate_id, v.rate, v.comment
FROM (VALUES
    ('bich.tran@example.com', 'Nhân viên phục vụ nhà hàng cuối tuần', 5,
     'Quản lý thân thiện, trả lương đúng hẹn, được bao ăn ca đầy đủ.'),
    ('an.nguyen@example.com', 'Nhân viên pha chế (Barista) part-time', 4,
     'Được đào tạo kỹ, xếp ca linh hoạt theo lịch học. Giờ cao điểm hơi đông.')
) AS v(cand_email, job_title, rate, comment)
JOIN candidates c ON c.email = v.cand_email
JOIN jobs j ON j.title = v.job_title
WHERE NOT EXISTS (
    SELECT 1 FROM feedbacks f WHERE f.job_id = j.job_id AND f.candidate_id = c.candidate_id
);

/* ─── Tài khoản quản trị viên ──────────────────────────────────── */
-- Mật khẩu Unijob@123, lưu dạng băm PBKDF2 (tạo bằng unijob.utils.password.hash_password)
INSERT INTO admins (full_name, email, password)
VALUES
    ('Quản trị viên', 'admin@example.com', 'pbkdf2_sha256$260000$b13655060cde804a96544a7335ff7b07$631028ea3458abbfaf9f248b3d09d974a54364af5a2a5251f3bbe87ff269f29b')
ON CONFLICT (email) DO NOTHING;

COMMIT;
