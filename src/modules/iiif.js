import { parseCoordinatesString } from './parsing';

const typePrefixPattern = /^(sc|oa|dcterms|dctypes|iiif):/;
const imageServiceTypePattern = /^ImageService\d*$/;
const imageServiceVersionPattern = /\/image\/([123])(?:\/|$)/;
const percentRectPattern = /pct:([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/;

export function toArray(value) {
	return value === undefined || value === null ? [] : [].concat(value);
}

export function getType(value) {
	const type = Array.isArray(value) ? value[0] : value;

	return typeof type === 'string' ? type.replace(typePrefixPattern, '') : undefined;
}

export function getServiceType(service) {
	const type = getType(service?.type ?? service?.['@type']);
	if (type) {
		return type;
	}

	// Services restored from Presentation 2 manifests have no `@type`, only
	// an Image API context or profile
	const contextOrProfile = [
		...toArray(service?.['@context']),
		...toArray(service?.profile),
	].find((value) => typeof value === 'string' && imageServiceVersionPattern.test(value));

	const match = contextOrProfile?.match(imageServiceVersionPattern);

	return match ? `ImageService${match[1]}` : undefined;
}

export function getId(value) {
	return typeof value === 'string' ? value : (value?.id ?? value?.['@id']);
}

export function normalizeResource(resource) {
	if (Array.isArray(resource)) {
		return resource.map(normalizeResource);
	}

	if (!resource || typeof resource !== 'object') {
		return resource;
	}

	const {
		'@id': atId,
		'@type': atType,
		...properties
	} = resource;

	return Object.fromEntries(
		Object.entries({
			...properties,
			id: resource.id ?? atId,
			type: getType(resource.type ?? atType) ?? getServiceType(resource),
			service: resource.service && normalizeResource(resource.service),
			source: resource.source && normalizeResource(resource.source),
		}).filter(([, value]) => value !== undefined),
	);
}

export function getSource(resource) {
	if (!resource) {
		return null;
	}

	if (getType(resource.type) !== 'SpecificResource') {
		return { source: resource, isUri: false };
	}

	const source = toArray(resource.source)[0];
	if (!source) {
		return null;
	}

	if (typeof source === 'string') {
		return { source: { id: source }, isUri: true };
	}

	return { source, isUri: false };
}

export function isImageService(resource) {
	const type = getType(resource?.type);

	return !!resource?.service || imageServiceTypePattern.test(type || '');
}

export function getSelectors(resource) {
	return toArray(resource?.selector)
		.filter((selector) => selector && typeof selector === 'object');
}

export function getImageApiTransform(resource) {
	let degrees = 0;
	let flipped = false;

	getSelectors(resource)
		.filter((selector) => getType(selector.type) === 'ImageApiSelector')
		.forEach((selector) => {
			const rotation = String(selector.rotation ?? '0');

			if (rotation.startsWith('!')) {
				flipped = !flipped;
			}

			degrees += parseFloat(rotation.replace('!', '')) || 0;
		});

	// TODO: Apply other selector properties (format, quality, region, size, quality)
	return {
		degrees: ((degrees % 360) + 360) % 360,
		flipped,
	};
}

function parseRect(value, canvasWidth, canvasHeight) {
	if (typeof value !== 'string') {
		return null;
	}

	const coordinates = parseCoordinatesString(value);
	if (coordinates) {
		const [x, y, width, height] = coordinates;
		return {
			x,
			y,
			width,
			height,
		};
	}

	const match = value.match(percentRectPattern);
	if (match && canvasWidth && canvasHeight) {
		const [x, y, width, height] = match.slice(1).map(Number);

		return {
			x: (x / 100) * canvasWidth,
			y: (y / 100) * canvasHeight,
			width: (width / 100) * canvasWidth,
			height: (height / 100) * canvasHeight,
		};
	}

	return null;
}

function parseTarget(target, canvasWidth, canvasHeight) {
	if (typeof target === 'string') {
		return parseRect(target, canvasWidth, canvasHeight);
	}

	if (!target || typeof target !== 'object') {
		return null;
	}

	const rectFromUri = parseRect(getId(target), canvasWidth, canvasHeight)
		|| parseRect(target.source, canvasWidth, canvasHeight);

	if (rectFromUri) {
		return rectFromUri;
	}

	return getSelectors(target)
		.filter((selector) => getType(selector.type) === 'FragmentSelector')
		.map((selector) => parseRect(selector.value, canvasWidth, canvasHeight))
		.find(Boolean) ?? null;
}

export function getTargetRect(target, canvasWidth, canvasHeight) {
	return toArray(target)
		.map((candidateTarget) => parseTarget(candidateTarget, canvasWidth, canvasHeight))
		.find(Boolean) ?? null;
}

export function getRotatedSize(width, height, degrees) {
	const radians = (degrees * Math.PI) / 180;

	return {
		width: Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians)),
		height: Math.abs(width * Math.sin(radians)) + Math.abs(height * Math.cos(radians)),
	};
}

export function getContainedScale(targetWidth, targetHeight, contentWidth, contentHeight) {
	if (!targetWidth || !targetHeight || !contentWidth || !contentHeight) {
		return 1;
	}

	return Math.min(targetWidth / contentWidth, targetHeight / contentHeight);
}

export function getStaticImageSize(url) {
	return new Promise((resolve) => {
		const image = new Image();

		image.addEventListener('load', () => resolve({
			width: image.naturalWidth,
			height: image.naturalHeight,
		}));
		image.addEventListener('error', () => resolve(null));
		image.src = url;
	});
}
