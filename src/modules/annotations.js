function getType(item) {
	return item?.type || item?.['@type'];
}

function withoutFragment(id) {
	return id.split('#')[0];
}

export function getLinkedResourceId(item) {
	if (!item) {
		return undefined;
	}

	const { source } = item;
	const sourceId = typeof source === 'string'
		? source
		: source?.id || source?.['@id'];

	if (sourceId) {
		const sourceType = typeof source === 'string'
			? undefined
			: getType(source);

		if (!sourceType || sourceType === 'Canvas' || sourceType === 'sc:Canvas') {
			return withoutFragment(sourceId);
		}
	}

	const type = getType(item);

	if (type === 'Canvas' || type === 'sc:Canvas') {
		const id = item.id || item['@id'];
		return id ? withoutFragment(id) : undefined;
	}

	return undefined;
}

export function isLinkBody(item) {
	const type = getType(item);

	return type === 'SpecificResource' || type === 'oa:SpecificResource'
		|| type === 'Canvas' || type === 'sc:Canvas';
}
