describe('IIIF Cookbook 0022: Linking with a hotspot', () => {
	before(() => {
		cy.visit(
			`/?manifest=${Cypress.expose('iiifApiUrl')}/iiif-cookbook/0022-linking-with-a-hotspot/manifest.json`
			+ '&tify={"pages":[1],"view":"text"}',
		);
	});

	it('links the annotation to the target canvas', () => {
		cy.contains('a.tify-text-toggle', 'A link to a close up of Gänseliesel-Brunnen fountain.')
			.should('be.visible')
			.click();

		cy.get('.tify-page-select > button').should('contain', '2');
	});
});
