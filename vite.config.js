import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { devApiRoutes } from './server/viteApiPlugin.mjs'

export default defineConfig({
  plugins: [react(), devApiRoutes()],
  base: '/',
  server: {
    historyApiFallback: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-ui': ['framer-motion', 'gsap', '@heroicons/react/outline'],
          'vendor-charts': ['recharts'],
          'vendor-icons': ['@fortawesome/react-fontawesome', '@fortawesome/free-solid-svg-icons'],
          'vendor-i18n': ['react-i18next', 'i18next'],
          'vendor-email': ['@emailjs/browser'],
          'vendor-lottie': ['@lottiefiles/react-lottie-player'],
          admin: [
            './src/components/Admin/Dashboard/Dashboard.jsx',
            './src/components/Admin/CRUD/ProjectManager.jsx',
            './src/components/Admin/CRUD/SkillManager.jsx',
            './src/components/Admin/CRUD/TestimonialManager.jsx',
            './src/components/Admin/CRUD/SettingsManager.jsx',
            './src/components/Admin/Login/AdminLogin.jsx',
            './src/components/Admin/Layout/AdminLayout.jsx',
          ],
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
    chunkSizeWarningLimit: 600,
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
  },
  preview: {
    port: 3000,
  },
})