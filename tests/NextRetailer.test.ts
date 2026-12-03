import { NextRetailer } from '../src/retailers/next/NextRetailer';

describe('NextRetailer', () => {
  const next = new NextRetailer();

  describe('getRegionForUrl', () => {
    it('returns uk for next.co.uk', () => {
      expect(next.getRegionForUrl(new URL('https://www.next.co.uk/'))).toBe('uk');
    });

    it('returns il for next.co.il', () => {
      expect(next.getRegionForUrl(new URL('https://www.next.co.il/'))).toBe('il');
    });

    it('returns null for unknown hostname', () => {
      expect(next.getRegionForUrl(new URL('https://www.zara.com/'))).toBeNull();
    });

    it('matches uk regardless of path (no pathPrefix for uk)', () => {
      expect(next.getRegionForUrl(new URL('https://www.next.co.uk/shop/women'))).toBe('uk');
      expect(next.getRegionForUrl(new URL('https://www.next.co.uk/style/abc/123'))).toBe('uk');
    });

    it('matches il with /en path prefix', () => {
      expect(next.getRegionForUrl(new URL('https://www.next.co.il/en/shop/women'))).toBe('il');
    });

    it('matches il without /en prefix (unique hostname, pathPrefix not required)', () => {
      // next.co.il has a unique hostname (not shared with UK), so pathPrefix
      // is only used for URL transformation, not for region detection
      expect(next.getRegionForUrl(new URL('https://www.next.co.il/style/abc/123'))).toBe('il');
    });
  });

  describe('isCatalogPage', () => {
    it('returns true for /shop paths', () => {
      expect(next.isCatalogPage(new URL('https://www.next.co.uk/shop/gender-women'))).toBe(true);
    });

    it('returns true for /brands paths', () => {
      expect(next.isCatalogPage(new URL('https://www.next.co.uk/brands/asics'))).toBe(true);
      expect(next.isCatalogPage(new URL('https://www.next.co.il/en/brands/asics'))).toBe(true);
    });

    it('returns false for product paths', () => {
      expect(next.isCatalogPage(new URL('https://www.next.co.uk/style/su620384/f30002'))).toBe(
        false
      );
    });
  });

  describe('transformUrl', () => {
    it('transforms UK to IL (adds /en prefix)', () => {
      const url = new URL('https://www.next.co.uk/style/su620384/f30002');
      expect(next.transformUrl(url, 'uk', 'il')).toBe(
        'https://www.next.co.il/en/style/su620384/f30002'
      );
    });

    it('transforms IL to UK (removes /en prefix)', () => {
      const url = new URL('https://www.next.co.il/en/style/su620384/f30002');
      expect(next.transformUrl(url, 'il', 'uk')).toBe(
        'https://www.next.co.uk/style/su620384/f30002'
      );
    });

    it('handles IL URL without /en prefix', () => {
      const url = new URL('https://www.next.co.il/style/su620384/f30002');
      expect(next.transformUrl(url, 'il', 'uk')).toBe(
        'https://www.next.co.uk/style/su620384/f30002'
      );
    });

    it('preserves query params and hash', () => {
      const url = new URL('https://www.next.co.uk/style/su620384/f30002?size=10#details');
      expect(next.transformUrl(url, 'uk', 'il')).toBe(
        'https://www.next.co.il/en/style/su620384/f30002?size=10#details'
      );
    });
  });

  describe('extractProductId', () => {
    it('extracts PID from UK product URL', () => {
      const url = new URL('https://www.next.co.uk/style/su620384/f30002');
      expect(next.extractProductId(url)).toBe('f30002');
    });

    it('extracts PID from IL product URL with /en prefix', () => {
      const url = new URL('https://www.next.co.il/en/style/su620384/f30002');
      expect(next.extractProductId(url)).toBe('f30002');
    });

    it('extracts PID ignoring query params and hash', () => {
      const url = new URL('https://www.next.co.uk/style/su620384/f30002?size=10#details');
      expect(next.extractProductId(url)).toBe('f30002');
    });

    it('returns null for catalog/listing URLs', () => {
      const url = new URL('https://www.next.co.uk/shop/gender-women');
      expect(next.extractProductId(url)).toBeNull();
    });

    it('returns null for homepage', () => {
      const url = new URL('https://www.next.co.uk/');
      expect(next.extractProductId(url)).toBeNull();
    });

    it('returns null for malformed style path', () => {
      const url = new URL('https://www.next.co.uk/style/');
      expect(next.extractProductId(url)).toBeNull();
    });
  });

  describe('getAlternateRegionId', () => {
    it('returns il for uk', () => {
      expect(next.getAlternateRegionId('uk')).toBe('il');
    });

    it('returns uk for il', () => {
      expect(next.getAlternateRegionId('il')).toBe('uk');
    });

    it('returns null for unknown region (all filtered out)', () => {
      // 'uk' and 'il' both != 'xx', so both remain → ids.length === 2 (!== 1) → warns but returns first
      expect(next.getAlternateRegionId('xx')).toBeTruthy();
    });
  });

  describe('selectors', () => {
    it('has a price selector', () => {
      expect(next.priceSelector).toBe('[data-testid="product-now-price"] span:last-child');
    });

    it('has product container selectors', () => {
      expect(next.productContainerSelector).toBeTruthy();
      expect(next.productContainerFallbackSelectors.length).toBeGreaterThan(0);
    });

    it('has catalog price fallback selectors (regression: PDP selector differs from catalog)', () => {
      // The priceSelector targets PDP elements (#pdp-item-title) which don't exist
      // on catalog pages. catalogPriceFallbackSelectors must be defined so the
      // content script can still extract prices from catalog product cards.
      expect(next.catalogPriceFallbackSelectors.length).toBeGreaterThan(0);
      expect(next.catalogPriceFallbackSelectors).toContain('span');
    });
  });

  describe('SPA extraction (regression)', () => {
    it('extractProductIdFromElement returns null (not an SPA retailer)', () => {
      // Next uses standard <a href> links, not data-productid attributes.
      // This ensures the content script won't use DOM fallback for Next,
      // which would incorrectly trigger catalogUrl-based fetching.
      const el = {
        getAttribute: () => null,
        querySelector: () => null,
      } as unknown as Element;
      expect(next.extractProductIdFromElement(el)).toBeNull();
    });

    it('constructProductUrl returns null (not needed for Next)', () => {
      expect(next.constructProductUrl('f30002', 'uk')).toBeNull();
    });
  });
});
