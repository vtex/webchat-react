export interface BackInStockPreview {
  productName: string;
  variationLabel: string | null;
  imageUrl: string | null;
}

export interface BuildBackInStockPreviewInput {
  rawProduct: unknown;
  source: string;
  skuId: string;
  productName: string;
}

type UnknownRecord = Record<string, unknown>;

const VARIATION_SEPARATOR = ' · ';

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  return '';
}

// Host-page image URLs end up in <img src>, so only web URLs are kept.
function toSafeImageUrl(value: unknown): string | null {
  const text = asText(value);
  if (text.startsWith('//')) return `https:${text}`;
  return /^https?:\/\//i.test(text) ? text : null;
}

function firstImageUrl(value: unknown): string | null {
  if (typeof value === 'string') return toSafeImageUrl(value);
  for (const entry of asArray(value)) {
    const url = isRecord(entry)
      ? toSafeImageUrl(entry.imageUrl ?? entry.url ?? entry.contentUrl)
      : toSafeImageUrl(entry);
    if (url) return url;
  }
  return null;
}

function isSameSku(candidate: unknown, skuId: string): boolean {
  const text = asText(candidate);
  return text !== '' && text === skuId;
}

function distinctLabel(label: string, productName: string): string | null {
  return label !== '' && label !== productName ? label : null;
}

// Intelligent Search returns `variations: [{ name, values }]`; the legacy
// Catalog API returns `variations: ['Color']` with the values under item.Color.
function variationValues(item: UnknownRecord): string[] {
  return asArray(item.variations).flatMap((variation) => {
    if (isRecord(variation)) return asArray(variation.values).map(asText);
    const name = asText(variation);
    return name ? asArray(item[name]).map(asText) : [];
  });
}

function previewFromSkuItems(
  rawProduct: UnknownRecord,
  skuId: string,
  productName: string,
): Omit<BackInStockPreview, 'productName'> {
  const item = asArray(rawProduct.items)
    .filter(isRecord)
    .find((candidate) => isSameSku(candidate.itemId, skuId));
  if (!item) return { variationLabel: null, imageUrl: null };

  const values = variationValues(item).filter(Boolean);
  const variationLabel =
    values.length > 0
      ? values.join(VARIATION_SEPARATOR)
      : distinctLabel(asText(item.name), productName);

  return { variationLabel, imageUrl: firstImageUrl(item.images) };
}

function previewFromLdJson(
  rawProduct: UnknownRecord,
  skuId: string,
  productName: string,
): Omit<BackInStockPreview, 'productName'> {
  const variant = asArray(rawProduct.hasVariant)
    .filter(isRecord)
    .find((candidate) => isSameSku(candidate.sku, skuId));

  return {
    variationLabel: variant
      ? distinctLabel(asText(variant.name), productName)
      : null,
    imageUrl: firstImageUrl(variant?.image) ?? firstImageUrl(rawProduct.image),
  };
}

function previewFromNextData(
  rawProduct: UnknownRecord,
  skuId: string,
  productName: string,
): Omit<BackInStockPreview, 'productName'> {
  const isVariantOf = isRecord(rawProduct.isVariantOf)
    ? rawProduct.isVariantOf
    : {};
  const skuVariants = isRecord(isVariantOf.skuVariants)
    ? isVariantOf.skuVariants
    : {};
  const variant = asArray(skuVariants.allVariantProducts)
    .filter(isRecord)
    .find(
      (candidate) =>
        isSameSku(candidate.sku, skuId) ||
        isSameSku(candidate.productID, skuId),
    );
  const isCurrentSku =
    isSameSku(rawProduct.sku, skuId) || isSameSku(rawProduct.id, skuId);
  const currentName = isCurrentSku ? asText(rawProduct.name) : '';

  return {
    variationLabel: distinctLabel(
      asText(variant?.name) || currentName,
      productName,
    ),
    imageUrl: firstImageUrl(variant?.image) ?? firstImageUrl(rawProduct.image),
  };
}

const PREVIEW_READERS: Record<
  string,
  (
    rawProduct: UnknownRecord,
    skuId: string,
    productName: string,
  ) => Omit<BackInStockPreview, 'productName'>
> = {
  'intelligent-search': previewFromSkuItems,
  catalog: previewFromSkuItems,
  'ld+json': previewFromLdJson,
  'next-data': previewFromNextData,
};

export function buildBackInStockPreview({
  rawProduct,
  source,
  skuId,
  productName,
}: BuildBackInStockPreviewInput): BackInStockPreview {
  const resolvedName =
    productName ||
    (isRecord(rawProduct)
      ? asText(rawProduct.productName) || asText(rawProduct.name)
      : '');
  const readPreview = PREVIEW_READERS[source];

  if (!isRecord(rawProduct) || !readPreview) {
    return { productName: resolvedName, variationLabel: null, imageUrl: null };
  }

  return {
    productName: resolvedName,
    ...readPreview(rawProduct, asText(skuId), resolvedName),
  };
}
