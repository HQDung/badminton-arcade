import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  root: 'sunset-catch',
  base: './',
  build: { outDir: mode === 'youtube' ? 'dist/youtube' : 'dist/web' },
  plugins: mode === 'youtube' ? [{
    name: 'youtube-playables',
    transformIndexHtml(html) {
      return html.replace('<head>', '<head>\n    <script src="https://www.youtube.com/game_api/v1"></script>')
    },
  }] : [],
}))
