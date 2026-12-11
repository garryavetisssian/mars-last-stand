import { defineConfig } from 'vite';
export default defineConfig({server:{fs:{strict:true}},build:{rollupOptions:{output:{manualChunks:{three:['three'],rapier:['@dimforge/rapier3d-compat']}}}}});
