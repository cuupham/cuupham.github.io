export const ASSET_ORIGIN = 'https://tobirift-assets.m-y-m-t.workers.dev';
export const assetUrl = path => `${ASSET_ORIGIN}/${path.replace(/^\/+/, '')}`;
