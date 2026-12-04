import { browser } from '$app/env';
import { redirect } from '@sveltejs/kit';
import { isValidLocale, LOCALE_STORAGE_KEY, normalizeLocale } from '#lib/i18n';
import { appPath } from '#lib/paths';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = ({ params, url }) => {
	if (!isValidLocale(params.locale)) {
		let fallback = 'en';
		if (browser) {
			try {
				fallback = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
			} catch {
				fallback = 'en';
			}
		}
		redirect(307, `${appPath(`/${fallback}`)}${url.search}`);
	}

	return {
		locale: params.locale
	};
};
