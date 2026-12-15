import { vi } from 'vitest';

/*
 * Giả lập BE: stub fetch toàn cục, trả JSON theo đường dẫn được gọi.
 * routes: { '<một phần URL>': body | (url, options) => body }  — khớp khóa dài nhất trước.
 * Không khớp → { status: true }. body có thể là { __status: 500 } để giả lập lỗi HTTP.
 * Trả về hàm fetch giả (xem .mock.calls để kiểm tra request).
 */
export const mockApi = (routes = {}) => {
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length);
  const fn = vi.fn((url, options = {}) => {
    const key = keys.find(k => String(url).includes(k));
    let body = key ? routes[key] : { status: true };
    if (typeof body === 'function') body = body(String(url), options);
    if (body instanceof Error) return Promise.reject(body);
    const status = body?.__status || 200;
    return Promise.resolve({
      ok: status < 400,
      status,
      text: () => Promise.resolve(JSON.stringify(body))
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
};

// Body JSON của lần gọi thứ i tới URL chứa `part`
export const sentBody = (fetchMock, part, i = 0) => {
  const call = fetchMock.mock.calls.filter(([url]) => String(url).includes(part))[i];
  return call ? JSON.parse(call[1].body) : undefined;
};

// Các URL đã gọi (để kiểm tra query string)
export const calledUrls = (fetchMock) => fetchMock.mock.calls.map(([url]) => String(url));
