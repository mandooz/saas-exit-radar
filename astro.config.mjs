import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://saasexitradar.com',
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'file',
    inlineStylesheets: 'auto',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404') && !page.endsWith('/404/'),
      serialize(item) {
        const url = item.url;
        if (url === 'https://saasexitradar.com/' || url === 'https://saasexitradar.com') {
          return {
            ...item,
            url: 'https://saasexitradar.com',
            priority: 1.0,
          };
        }
        return {
          ...item,
          url: url.endsWith('/') ? url.slice(0, -1) : url,
          priority: url.includes('/replace/') ? 0.85 : 0.7,
        };
      },
    }),
  ],
});
