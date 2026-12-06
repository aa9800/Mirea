import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 백엔드(Express, 4000번 포트)로 API/파일 요청을 프록시한다.
// "/assignments"는 프론트엔드 자체 라우트(목록/상세/등록 화면)이므로 프록시하지 않는다.
// Node 타입(@types/node)을 의존성에 넣지 않고 process.env 만 쓰기 위한 최소 선언.
declare const process: { env: Record<string, string | undefined> };
const API = `http://localhost:${process.env.API_PORT || 4000}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': API,
      '/files': API,
    },
  },
});
