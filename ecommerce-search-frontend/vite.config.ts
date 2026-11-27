import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// إعدادات Vite البسيطة — مفيش حاجة خاصة هنا، بس بنشغّل إضافة React.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
