import type { ErrorCode, Locale } from '#lib/api';
import { ar } from './ar';
import { en, type TranslationDictionary } from './en';

export type { TranslationDictionary };

export const dictionaries: Record<Locale, TranslationDictionary> = { en, ar };

export const LOCALE_STORAGE_KEY = 'kemsight:locale';

export function normalizeLocale(value?: string | null): Locale {
	return value === 'ar' ? 'ar' : 'en';
}

export function isValidLocale(value?: string | null): value is Locale {
	return value === 'en' || value === 'ar';
}

export function getDictionary(locale: Locale): TranslationDictionary {
	return dictionaries[locale] ?? en;
}

export function t(locale: Locale, enText: string, arText: string): string {
	return locale === 'ar' ? arText : enText;
}

export function translatePeriod(period: string, locale: Locale): string {
	const dict = getDictionary(locale);
	return dict.periodLabels[period] ?? period;
}

export function translateError(code: ErrorCode | string, locale: Locale): string {
	const dict = getDictionary(locale);
	return dict.errors[code] ?? dict.errors.UNKNOWN;
}

export function formatNumber(locale: Locale, value: number): string {
	return new Intl.NumberFormat(locale).format(value);
}

export function formatPercent(locale: Locale, value: number, maximumFractionDigits = 1): string {
	return new Intl.NumberFormat(locale, {
		style: 'percent',
		maximumFractionDigits
	}).format(value);
}

export function formatDate(
	locale: Locale,
	date: Date | number | string,
	options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }
): string {
	const d = date instanceof Date ? date : new Date(date);
	if (Number.isNaN(d.getTime())) {
		return getDictionary(locale).unknown;
	}
	return new Intl.DateTimeFormat(locale, options).format(d);
}

export { ar, en };
