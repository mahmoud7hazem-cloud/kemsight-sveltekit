import { browser } from '$app/env';
import { redirect } from '@sveltejs/kit';
import { LOCALE_STORAGE_KEY, normalizeLocale } from '#lib/i18n';
import { appPath } from '#lib/paths';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => {
	let target = 'en';
	if (browser) {
		try {
			target = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
		} catch {
			target = 'en';
		}
	}
	redirect(307, `${appPath(`/${target}`)}${url.search}`);
};
