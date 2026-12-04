const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

async function imageType(file: File): Promise<string | null> {
	const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
	if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
		return 'image/jpeg';
	}
	if (bytes.length >= 8 && PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
		return 'image/png';
	}
	if (
		bytes.length >= 12 &&
		String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
		String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
	) {
		return 'image/webp';
	}
	return null;
}

function readDimensions(file: File): Promise<{ width: number; height: number }> {
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const image = new Image();
		image.onload = () => {
			URL.revokeObjectURL(url);
			resolve({ width: image.naturalWidth, height: image.naturalHeight });
		};
		image.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('DECODE'));
		};
		image.src = url;
	});
}

export async function validateImage(file: File): Promise<File> {
	if (file.size > MAX_BYTES) {
		throw new Error('SIZE');
	}
	const mime = await imageType(file);
	if (!mime) {
		throw new Error('TYPE');
	}
	// Trust the sniffed magic-byte signature rather than the filename or browser MIME label.
	const normalized = new File([file], file.name, {
		type: mime,
		lastModified: file.lastModified
	});
	const size = await readDimensions(normalized);
	if (!size.width || !size.height) {
		throw new Error('DECODE');
	}
	if (size.width * size.height > MAX_PIXELS) {
		throw new Error('PIXELS');
	}
	return normalized;
}
