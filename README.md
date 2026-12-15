# Unijob

Nền tảng web kết nối sinh viên với các nhà tuyển dụng đã được xác minh, kèm công cụ kiểm duyệt và quản trị.

> Dự án nhóm (EXE201). Toàn bộ lịch sử commit từ repository gốc của nhóm vẫn được giữ nguyên.

## Cấu trúc repository

```
BE/                 REST API FastAPI + PostgreSQL
FE/                 Web app React + Vite (ứng viên, nhà tuyển dụng, quản trị viên)
```

## Công nghệ sử dụng

- **Frontend:** React, Vite, React Router, REST API
- **Backend:** Python, FastAPI, SQLAlchemy, PostgreSQL, Docker Compose (tùy chọn)
- **Tích hợp:** SendGrid (gửi OTP qua email), VNPay Sandbox (thanh toán)

## Bắt đầu

### Backend

Yêu cầu: Python 3.10+ và PostgreSQL 13+. Có thể chọn một trong hai cách chạy PostgreSQL: cài thẳng vào máy, hoặc dùng Docker.

```bash
cd BE
cp .env.example .env              # sau đó điền các giá trị (xem bên dưới)
python -m venv .venv
.venv/Scripts/activate            # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -e ".[dev]"           # cài package unijob (src/unijob) kèm pytest, ruff
```

**Cách 1: PostgreSQL cài trên máy (không cần Docker).**
Cài PostgreSQL từ https://www.postgresql.org/download/. Bản cài cho Windows đã có sẵn extension `unaccent`.
Trong `BE/.env`, đặt `DB_USER` và `DB_PASSWORD` là tài khoản đã tạo lúc cài (thường là `postgres`), rồi chạy:

```bash
python scripts/init_db.py --seed  # tạo database, bảng và dữ liệu mẫu
```

Bỏ `--seed` nếu không cần dữ liệu mẫu. Chạy lại nhiều lần cũng không sao.

**Cách 2: Docker.**
Đặt `DB_PASSWORD=unijob_password` trong `BE/.env`, rồi chạy:

```bash
docker compose up -d              # PostgreSQL :5432, pgAdmin :5050, tự tạo bảng
python scripts/init_db.py --seed  # tùy chọn: nạp dữ liệu mẫu
```

Sau đó chạy API:

```bash
python -m uvicorn unijob.api.main:app --port 8000
```

Tài liệu API: http://localhost:8000/docs

**Tài khoản quản trị viên** nằm trong bảng `admins` (mật khẩu lưu dạng băm), đăng nhập qua `POST /v1/admin/login`.
Quản trị viên quản lý người dùng, doanh nghiệp và duyệt tin tuyển dụng.
Dữ liệu mẫu (`--seed`) có sẵn `admin@example.com`, mật khẩu `Unijob@123`. Tạo tài khoản mới:

```bash
python scripts/create_admin.py --email ten@congty.vn --name "Họ tên"
```

> Nếu cổng 5432 đã bị chiếm (ví dụ máy đã cài PostgreSQL mà vẫn muốn dùng Docker), đặt `DB_PORT=5433` trong `BE/.env`.
> Cả Docker Compose và API đều đọc giá trị này.

### Frontend

Yêu cầu: Node.js 20+.

```bash
cd FE
cp .env.example .env.local        # trỏ app tới backend chạy local
npm install
npm run dev
```

App: http://localhost:5173

### Test & lint

```bash
# Frontend: test (Vitest + Testing Library) + ESLint
cd FE
npm test
npm run test:coverage   # kèm báo cáo độ phủ (FE/coverage/index.html), lỗi nếu < 80%
npm run lint

# Backend: unit + integration test (pytest) + ruff (PEP 8)
cd BE
python -m pytest
python -m pytest --cov  # kèm báo cáo độ phủ, lỗi nếu < 80%
python -m ruff check src tests scripts
```

Về test:

- **FE**: test service / hook / utils nằm cạnh file gốc (`*.test.js`). Test giao diện (`*.test.jsx`) render cả ứng dụng qua `src/test/renderApp.jsx`, giả lập BE bằng `src/test/mockApi.js` với dữ liệu mẫu trong `src/test/fixtures.js`, nên không cần chạy BE.
- **BE**: `tests/unit/` không cần database. `tests/integration/` gọi API thật trên PostgreSQL local (dùng thông tin trong `BE/.env`). Các test này chạy trong schema riêng `unijob_test`, được tạo tự động và xóa dữ liệu sau mỗi test, nên không đụng tới dữ liệu thật. Nếu không kết nối được PostgreSQL thì integration test được bỏ qua; khi đó `pytest --cov` sẽ dưới 80%.

Quy ước code:

- **FE**: component đặt tên PascalCase (tên file = tên component), hàm và biến dùng camelCase, hằng số dùng chung dùng UPPER_SNAKE_CASE. Các trang nằm trong thư mục chữ thường dưới `src/pages/` (`candidate`, `employer`, `admin`). Trong JS dùng nháy đơn, thuộc tính JSX dùng nháy kép, và luôn kết thúc câu lệnh bằng dấu chấm phẩy. Màu sắc và gradient lấy từ `src/constants/colors.js`. Các hàm định dạng dùng chung nằm trong `src/utils/`. ESLint kiểm tra các quy tắc này (xem `FE/eslint.config.js`).
- **BE**: tuân theo PEP 8, đặt tên snake_case, mỗi dòng tối đa 120 ký tự, kiểm tra bằng ruff (cấu hình trong `BE/pyproject.toml`). Code nằm trong package `unijob` (`BE/src/unijob/`), import dạng `from unijob.db.job import ...`. Unit test đặt trong `BE/tests/unit/` và không được phụ thuộc vào database.

## Thành viên

| Thành viên | Đóng góp chính |
|---|---|
| Hoàng Văn Lập ([@schaffen2004](https://github.com/schaffen2004)) | Database, backend API |
| Dang-Manh Ho | Xác minh công ty, thanh toán, dịch vụ AI |
| Bùi Lâm Long Vũ ([@BLLVu120](https://github.com/BLLVu120)) | Frontend |
