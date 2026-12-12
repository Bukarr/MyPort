export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'bukarr-theme';

export const THEME_META_COLORS: Record<ThemeMode, string> = {
  dark: '#0B111A',
  light: '#F4F2EC',
};

export function resolveInitialTheme(
  storedTheme: string | null | undefined
): ThemeMode {
  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }
  return 'dark';
}

export function getNextTheme(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function getThemeMetaColor(theme: ThemeMode): string {
  return THEME_META_COLORS[theme];
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;

  const themeColorMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (themeColorMeta) {
    themeColorMeta.content = getThemeMetaColor(theme);
  }
}
