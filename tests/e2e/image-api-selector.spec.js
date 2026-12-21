const cookbookManifest = '/iiif-cookbook/0040-image-rotation-service/manifest-service.json';
const presentation2Manifest = '/manifests/synthetic/image-api-selector-v2.json';
const syntheticManifest = '/manifests/synthetic/image-api-selector-v3.json';

function visitAndAssert(manifestUrl, callback, query = '') {
	cy.visit(`/?manifest=${Cypress.expose('iiifApiUrl')}${manifestUrl}${query}`);

	// Cypress’ afterEach hook (used for HTML validation) breaks tests
	// within nested promises, see api.spec.js
	cy.bypassAfterEach = true;

	cy.window().its('tify').then((tify) => {
		tify.ready.then(() => callback(tify));
	});
}

function getFirstItem(tify) {
	return tify.viewer.world.getItemAt(0);
}

describe('Image API Selector', () => {
	it('applies rotation from an ImageApiSelector', () => {
		visitAndAssert(cookbookManifest, (tify) => {
			const item = getFirstItem(tify);
			const bounds = item.getBoundsNoRotate();
			const { x, y } = item.source.dimensions;

			expect(item.getRotation()).to.equal(90);
			expect(bounds.width / bounds.height).to.be.closeTo(x / y, 0.01);
		});
	});

	it('restores ImageApiSelector from IIIF 2 manifests', () => {
		visitAndAssert(presentation2Manifest, (tify) => {
			expect(getFirstItem(tify).getRotation()).to.equal(90);
		});
	});

	it('does not overlap rotated pages', () => {
		visitAndAssert(syntheticManifest, (tify) => {
			const firstPage = tify.viewer.world.getItemAt(0).getBounds();
			const secondPage = tify.viewer.world.getItemAt(1).getBounds();

			expect(firstPage.x + firstPage.width).to.be.at.most(secondPage.x);
		}, '&tify={"pages":[1,2]}');
	});

	it('fits a rotated image into an explicit target', () => {
		visitAndAssert(syntheticManifest, (tify) => {
			const item = getFirstItem(tify);
			const bounds = item.getBounds();
			const boundingBox = bounds.getBoundingBox();
			const content = item.getBoundsNoRotate();

			expect(boundingBox.x).to.be.closeTo(0, 0.01);
			expect(boundingBox.y).to.be.closeTo(0, 0.01);
			expect(boundingBox.width).to.be.closeTo(8000 / 4032, 0.01);
			expect(boundingBox.height).to.be.closeTo(6546 / 4032, 0.01);
			expect(content.width / content.height).to.be.closeTo(4032 / 3024, 0.01);
		}, '&tify={"pages":[3]}');
	});

	it('loads a source given as URI', () => {
		// As on a real server, an image URL has no info.json
		cy.intercept('**/full/4032,3024/0/default.jpg/info.json', { statusCode: 404 });

		visitAndAssert(syntheticManifest, (tify) => {
			const bounds = getFirstItem(tify).getBounds();

			expect(bounds.width / bounds.height).to.be.closeTo(3024 / 4032, 0.01);
		}, '&tify={"pages":[4]}');
	});

	it('loads a plain image from a source given as URI', () => {
		cy.intercept('**/plain.jpg/info.json', { statusCode: 404 });

		visitAndAssert(syntheticManifest, (tify) => {
			const item = getFirstItem(tify);
			const bounds = item.getBounds();

			expect(item.source.dimensions.x).to.equal(400);
			expect(item.source.dimensions.y).to.equal(200);
			expect(bounds.width / bounds.height).to.be.closeTo(400 / 200, 0.01);
		}, '&tify={"pages":[7]}');
	});

	it('mirrors an image', () => {
		visitAndAssert(syntheticManifest, (tify) => {
			const item = getFirstItem(tify);

			expect(item.getRotation()).to.equal(90);
			expect(item.getFlip()).to.equal(true);
		}, '&tify={"pages":[5]}');
	});

	it('positions images on explicit targets', () => {
		visitAndAssert(syntheticManifest, (tify) => {
			const bounds = getFirstItem(tify).getBoundsNoRotate();

			expect(bounds.x).to.be.closeTo(100 / 4032, 0.001);
			expect(bounds.y).to.be.closeTo(200 / 4032, 0.001);
			expect(bounds.width).to.be.closeTo(300 / 4032, 0.001);
			expect(bounds.width / bounds.height).to.be.closeTo(4032 / 3024, 0.01);
		}, '&tify={"pages":[6]}');
	});

	it('links to the original image in export', () => {
		cy.visit(`/?manifest=${Cypress.expose('iiifApiUrl')}${cookbookManifest}`);

		cy.contains('Export').click();
		cy.get('.tify-export-link')
			.should('have.attr', 'href')
			.and('match', /\/full\/max\/0\/default\.jpg$/);
	});

	it('links to the original image in export for IIIF 2 manifests', () => {
		cy.visit(`/?manifest=${Cypress.expose('iiifApiUrl')}${presentation2Manifest}`);

		cy.contains('Export').click();
		cy.get('.tify-export-link')
			.should('have.attr', 'href')
			.and('match', /\/full\/full\/0\/default\.jpg$/);
	});
});
