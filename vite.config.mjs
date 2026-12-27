import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',
 build:{assetsInlineLimit: 16000000, modulePreload:false, cssCodeSplit:false, target:'es2022', chunkSizeWarningLimit:15000}
})
