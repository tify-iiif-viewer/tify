import ViewExport from '../../../src/components/ViewExport.vue';

function getMedia(manifest) {
	return ViewExport.computed.media.call({
		$store: {
			manifest,
			options: { pages: [1] },
		},
	});
}

function getMediaForBodies(bodies) {
	return getMedia({
		items: [{
			items: [{
				items: [{ body: bodies }],
			}],
		}],
	});
}

describe('ViewExport media', () => {
	it('uses a default image format when the source has no format or extension', () => {
		const media = getMediaForBodies({
			id: 'http://example.org/iiif/1',
			type: 'ImageService3',
		});

		expect(media).toEqual([{
			fileName: '1',
			format: undefined,
			label: undefined,
			type: 'Image',
			url: 'http://example.org/iiif/1/full/max/0/default.jpg',
			page: 1,
			itemIndex: 0,
			layerIndex: 0,
		}]);
	});

	it('links to the original source of a SpecificResource', () => {
		const media = getMediaForBodies({
			type: 'SpecificResource',
			label: { en: ['Plate'] },
			source: {
				id: 'http://example.org/images/plate.jpg',
				type: 'Image',
				format: 'image/jpeg',
				width: 4743,
				height: 7129,
				label: { en: ['Source'] },
			},
			selector: {
				type: 'ImageApiSelector',
				rotation: '20',
			},
		});

		expect(media).toEqual([{
			fileName: 'plate.jpg',
			format: 'JPEG',
			label: { en: ['Plate'] },
			type: 'Image',
			url: 'http://example.org/images/plate.jpg',
			page: 1,
			itemIndex: 0,
			layerIndex: 0,
		}]);
	});

	it('handles a SpecificResource source given as URI', () => {
		const media = getMediaForBodies({
			type: 'SpecificResource',
			source: 'http://example.org/images/plate.jpg?width=1000#fragment',
			selector: {
				type: 'ImageApiSelector',
				rotation: '!90',
			},
		});

		expect(media).toEqual([{
			fileName: expect.stringContaining('plate.jpg'),
			format: 'JPG',
			label: undefined,
			type: 'Image',
			url: 'http://example.org/images/plate.jpg?width=1000#fragment',
			page: 1,
			itemIndex: 0,
			layerIndex: 0,
		}]);
	});

	it('skips bodies without a linkable source', () => {
		const media = getMediaForBodies([
			{},
			{ type: 'SpecificResource' },
			{
				id: 'http://example.org/images/plate.jpg',
				type: 'Image',
			},
		]);

		expect(media).toHaveLength(1);
		expect(media[0]).toMatchObject({
			url: 'http://example.org/images/plate.jpg',
			layerIndex: 2,
		});
	});

	it('builds an Image API 2 URL from the source service', () => {
		const media = getMediaForBodies({
			id: 'http://example.org/iiif/1/full/max/0/default.jpg',
			type: 'Image',
			format: 'image/jpeg',
			service: {
				'@id': 'http://example.org/iiif/1/',
				'@type': 'ImageService2',
			},
		});

		expect(media[0]).toMatchObject({
			format: 'JPEG',
			url: 'http://example.org/iiif/1/full/full/0/default.jpg',
		});
	});

	it('keeps non-image media untouched', () => {
		const media = getMediaForBodies({
			id: 'http://example.org/media/sample.mp4',
			type: 'Video',
			format: 'video/mp4',
		});

		expect(media[0]).toMatchObject({
			fileName: 'sample.mp4',
			format: 'MP4',
			type: 'Video',
			url: 'http://example.org/media/sample.mp4',
		});
	});
});
