import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PublicRoute from './PublicRoute';
import { saveSession } from '../services/authService';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container, root;
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(() => act(() => root.unmount()));

// Mở trang chủ công khai, xem cuối cùng hiển thị trang nào
const renderHome = () => act(() => root.render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/" element={<p>trang chủ</p>} />
      </Route>
      <Route path="/employer/company-profile" element={<p>hồ sơ công ty</p>} />
      <Route path="/internal/admin/users" element={<p>quản trị</p>} />
    </Routes>
  </MemoryRouter>
));

describe('PublicRoute (trang công khai)', () => {
  it('khách chưa đăng nhập xem được', async () => {
    await renderHome();
    expect(container.textContent).toBe('trang chủ');
  });

  it('ứng viên xem được', async () => {
    saveSession({ id: 1, role: 'candidate' });
    await renderHome();
    expect(container.textContent).toBe('trang chủ');
  });

  it('nhà tuyển dụng bị chuyển về hồ sơ công ty', async () => {
    saveSession({ id: 2, role: 'employer' });
    await renderHome();
    expect(container.textContent).toBe('hồ sơ công ty');
  });

  it('admin bị chuyển về trang quản trị', async () => {
    saveSession({ id: 3, role: 'admin' });
    await renderHome();
    expect(container.textContent).toBe('quản trị');
  });
});
