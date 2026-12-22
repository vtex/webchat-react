import { buildBackInStockPreview } from './backInStockPreview';

describe('buildBackInStockPreview', () => {
  describe('intelligent-search', () => {
    const rawProduct = {
      productName: 'Cool Shoe',
      items: [
        {
          itemId: '27',
          name: 'Cool Shoe Blue XS',
          images: [{ imageUrl: 'https://cdn.test/blue-xs.jpg' }],
          variations: [
            { name: 'Color', values: ['Blue'] },
            { name: 'Size', values: ['XS'] },
          ],
        },
        {
          itemId: '28',
          name: 'Cool Shoe Red L',
          images: [{ imageUrl: 'javascript:alert(1)' }],
          variations: [],
        },
      ],
    };

    it('joins the variation values of the selected SKU', () => {
      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'intelligent-search',
          skuId: '27',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: 'Blue · XS',
        imageUrl: 'https://cdn.test/blue-xs.jpg',
      });
    });

    it('falls back to the SKU name and drops a non-web image URL', () => {
      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'intelligent-search',
          skuId: '28',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: 'Cool Shoe Red L',
        imageUrl: null,
      });
    });

    it('returns no variation or image for an unknown SKU', () => {
      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'intelligent-search',
          skuId: '99',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: null,
        imageUrl: null,
      });
    });
  });

  describe('catalog', () => {
    it('reads the values stored under each variation name', () => {
      const rawProduct = {
        productName: 'Cool Shoe',
        items: [
          {
            itemId: '27',
            name: 'Cool Shoe Blue',
            variations: ['Color'],
            Color: ['Blue'],
            images: [{ imageUrl: '//cdn.test/blue.jpg' }],
          },
        ],
      };

      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'catalog',
          skuId: '27',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: 'Blue',
        imageUrl: 'https://cdn.test/blue.jpg',
      });
    });

    it('leaves the variation empty when the SKU name equals the product name', () => {
      const rawProduct = {
        productName: 'Cool Shoe',
        items: [{ itemId: '27', name: 'Cool Shoe', variations: [] }],
      };

      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'catalog',
          skuId: '27',
          productName: 'Cool Shoe',
        }).variationLabel,
      ).toBeNull();
    });
  });

  describe('ld+json', () => {
    it('uses the variant name and image', () => {
      const rawProduct = {
        name: 'Cool Shoe',
        image: 'https://cdn.test/product.jpg',
        hasVariant: [
          {
            sku: '27',
            name: 'Cool Shoe - Blue',
            image: ['https://cdn.test/blue.jpg'],
          },
        ],
      };

      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'ld+json',
          skuId: '27',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: 'Cool Shoe - Blue',
        imageUrl: 'https://cdn.test/blue.jpg',
      });
    });

    it('falls back to the product image without a matching variant', () => {
      const rawProduct = {
        name: 'Cool Shoe',
        image: 'https://cdn.test/product.jpg',
      };

      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'ld+json',
          skuId: '27',
          productName: '',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: null,
        imageUrl: 'https://cdn.test/product.jpg',
      });
    });
  });

  describe('next-data', () => {
    const rawProduct = {
      sku: '27',
      name: 'Cool Shoe Blue',
      image: [{ url: 'https://cdn.test/blue.jpg' }],
      isVariantOf: {
        name: 'Cool Shoe',
        skuVariants: {
          allVariantProducts: [
            { sku: '27', name: 'Cool Shoe Blue' },
            { sku: '28', name: 'Cool Shoe Red' },
          ],
        },
      },
    };

    it('uses the variant name for another SKU', () => {
      expect(
        buildBackInStockPreview({
          rawProduct,
          source: 'next-data',
          skuId: '28',
          productName: 'Cool Shoe',
        }),
      ).toEqual({
        productName: 'Cool Shoe',
        variationLabel: 'Cool Shoe Red',
        imageUrl: 'https://cdn.test/blue.jpg',
      });
    });

    it('uses the current product name when the variant list is empty', () => {
      expect(
        buildBackInStockPreview({
          rawProduct: { ...rawProduct, isVariantOf: { name: 'Cool Shoe' } },
          source: 'next-data',
          skuId: '27',
          productName: 'Cool Shoe',
        }).variationLabel,
      ).toBe('Cool Shoe Blue');
    });
  });

  it('returns only the name for an unknown source or a non-object product', () => {
    expect(
      buildBackInStockPreview({
        rawProduct: { name: 'Cool Shoe' },
        source: 'unknown',
        skuId: '27',
        productName: 'Cool Shoe',
      }),
    ).toEqual({
      productName: 'Cool Shoe',
      variationLabel: null,
      imageUrl: null,
    });
    expect(
      buildBackInStockPreview({
        rawProduct: null,
        source: 'catalog',
        skuId: '27',
        productName: '',
      }),
    ).toEqual({ productName: '', variationLabel: null, imageUrl: null });
  });
});
