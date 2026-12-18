import { getLinkedResourceId, isLinkBody } from '../../../src/modules/annotations';

describe('getLinkedResourceId', () => {
	it('returns the source of a IIIF 3 SpecificResource', () => {
		expect(getLinkedResourceId({
			type: 'SpecificResource',
			source: {
				id: 'http://localhost/canvas-2',
				type: 'Canvas',
			},
		})).toBe('http://localhost/canvas-2');
	});

	it('returns the id of a IIIF 2 canvas body', () => {
		expect(getLinkedResourceId({
			'@id': 'http://localhost/canvas-3',
			'@type': 'sc:Canvas',
		})).toBe('http://localhost/canvas-3');
	});

	it('accepts a source without a type', () => {
		expect(getLinkedResourceId({
			type: 'SpecificResource',
			source: 'http://localhost/canvas-4',
		})).toBe('http://localhost/canvas-4');
	});

	it('strips the fragment', () => {
		expect(getLinkedResourceId({
			type: 'SpecificResource',
			source: { id: 'http://localhost/canvas-5#xywh=0,0,10,10' },
		})).toBe('http://localhost/canvas-5');
	});

	it('ignores resources without a canvas target', () => {
		expect(getLinkedResourceId({
			id: 'http://localhost/annotation',
			type: 'SpecificResource',
		})).toBeUndefined();
		expect(getLinkedResourceId({
			type: 'TextualBody',
			value: 'Text',
		})).toBeUndefined();
		expect(getLinkedResourceId({
			type: 'SpecificResource',
			source: {
				id: 'http://localhost/image.jpg',
				type: 'Image',
			},
		})).toBeUndefined();
		expect(getLinkedResourceId(undefined)).toBeUndefined();
	});
});

describe('isLinkBody', () => {
	it('recognizes canvas link bodies', () => {
		expect(isLinkBody({ type: 'SpecificResource' })).toBe(true);
		expect(isLinkBody({ '@type': 'oa:SpecificResource' })).toBe(true);
		expect(isLinkBody({ type: 'Canvas' })).toBe(true);
		expect(isLinkBody({ '@type': 'sc:Canvas' })).toBe(true);
	});

	it('rejects other bodies', () => {
		expect(isLinkBody({ type: 'TextualBody' })).toBe(false);
		expect(isLinkBody({ type: 'Image' })).toBe(false);
		expect(isLinkBody(undefined)).toBe(false);
	});
});
