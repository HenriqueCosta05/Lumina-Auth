import i18next from 'i18next';
import FsBackend from 'i18next-fs-backend';
import path from 'path';

export function initializeI18n() {
  return i18next
    .use(FsBackend)
    .init({
      fallbackLng: process.env.I18N_DEFAULT_LANGUAGE || 'en-US',
      supportedLngs: ['en-US', 'pt-BR'],
      ns: ['auth'],
      defaultNS: 'auth',
      backend: {
        loadPath: path.join(process.cwd(), 'locales', '{{lng}}.json'),
      },
      interpolation: {
        escapeValue: false,
      },
    });
}

export function t(key: string, defaultValue: string, options?: Record<string, string>): string {
  return i18next.t(key, { defaultValue, ...options });
}
