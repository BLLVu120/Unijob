-- File lưu UTF-8: báo psql đọc đúng tiếng Việt (psql trên Windows mặc định WIN1252)
SET client_encoding = 'UTF8';

-- Tìm kiếm việc làm không phân biệt dấu tiếng Việt (GET /v1/job/search dùng hàm unaccent)
CREATE EXTENSION IF NOT EXISTS unaccent;
