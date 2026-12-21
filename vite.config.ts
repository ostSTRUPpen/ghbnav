import { fileURLToPath } from 'node:url';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
	resolve: {
		alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) }
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			adapter: adapter({ runtime: 'nodejs24.x' }),
			csp: {
				// Public HTML is cached by the CDN, so a per-request nonce would be reused.
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'base-uri': ['none'],
					'object-src': ['none'],
					'frame-src': ['none'],
					'frame-ancestors': ['self'],
					'form-action': ['self'],
					// Only the Vercel development scripts load from another origin.
					'script-src':
						command === 'serve' && !isPreview
							? ['self', 'https://va.vercel-scripts.com']
							: ['self'],
					'script-src-attr': ['none'],
					'style-src': ['self'],
					'style-src-attr': ['unsafe-inline'],
					'img-src': ['self', 'data:']
				}
			},
			preprocess: vitePreprocess()
		})
	]
}));
