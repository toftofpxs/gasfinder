import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Chemins relatifs : le site fonctionne à la racine comme dans un sous-dossier (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss()],
})
