const STORAGE_KEY = "edubridge.display";

// Root font size in px; every stylesheet uses rem, so this scales all text.
export const TEXT_SIZES = { small: 14, default: 16, large: 18, "extra-large": 20 };
export const THEMES = ["light", "dark", "system"];
export const DEFAULT_DISPLAY = { theme: "light", textSize: "default" };

export function loadDisplaySettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      theme: THEMES.includes(saved.theme) ? saved.theme : DEFAULT_DISPLAY.theme,
      textSize: saved.textSize in TEXT_SIZES ? saved.textSize : DEFAULT_DISPLAY.textSize,
    };
  } catch {
    return { ...DEFAULT_DISPLAY };
  }
}

export function resolveTheme(theme, prefersDark) {
  return theme === "system" ? (prefersDark ? "dark" : "light") : theme;
}

const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

export function applyDisplaySettings(settings) {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(settings.theme, Boolean(darkQuery()?.matches));
  root.style.fontSize = `${TEXT_SIZES[settings.textSize]}px`;
}

export function saveDisplaySettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  applyDisplaySettings(settings);
}

// Called once at startup; also follows the OS when the theme is "system".
export function initDisplaySettings() {
  applyDisplaySettings(loadDisplaySettings());
  darkQuery()?.addEventListener?.("change", () => applyDisplaySettings(loadDisplaySettings()));
}
