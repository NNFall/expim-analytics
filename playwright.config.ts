import { defineConfig } from '@playwright/test'

const baseURL = process.env.DEMO_URL || 'http://127.0.0.1:4189/'
export default defineConfig({
  testDir: './e2e',
  use: { baseURL, locale: 'ru-RU', screenshot: 'only-on-failure' },
  webServer: process.env.DEMO_URL ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4189 --strictPort',
    url: baseURL,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 960 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
})
