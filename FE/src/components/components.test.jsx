import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { mockApi } from '../test/mockApi';
import { apiRoutes } from '../test/fixtures';
import { renderApp, renderInRouter } from '../test/renderApp';
import Logo from './Logo';
import PageHeader from './PageHeader';
import ErrorPage from './ErrorPage';
import AuthHero from './AuthHero';
import ForbiddenPage from '../pages/ForbiddenPage';

describe('ErrorPage (404)', () => {
  it('về trang chủ', async () => {
    const user = userEvent.setup();
    mockApi(apiRoutes());
    renderApp('/khong-ton-tai');
    await user.click(await screen.findByRole('button', { name: /Về trang chủ/ }));
    expect(await screen.findByText('Khám phá theo lĩnh vực')).toBeInTheDocument();
  });

  it('nút quay lại → trang trước', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/truoc', '/loi']} initialIndex={1}>
        <Routes>
          <Route path="/truoc" element={<p>trang trước</p>} />
          <Route path="/loi" element={<ErrorPage code="500" title="Lỗi máy chủ" message="Thử lại sau" />} />
        </Routes>
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: /Quay lại/ }));
    expect(screen.getByText('trang trước')).toBeInTheDocument();
  });
});

describe('Footer', () => {
  it('liên kết đổi màu khi hover', async () => {
    mockApi(apiRoutes());
    renderApp('/company');
    const link = screen.getByRole('link', { name: 'Đăng tin tuyển dụng' });
    fireEvent.mouseEnter(link);
    expect(link.style.color).toBe('rgb(255, 255, 255)');
    fireEvent.mouseLeave(link);
  });
});

describe('Logo / PageHeader / AuthHero / ForbiddenPage', () => {
  it('Logo: nền tối, cỡ nhỏ, dòng phụ', () => {
    renderInRouter(<Logo dark size="sm" subtitle="Quản trị" to="/x" />);
    expect(screen.getByText('Quản trị')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x');
  });

  it('PageHeader: ghi chú và nút hành động', () => {
    renderInRouter(<PageHeader title="Tiêu đề" note={<span>ghi chú</span>}><button>Nút</button></PageHeader>);
    expect(screen.getByText('ghi chú')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nút' })).toBeInTheDocument();
  });

  it.each(['candidate', 'employer', 'admin', 'khac'])('AuthHero vai trò %s', (role) => {
    const { container } = renderInRouter(<AuthHero role={role} />);
    expect(container.textContent.length).toBeGreaterThan(0);
  });

  it('ForbiddenPage khi chưa đăng nhập', () => {
    renderInRouter(<ForbiddenPage />);
    expect(screen.getByText('Tài khoản của bạn không được phép xem trang này.')).toBeInTheDocument();
  });
});
