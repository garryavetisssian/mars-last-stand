import { defineConfig } from 'vite';
export default defineConfig({server:{fs:{strict:false}},build:{rollupOptions:{output:{manualChunks:{three:['three']}}}}});
