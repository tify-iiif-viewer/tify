/**
 * Linking annotations
 *
 * IIIF manifests can contain annotations with `motivation: "linking"` that link
 * from one canvas to another. These annotations use a TextualBody for the link
 * text and a SpecificResource (IIIF 3) or a Canvas body (IIIF 2) for the target.
 * Without a TextualBody, the target's page label is rendered as the link text.
 *
 * See: https://www.w3.org/TR/annotation-model/#specific-resources
 * See: https://www.w3.org/TR/annotation-vocab/#linking
 */
describe('Linking annotations', () => {
	function visit(manifest, params) {
		cy.visit(
			`/?manifest=${Cypress.expose('iiifApiUrl')}/manifests/synthetic/${manifest}.json&tify=${params}`,
		);
	}

	it('links annotation text to the canvas it references', () => {
		visit('linking-annotation-specificresource-v3', '{"pages":[1],"view":"text"}');

		cy.contains('a.tify-text-toggle', 'Link to page 3').click();

		cy.get('.tify-page-select > button').should('contain', '3');
		cy.contains('a.tify-text-toggle', 'Link to page 1').should('be.visible');
	});

	it('keeps block-level annotation markup inside the link', () => {
		visit('linking-annotation-specificresource-v3', '{"pages":[1],"view":"text"}');

		cy.get('a.tify-text-toggle p').contains('Link to page 4').click();

		cy.get('.tify-page-select > button').should('contain', '4');
	});

	it('links back from the target page', () => {
		visit('linking-annotation-specificresource-v3', '{"pages":[3],"view":"text"}');

		cy.contains('a.tify-text-toggle', 'Link to page 1').click();

		cy.get('.tify-page-select > button').should('contain', '1');
	});

	it('labels canvas links without text by their page label', () => {
		visit('linking-annotation-specificresource-v3', '{"pages":[4],"view":"text"}');

		cy.contains('a.tify-text-toggle', '002').click();

		cy.get('.tify-page-select > button').should('contain', '2');
	});

	it('does not request annotation or canvas URLs as text', () => {
		cy.intercept('GET', '**/link-to-*').as('annotationUrl');
		cy.intercept('GET', '**/linking-annotation-v3/canvas-00*').as('canvasUrl');

		visit('linking-annotation-specificresource-v3', '{"pages":[1],"view":"text"}');

		cy.contains('a.tify-text-toggle', 'Link to page 3');

		cy.get('@annotationUrl.all').should('have.length', 0);
		cy.get('@canvasUrl.all').should('have.length', 0);
	});

	it('links canvas bodies of IIIF 2 manifests', () => {
		visit('linking-annotation-specificresource-v2', '{"pages":[1],"view":"text"}');

		cy.get('a.tify-text-toggle').should('have.length', 1).click();

		cy.get('.tify-page-select > button').should('contain', '2');
	});
});
