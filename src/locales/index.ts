import { en, LocaleStrings } from "./en.js";
import { es } from "./es.js";
import { fr } from "./fr.js";

export type SupportedLocale = "en" | "es" | "fr";
export type { LocaleStrings };

export const enLocale: LocaleStrings = en;
export const esLocale: LocaleStrings = es;
export const frLocale: LocaleStrings = fr;

const BUILTIN_LOCALES: Record<SupportedLocale, LocaleStrings> = {
  en: enLocale,
  es: esLocale,
  fr: frLocale,
};

/**
 * Resolves a locale identifier (`"en" | "es" | "fr"`) or custom `LocaleStrings`
 * object, defaulting to English (`enLocale`).
 */
export function resolveLocale(
  locale?: SupportedLocale | string | LocaleStrings,
): LocaleStrings {
  if (!locale) return enLocale;
  if (typeof locale === "string") {
    const normalized = locale.trim().toLowerCase() as SupportedLocale;
    return BUILTIN_LOCALES[normalized] ?? enLocale;
  }
  return locale;
}
