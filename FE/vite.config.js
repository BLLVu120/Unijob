import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Unit test (Vitest): môi trường jsdom để có localStorage / window
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['src/test/setup.js'],
    // Test giao diện gõ phím nhiều ô, chạy kèm coverage chậm hơn → nới thời gian chờ
    testTimeout: 15000,
    // npm run test:coverage → báo cáo độ phủ (terminal + coverage/index.html)
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/test/**', 'src/main.jsx'],
      reporter: ['text', 'html'],
      // npm run test:coverage báo lỗi nếu độ phủ tụt dưới 80%
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 }
    }
  },
});
