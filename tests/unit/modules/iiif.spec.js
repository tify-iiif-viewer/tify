import { afterEach, vi } from 'vitest';

import {
	getContainedScale,
	getId,
	getImageApiTransform,
	getRotatedSize,
	getSelectors,
	getServiceType,
	getSource,
	getStaticImageSize,
	getTargetRect,
	getType,
	isImageService,
	normalizeResource,
	toArray,
} from '../../../src/modules/iiif';

describe('getType', () => {
	it('strips known prefixes', () => {
		expect(getType('sc:Canvas')).toEqual('Canvas');
		expect(getType('oa:Annotation')).toEqual('Annotation');
		expect(getType('dctypes:Image')).toEqual('Image');
		expect(getType('dcterms:Image')).toEqual('Image');
		expect(getType('iiif:ImageService2')).toEqual('ImageService2');
	});

	it('accepts arrays and unknown values', () => {
		expect(getType(['oa:SpecificResource', 'sc:Canvas'])).toEqual('SpecificResource');
		expect(getType('Image')).toEqual('Image');
		expect(getType(undefined)).toBeUndefined();
		expect(getType(123)).toBeUndefined();
	});
});

describe('getId', () => {
	it('reads IDs from strings and objects', () => {
		expect(getId('http://example.org/1')).toEqual('http://example.org/1');
		expect(getId({ id: 'http://example.org/1' })).toEqual('http://example.org/1');
		expect(getId({ '@id': 'http://example.org/2' })).toEqual('http://example.org/2');
		expect(getId(null)).toBeUndefined();
	});
});

describe('toArray', () => {
	it('wraps single values and keeps arrays', () => {
		expect(toArray(undefined)).toEqual([]);
		expect(toArray(null)).toEqual([]);
		expect(toArray('a')).toEqual(['a']);
		expect(toArray(['a', 'b'])).toEqual(['a', 'b']);
	});
});

describe('normalizeResource', () => {
	it('converts @id and @type recursively', () => {
		expect(normalizeResource({
			'@id': 'http://example.org/body/1',
			'@type': 'oa:SpecificResource',
			source: {
				'@id': 'http://example.org/image.jpg',
				'@type': 'dctypes:Image',
				service: [{
					'@id': 'http://example.org/iiif/1',
					'@type': 'iiif:ImageService2',
				}],
			},
			selector: {
				'@type': 'iiif:ImageApiSelector',
				rotation: '90',
			},
		})).toEqual({
			id: 'http://example.org/body/1',
			type: 'SpecificResource',
			source: {
				id: 'http://example.org/image.jpg',
				type: 'Image',
				service: [{
					id: 'http://example.org/iiif/1',
					type: 'ImageService2',
				}],
			},
			selector: {
				'@type': 'iiif:ImageApiSelector',
				rotation: '90',
			},
		});
	});

	it('keeps existing IDs and types', () => {
		expect(normalizeResource({
			id: 'a', type: 'Image', '@id': 'b', '@type': 'sc:Canvas',
		}))
			.toEqual({ id: 'a', type: 'Image' });
	});

	it('infers the type of Presentation 2 image services', () => {
		expect(normalizeResource({
			'@context': 'http://iiif.io/api/image/2/context.json',
			'@id': 'http://example.org/iiif/1',
			profile: 'http://iiif.io/api/image/2/level2.json',
		})).toMatchObject({
			id: 'http://example.org/iiif/1',
			type: 'ImageService2',
		});
	});

	it('passes through primitives and arrays', () => {
		expect(normalizeResource(null)).toBeNull();
		expect(normalizeResource('a')).toEqual('a');
		expect(normalizeResource([{ '@type': 'dctypes:Image' }])).toEqual([{ type: 'Image' }]);
	});
});

describe('getServiceType', () => {
	it('uses the explicit type', () => {
		expect(getServiceType({ type: 'ImageService3' })).toEqual('ImageService3');
		expect(getServiceType({ '@type': 'iiif:ImageService2' })).toEqual('ImageService2');
	});

	it('infers the type from the context or profile', () => {
		expect(getServiceType({
			'@context': 'http://iiif.io/api/image/2/context.json',
		})).toEqual('ImageService2');
		expect(getServiceType({
			'@context': 'http://iiif.io/api/image/3/context.json',
		})).toEqual('ImageService3');
		expect(getServiceType({
			profile: 'http://iiif.io/api/image/2/level1.json',
		})).toEqual('ImageService2');
	});

	it('returns undefined for other services', () => {
		expect(getServiceType({ profile: 'level1' })).toBeUndefined();
		expect(getServiceType(null)).toBeUndefined();
	});
});

describe('getSource', () => {
	it('returns plain resources unchanged', () => {
		const resource = { id: 'http://example.org/image.jpg', type: 'Image' };
		expect(getSource(resource)).toEqual({ source: resource, isUri: false });
	});

	it('resolves SpecificResource sources', () => {
		const source = { id: 'http://example.org/image.jpg', type: 'Image' };
		expect(getSource({ type: 'SpecificResource', source }))
			.toEqual({ source, isUri: false });
		expect(getSource({ type: 'oa:SpecificResource', source: [source] }))
			.toEqual({ source, isUri: false });
	});

	it('marks string sources as URIs', () => {
		expect(getSource({
			type: 'SpecificResource',
			source: 'http://example.org/image.jpg',
		})).toEqual({
			source: { id: 'http://example.org/image.jpg' },
			isUri: true,
		});
	});

	it('returns null for missing resources and sources', () => {
		expect(getSource(null)).toBeNull();
		expect(getSource({ type: 'SpecificResource' })).toBeNull();
		expect(getSource({ type: 'SpecificResource', source: [] })).toBeNull();
	});
});

describe('isImageService', () => {
	it('detects services and image service types', () => {
		expect(isImageService({ type: 'Image', service: { id: 'x' } })).toBe(true);
		expect(isImageService({ type: 'ImageService2' })).toBe(true);
		expect(isImageService({ type: 'iiif:ImageService3' })).toBe(true);
		expect(isImageService({ type: 'Image' })).toBe(false);
		expect(isImageService(null)).toBe(false);
	});
});

describe('getSelectors', () => {
	it('normalizes selectors to an array of objects', () => {
		expect(getSelectors({ selector: { type: 'ImageApiSelector' } }))
			.toEqual([{ type: 'ImageApiSelector' }]);
		expect(getSelectors({ selector: [{ type: 'ImageApiSelector' }, null, 'x'] }))
			.toEqual([{ type: 'ImageApiSelector' }]);
		expect(getSelectors({})).toEqual([]);
		expect(getSelectors(null)).toEqual([]);
	});
});

describe('getImageApiTransform', () => {
	it('returns no transform without an ImageApiSelector', () => {
		expect(getImageApiTransform({ type: 'Image' })).toEqual({ degrees: 0, flipped: false });
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'FragmentSelector', value: 'xywh=0,0,1,1' },
		})).toEqual({ degrees: 0, flipped: false });
	});

	it('reads rotations from strings and numbers', () => {
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'ImageApiSelector', rotation: '90' },
		})).toEqual({ degrees: 90, flipped: false });
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'ImageApiSelector', rotation: 90 },
		})).toEqual({ degrees: 90, flipped: false });
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'ImageApiSelector' },
		})).toEqual({ degrees: 0, flipped: false });
	});

	it('detects mirroring', () => {
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'ImageApiSelector', rotation: '!90' },
		})).toEqual({ degrees: 90, flipped: true });
	});

	it('sums multiple selectors and normalizes the angle', () => {
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: [
				{ type: 'ImageApiSelector', rotation: '90' },
				{ type: 'ImageApiSelector', rotation: '!270' },
			],
		})).toEqual({ degrees: 0, flipped: true });
		expect(getImageApiTransform({
			type: 'SpecificResource',
			selector: { type: 'ImageApiSelector', rotation: '-90' },
		})).toEqual({ degrees: 270, flipped: false });
	});
});

describe('getTargetRect', () => {
	it('parses #xywh fragments', () => {
		expect(getTargetRect('http://example.org/canvas/1#xywh=10,20,30,40', 1000, 1000))
			.toEqual({
				x: 10,
				y: 20,
				width: 30,
				height: 40,
			});
		expect(getTargetRect('xywh=0,0,10,10', 1000, 1000))
			.toEqual({
				x: 0,
				y: 0,
				width: 10,
				height: 10,
			});
	});

	it('parses percentage fragments against the canvas', () => {
		expect(getTargetRect('canvas#pct:10,20,30,40', 1000, 500)).toEqual({
			x: 100,
			y: 100,
			width: 300,
			height: 200,
		});
		expect(getTargetRect('pct:10,20,30,40', 1000)).toBeNull();
	});

	it('parses SpecificResource targets', () => {
		expect(getTargetRect({
			type: 'SpecificResource',
			source: 'http://example.org/canvas/1',
			selector: { type: 'FragmentSelector', value: 'xywh=1,2,3,4' },
		}, 1000, 1000)).toEqual({
			x: 1,
			y: 2,
			width: 3,
			height: 4,
		});
		expect(getTargetRect({
			type: 'SpecificResource',
			id: 'http://example.org/canvas/1#xywh=1,2,3,4',
		}, 1000, 1000)).toEqual({
			x: 1,
			y: 2,
			width: 3,
			height: 4,
		});
	});

	it('uses the first valid target of an array', () => {
		expect(getTargetRect([
			'http://example.org/canvas/1',
			'http://example.org/canvas/2#xywh=5,6,7,8',
		], 1000, 1000)).toEqual({
			x: 5,
			y: 6,
			width: 7,
			height: 8,
		});
	});

	it('returns null for missing or unsupported targets', () => {
		expect(getTargetRect(undefined, 1000, 1000)).toBeNull();
		expect(getTargetRect('http://example.org/canvas/1', 1000, 1000)).toBeNull();
		expect(getTargetRect({}, 1000, 1000)).toBeNull();
		expect(getTargetRect('xywh=1,2,3', 1000, 1000)).toBeNull();
	});
});

describe('getRotatedSize', () => {
	it('swaps dimensions for quarter turns', () => {
		expect(getRotatedSize(10, 20, 90).width).toBeCloseTo(20);
		expect(getRotatedSize(10, 20, 90).height).toBeCloseTo(10);
		expect(getRotatedSize(10, 20, 270).width).toBeCloseTo(20);
		expect(getRotatedSize(10, 20, 270).height).toBeCloseTo(10);
	});

	it('keeps dimensions for full and half turns', () => {
		expect(getRotatedSize(10, 20, 0).width).toBeCloseTo(10);
		expect(getRotatedSize(10, 20, 0).height).toBeCloseTo(20);
		expect(getRotatedSize(10, 20, 180).width).toBeCloseTo(10);
		expect(getRotatedSize(10, 20, 180).height).toBeCloseTo(20);
	});

	it('computes the bounding box for arbitrary angles', () => {
		const rotated = getRotatedSize(100, 100, 45);
		expect(rotated.width).toBeCloseTo(141.42, 2);
		expect(rotated.height).toBeCloseTo(141.42, 2);
	});
});

describe('getContainedScale', () => {
	it('fits content into the target without distortion', () => {
		expect(getContainedScale(100, 100, 100, 50)).toEqual(1);
		expect(getContainedScale(100, 100, 200, 100)).toEqual(0.5);
		expect(getContainedScale(100, 100, 100, 200)).toEqual(0.5);
		expect(getContainedScale(7487, 9885, 4205, 5551)).toBeCloseTo(1.78, 2);
	});

	it('falls back to 1 for missing dimensions', () => {
		expect(getContainedScale(0, 100, 100, 100)).toEqual(1);
		expect(getContainedScale(100, 100, 0, 0)).toEqual(1);
		expect(getContainedScale(undefined, undefined, undefined, undefined)).toEqual(1);
	});
});

function stubImage({ width, height, error = false }) {
	class MockImage {
		constructor() {
			this.naturalWidth = width;
			this.naturalHeight = height;
		}

		addEventListener(type, listener) {
			if (type === (error ? 'error' : 'load')) {
				this.listener = listener;
			}
		}

		set src(value) {
			this.requestedUrl = value;
			this.listener();
		}
	}

	vi.stubGlobal('Image', MockImage);
}

describe('getStaticImageSize', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('resolves the natural size of a loaded image', async () => {
		stubImage({ width: 400, height: 200 });

		await expect(getStaticImageSize('http://example.org/image.jpg'))
			.resolves.toEqual({ width: 400, height: 200 });
	});

	it('resolves null when the image fails to load', async () => {
		stubImage({ error: true });

		await expect(getStaticImageSize('http://example.org/missing.jpg'))
			.resolves.toBeNull();
	});
});
