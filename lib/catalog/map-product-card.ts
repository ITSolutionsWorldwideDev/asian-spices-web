// lib/product/map-product-card.ts
// Shared product shape for ProductCard (category listings + Explore The Collection)

export function mapProductCardData(items: any[]) {
  return (items || []).map((p: any) => {
    const catalogBase = Number(p.base_price || 0);
    const salePriceRaw =
      p.sale_price != null && p.sale_price !== "" ? Number(p.sale_price) : null;
    const discountValue = Number(p.discount_value);
    const hasDiscountMeta =
      p.discount_value != null &&
      p.discount_value !== "" &&
      !Number.isNaN(discountValue) &&
      discountValue > 0;
    // Real catalog sale only — not "another store is cheaper than base_price"
    const hasCatalogSale =
      salePriceRaw != null &&
      !Number.isNaN(salePriceRaw) &&
      catalogBase > 0 &&
      salePriceRaw < catalogBase;

    let offBadge = "";
    let oldPrice: number | null = null;

    if (hasCatalogSale || hasDiscountMeta) {
      oldPrice = catalogBase > 0 ? catalogBase : null;
      const comparePrice = hasCatalogSale ? salePriceRaw! : catalogBase;
      const rawSave =
        oldPrice != null && oldPrice > comparePrice ? oldPrice - comparePrice : 0;

      if (rawSave > 0 || hasDiscountMeta) {
        if (p.discount_type === "percentage" || p.discount_type === "Bulk") {
          offBadge =
            p.discount_value && p.discount_value !== "NaN"
              ? `${p.discount_value}% OFF`
              : oldPrice
                ? `${Math.round((rawSave / oldPrice) * 100)}% OFF`
                : "";
        } else if (p.discount_type === "fixed") {
          offBadge = `€${p.discount_value} OFF`;
        } else if (oldPrice && rawSave > 0) {
          offBadge = `${Math.round((rawSave / oldPrice) * 100)}% OFF`;
        }
      }
    }

    return {
      ...p,
      id: p.id,
      name: p.name,
      image: p.image,
      // Keep catalog base_price (flash / ProductCard VAT + discount need this)
      base_price: catalogBase,
      min_offered_price:
        p.min_offered_price != null && p.min_offered_price !== ""
          ? Number(p.min_offered_price)
          : null,
      oldPrice,
      off: offBadge,
      description: p.description || "",
      seller_name: p.seller_name || null,
    };
  });
}
