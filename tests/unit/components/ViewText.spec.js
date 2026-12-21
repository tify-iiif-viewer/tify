import { mount } from '@vue/test-utils';

import ViewText from '../../../src/components/ViewText.vue';

import i18n from '../../../src/plugins/i18n';
import store from '../../../src/plugins/store';

import manifest from '../../iiif-api/data/manifests/synthetic/linking-annotation-specificresource-v3.json';

describe('ViewText', () => {
	function mountViewText(annotations) {
		const wrapper = mount(ViewText, {
			global: {
				plugins: [
					i18n,
					[store, {
						manifest,
						options: {
							language: 'en',
							pageLabelFormat: 'P : L',
							pages: [1],
						},
						rootElement: { addEventListener() {} },
					}],
				],
			},
		});

		wrapper.vm.$store.annotations[1] = annotations;
		return wrapper;
	}

	it('renders annotation text as link to the target page', async () => {
		const wrapper = mountViewText([
			{ id: 'link', html: 'Link to page 3', targetPage: 3 },
		]);
		await wrapper.vm.$nextTick();

		const link = wrapper.get('.tify-text-toggle');
		expect(link.element.tagName).toEqual('A');
		expect(link.text()).toEqual('Link to page 3');
	});

	it('renders block-level annotation markup inside the link', async () => {
		const wrapper = mountViewText([
			{ id: 'link', html: '<p>Link to page 4</p>', targetPage: 4 },
		]);
		await wrapper.vm.$nextTick();

		expect(wrapper.get('a.tify-text-toggle div p').text()).toEqual('Link to page 4');
	});

	it('renders the page name for links without text', async () => {
		const wrapper = mountViewText([
			{ id: 'link', html: '', targetPage: 2 },
		]);
		await wrapper.vm.$nextTick();

		expect(wrapper.get('.tify-text-toggle.-link .tify-page-name').text()).toEqual('2 : 002');
	});

	it('changes to the target page on click', async () => {
		const wrapper = mountViewText([
			{ id: 'link', html: 'Link to page 3', targetPage: 3 },
		]);
		await wrapper.vm.$nextTick();

		await wrapper.get('.tify-text-toggle').trigger('click');

		expect(wrapper.vm.$store.options.pages).toEqual([3]);
	});

	it('renders annotations without target page as toggle', async () => {
		const wrapper = mountViewText([
			{ id: 'annotation', html: 'Text annotation' },
		]);
		await wrapper.vm.$nextTick();

		const toggle = wrapper.get('.tify-text-toggle');
		expect(toggle.attributes('role')).toEqual('button');
		expect(toggle.text()).toEqual('Text annotation');
	});
});
