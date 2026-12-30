import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  worker: {
    plugins: () => [{
      name: 'preserve-transformers-callable-prototype',
      enforce: 'pre',
      transform(code, id) {
        // Rolldown rewrites new.target in this bundled constructor to a module variable.
        if (id.endsWith('/@huggingface/transformers/dist/transformers.web.js')) {
          return code.replace('Object.setPrototypeOf(closure, new.target.prototype)',
            'Object.setPrototypeOf(closure, Object.getPrototypeOf(this))')
        }
      },
    }],
  },
  plugins: [
    react(),
    tailwindcss()
  ],
})
