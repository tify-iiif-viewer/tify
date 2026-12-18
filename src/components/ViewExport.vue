<script>
import {
	getServiceType, getSource, getType, isImageService,
} from '../modules/iiif';

export default {
	data() {
		return {
			otherItems: [],
			perElementPdfLinksVisible: false,
		};
	},
	computed: {
		hasElementPdfLinks() {
			if (!this.$store.manifest.structures?.[0]?.rendering) {
				return false;
			}

			const renderings = this.$store.manifest.structures[0].rendering;

			return renderings.some((rendering) => rendering.format && rendering.format === 'application/pdf');
		},
		media() {
			const media = [];

			this.$store.options.pages.filter((page) => page > 0).forEach((page) => {
				const items = this.$store.manifest.items[page - 1].items?.[0]?.items;

				items?.forEach((item, itemIndex) => {
					const resources = [].concat(item.body?.items ?? item.body ?? []).filter(Boolean);

					resources.forEach((rawResource, layerIndex) => {
						// A SpecificResource body (e.g. carrying an ImageApiSelector) has
						// no id/format/service of its own; export always links to the
						// untransformed original at .source
						const { source, isUri } = getSource(rawResource) ?? {};
						if (!source?.id) {
							return;
						}

						const resourceType = getType(source.type ?? (isUri ? undefined : rawResource.type));
						const isImage = resourceType === 'Image'
							|| resourceType?.startsWith('ImageService')
							|| isUri;
						const idExtension = source.id.split(/[?#]/)[0]
							.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase();
						const extension = source.format?.split('/')[1] ?? idExtension;

						const medium = {
							fileName: source.id.split('/').at(-1),
							format: extension?.toUpperCase(),
							label: rawResource.label || source.label,
							type: isImage ? 'Image' : (resourceType ?? rawResource.type),
							url: source.id,
							page,
							itemIndex,
							layerIndex,
						};

						if (isImage && isImageService(source)) {
							const service = [].concat(source.service ?? { id: source.id, type: source.type })[0];
							const serviceType = getServiceType(service);
							const serviceId = service.id || service['@id'];
							const quality = ['ImageService2', 'ImageService3'].includes(serviceType)
								? 'default'
								: 'native';
							const size = serviceType === 'ImageService3' ? 'max' : 'full';
							const format = extension === 'jpeg' ? 'jpg' : (extension || 'jpg');
							const slash = serviceId.at(-1) === '/' ? '' : '/';

							medium.url = `${serviceId}${slash}full/${size}/0/${quality}.${format}`;
						}

						media.push(medium);
					});
				});
			});

			return media;
		},
		pages() {
			return this.$store.options.pages.filter((page) => page > 0);
		},
		renderings() {
			return [].concat(this.$store.manifest.rendering || []);
		},
	},
};
</script>

<template>
	<section
		class="tify-export"
		tabindex="0"
	>
		<h2 class="tify-sr-only">
			{{ $translate('Export [noun]') }}
		</h2>

		<div
			v-if="$store.manifest"
			class="tify-export-section -links"
		>
			<h3>{{ $translate('Media Files') }}</h3>
			<ul class="tify-export-list">
				<li
					v-for="medium in media"
					:key="[medium.page, medium.itemIndex, medium.layerIndex].join('-')"
				>
					<!-- NOTE: The download attribute is only honored for same-origin URLs -->
					<a
						:href="medium.url"
						class="tify-export-link"
						download
						rel="noopener noreferrer"
						target="_blank"
					>
						<span class="tify-export-link-media">
							<img
								v-if="$store.getThumbnailUrl(medium.page, 96, medium.itemIndex, medium.layerIndex)"
								:src="$store.getThumbnailUrl(medium.page, 96, medium.itemIndex, medium.layerIndex)"
								alt=""
							>
							<IconWaveform v-else-if="medium.type === 'Sound'" />
							<IconFilmstrip v-else-if="medium.type === 'Video'" />
						</span>

						<span class="tify-export-link-text">
							<PageName
								:number="medium.page"
								:wrap="true"
							/>
							<span
								v-if="medium.label"
								class="tify-export-link-hint"
							>
								{{ $store.localize(medium.label) }}
							</span>
							<span class="tify-export-link-format">
								<template v-if="medium.type === 'Sound'">
									{{ $translate('Audio') }} &middot;
								</template>
								<template v-else-if="medium.type === 'Video'">
									{{ $translate('Video') }} &middot;
								</template>
								<template v-else-if="medium.type === 'Image'">
									{{ $translate('Image') }} &middot;
								</template>
								{{ medium.format }}
							</span>
						</span>
					</a>
				</li>
			</ul>
		</div>

		<div
			v-if="$store.manifest?.rendering"
			class="tify-export-section -renderings"
		>
			<h3>{{ $translate('Renderings') }}</h3>
			<ul class="tify-list">
				<li
					v-for="item in renderings"
					:key="item.id"
				>
					<a :href="item.id">{{ $store.localize(item.label) }}</a>
				</li>
			</ul>

			<div
				v-if="hasElementPdfLinks"
				class="tify-export-container"
			>
				<button
					type="button"
					class="tify-export-toggle"
					:class="{ '-close': perElementPdfLinksVisible }"
					:aria-controls="$getId('export-pdf-list')"
					:aria-expanded="perElementPdfLinksVisible"
					:aria-label="perElementPdfLinksVisible ? $translate('Close PDF list') : null"
					@click="perElementPdfLinksVisible = !perElementPdfLinksVisible"
				>
					<template v-if="!perElementPdfLinksVisible">
						{{ $translate('PDFs for each element') }}
					</template>
					<template v-else>
						<IconClose />
					</template>
				</button>
				<div
					v-show="perElementPdfLinksVisible"
					:id="$getId('export-pdf-list')"
					class="tify-export-toc"
				>
					<h4>{{ $translate('PDFs for each element') }}</h4>
					<TocList
						ref="children"
						purpose="pdf"
						:level="0"
						:structures="$store.structures"
					/>
				</div>
			</div>
		</div>

		<div class="tify-export-section -iiif">
			<h3>IIIF</h3>
			<ul class="tify-list">
				<li v-if="$store.options.childManifestUrl">
					<a
						:href="$store.options.childManifestUrl"
						download="manifest.json"
					>
						{{ $translate('IIIF manifest (current document)') }}
					</a>
				</li>
				<li>
					<a
						:href="$store.options.manifestUrl"
						download="manifest.json"
					>
						{{ $translate($store.collection ? 'IIIF manifest (collection)' : 'IIIF manifest') }}
					</a>
				</li>
			</ul>
		</div>

		<div
			v-if="$store.manifest?.seeAlso?.length"
			class="tify-export-section -other"
		>
			<h3>{{ $translate('Other Formats') }}</h3>
			<ul class="tify-list">
				<li
					v-for="item in $store.manifest.seeAlso"
					:key="item.id"
				>
					<a
						:href="item.id"
						download
					>
						{{ item.label ? $store.localize(item.label) : item.id }}
					</a>
				</li>
			</ul>
		</div>
	</section>
</template>
