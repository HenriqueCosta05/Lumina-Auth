import i18next from 'i18next';
import HttpBackend from 'i18next-http-backend';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function initializeI18n() {
  return i18next
    .use(HttpBackend)
    .init({
      fallbackLng: process.env.I18N_DEFAULT_LANGUAGE || 'en-US',
      ns: ['auth'],
      defaultNS: 'auth',
      backend: {
        loadPath: path.join(__dirname, '../../..', 'locales', '{{lng}}.json'),
      },
      interpolation: {
        escapeValue: false,
      },
    });
}

export function t(key: string, defaultValue: string, options?: Record<string, string>): string {
  return i18next.t(key, { defaultValue, ...options });
}
