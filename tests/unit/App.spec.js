import { mount } from '@vue/test-utils';

import pkg from '../../package.json';

import App from '../../src/App.vue';

import api from '../../src/plugins/api';
import defaultOptions from '../../src/config';
import store from '../../src/plugins/store';
import i18n from '../../src/plugins/i18n';

describe('setLanguage', () => {
	// Mock getComputedStyle, which does not exist in Node
	window.getComputedStyle = () => ({ content: '' });

	const { vm } = mount(App, {
		global: {
			plugins: [
				[api, { instance: this }],
				i18n,
				store,
			],
		},
		props: {
			readyPromise: {},
		},
	});

	vm.$store.options = defaultOptions;
	vm.$store.options.translationsDirUrl = 'translations';

	// Replace fetchJson to return a mock object
	vm.$store.fetchJson = (url) => new Promise((resolve, reject) => {
		if (url === `translations/de.json?${pkg.version}`) {
			resolve({ $language: 'Deutsch' });
		} else {
			reject(new Error());
		}
	});

	it('loads the translation and changes the language', async () => {
		const result = await vm.setLanguage('de');
		expect(result).toEqual('de');
	});

	it('throws an error when the translation cannot be loaded', async () => {
		try {
			await vm.setLanguage('-_-');
		} catch {
			expect(vm.$store.errors.values().next()).toContain('Error loading translation for “-_-”');
		}
	});
});

describe('manifest errors', () => {
	it('translates a parse error even when the translation arrives later', async () => {
		const wrapper = mount(App, {
			global: {
				plugins: [[api, { instance: {} }], i18n, store],
			},
			props: { readyPromise: {} },
		});
		const { vm } = wrapper;
		vm.$store.clearErrors();
		vm.$store.options = { ...defaultOptions, language: 'en', translationsDirUrl: 'translations' };
		vm.$store.fetchJson = async () => ({ type: 'Canvas' });

		const message = 'Error parsing the IIIF Presentation manifest';
		await expect(vm.$store.loadManifest('/manifest')).rejects.toBe(message);
		const errors = wrapper.get('.tify-error-messages');
		expect(errors.text()).toBe(message);

		vm.$store.fetchJson = async () => ({ [message]: 'Test translation' });
		await vm.setLanguage('de');
		expect(errors.text()).toBe('Test translation');

		vm.$store.fetchJson = async () => ({});
		await vm.setLanguage('fr');
		expect(errors.text()).toBe(message);
		wrapper.unmount();
	});
});
