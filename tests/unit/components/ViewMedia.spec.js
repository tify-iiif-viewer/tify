import ViewMedia from '../../../src/components/ViewMedia.vue';
import { getRotatedSize } from '../../../src/modules/iiif';

const { getLayout } = ViewMedia.methods;

describe('getLayout', () => {
	it('keeps non-rotated images in flow layout', () => {
		expect(getLayout({
			tileSource: { width: 1523, height: 2105 },
			canvasWidth: 1523,
			canvasHeight: 2105,
			initialSize: 1523,
			isVertical: false,
		})).toMatchObject({
			degrees: 0,
			flipped: false,
			hasRotation: false,
			hasTarget: false,
			targetRect: null,
			footprint: 1,
			size: 1,
		});
	});

	it('positions non-rotated targets in the canvas coordinate system', () => {
		const layout = getLayout({
			tileSource: { width: 500, height: 1000 },
			target: 'http://example.org/canvas/1#xywh=100,200,300,400',
			canvasWidth: 1000,
			canvasHeight: 2000,
			initialSize: 500,
			isVertical: false,
		});

		expect(layout.hasRotation).toEqual(false);
		expect(layout.hasTarget).toEqual(true);
		expect(layout.targetRect).toEqual({
			x: 0.2,
			y: 0.4,
			width: 0.6,
			height: 0.8,
		});
		expect(layout.contentWidth).toBeCloseTo(0.4, 5);
		expect(layout.contentHeight).toBeCloseTo(0.8, 5);
	});

	it('fits rotated content into a #xywh target', () => {
		// 3381 x 5041 rotated by 350 degrees has a rotated bounding box of
		// roughly 4204 x 5551 and must be scaled up to the 7487 x 9885 target
		const layout = getLayout({
			tileSource: { width: 3381, height: 5041, degrees: 350 },
			target: 'http://example.org/canvas/1#xywh=0,0,7487,9885',
			canvasWidth: 7487,
			canvasHeight: 9885,
			initialSize: 3381,
			isVertical: false,
		});

		expect(layout.hasRotation).toEqual(true);
		expect(layout.hasTarget).toEqual(true);
		expect(layout.contentWidth / layout.contentHeight).toBeCloseTo(3381 / 5041, 5);
		expect(layout.contentWidth).toBeCloseTo(1.781, 3);
		expect(layout.targetRect.width).toBeCloseTo(7487 / 3381, 5);
		expect(layout.targetRect.height).toBeCloseTo(9885 / 3381, 5);
		expect(layout.footprint).toBeCloseTo(7487 / 3381, 5);

		const rotated = getRotatedSize(layout.contentWidth, layout.contentHeight, 350);

		expect(rotated.width).toBeCloseTo(layout.targetRect.width, 3);
		expect(rotated.height).toBeCloseTo(layout.targetRect.height, 3);
	});

	it('fits a non-90° rotation into the target bounding box', () => {
		const layout = getLayout({
			tileSource: { width: 4743, height: 7129, degrees: 20 },
			target: 'http://example.org/canvas/1#xywh=2769,2048,6895,8321',
			canvasWidth: 8588,
			canvasHeight: 9885,
			initialSize: 4743,
			isVertical: false,
		});

		const rotated = getRotatedSize(layout.contentWidth, layout.contentHeight, 20);

		expect(rotated.width).toBeCloseTo(layout.targetRect.width, 5);
		expect(rotated.height).toBeCloseTo(layout.targetRect.height, 5);
	});

	it('uses the whole canvas as target without a #xywh target', () => {
		const layout = getLayout({
			tileSource: { width: 1523, height: 2105, degrees: 90 },
			canvasWidth: 2105,
			canvasHeight: 1523,
			initialSize: 1523,
			isVertical: false,
		});

		expect(layout.hasRotation).toEqual(true);
		expect(layout.hasTarget).toEqual(false);
		expect(layout.targetRect.width).toBeCloseTo(2105 / 1523, 5);
		expect(layout.targetRect.height).toBeCloseTo(1523 / 1523, 5);
		expect(layout.contentWidth).toBeCloseTo(1, 5);
		expect(layout.contentHeight).toBeCloseTo(2105 / 1523, 5);
		expect(layout.footprint).toBeCloseTo(2105 / 1523, 5);
		expect(layout.size).toBeCloseTo(2105 / 1523, 5);
	});

	it('uses the height for vertical viewing directions', () => {
		const layout = getLayout({
			tileSource: { width: 1523, height: 2105, degrees: 90 },
			canvasWidth: 2105,
			canvasHeight: 1523,
			initialSize: 1523,
			isVertical: true,
		});

		expect(layout.contentWidth).toBeCloseTo(1, 5);
		expect(layout.contentHeight).toBeCloseTo(2105 / 1523, 5);
		expect(layout.footprint).toBeCloseTo(1, 5);
		expect(layout.size).toBeCloseTo(1, 5);
	});

	it('scales rotated content to fit a small target', () => {
		const layout = getLayout({
			tileSource: { width: 1000, height: 500, degrees: 90 },
			target: 'http://example.org/canvas/1#xywh=0,0,100,100',
			canvasWidth: 1000,
			canvasHeight: 500,
			initialSize: 1000,
			isVertical: false,
		});

		expect(layout.contentWidth).toBeCloseTo(0.1, 5);
		expect(layout.contentHeight).toBeCloseTo(0.05, 5);
	});
});
