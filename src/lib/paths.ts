import { asset, resolve } from '$app/paths';
import type { AssetPath, PathnameWithSearchOrHash } from '$app/types';

/** Resolve a static asset path (from static/) with configured base/assets prefix. */
export function staticAsset(file: string): string {
	const clean = file.replace(/^\/+/, '');
	return asset(clean as AssetPath);
}

/** Resolve an in-app pathname (relative or leading slash) with configured base prefix. */
export function appPath(path: string): string {
	const clean = path.replace(/^\/+/, '');
	return resolve(clean as PathnameWithSearchOrHash);
}
