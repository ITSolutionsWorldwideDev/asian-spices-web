export interface WishlistItem {
  id: string;
  name: string;
  image: string;
  base_price: number;
  oldPrice?: number;

  slug?: string;
  category_id?: string;
  category_slug?: string;
  subcategory_slug?: string;

  discount_type?: string;
  discount_value?: number;
  promo_code?: string;
}

export interface WishlistState {
  items: WishlistItem[];
  /** Local-only add (server sync via TanStack actions) */
  addToWishlist: (item: WishlistItem) => Promise<void>;
  /** Local-only remove */
  removeFromWishlist: (id: string) => Promise<void>;
  /** Local-only toggle */
  toggleWishlist: (item: WishlistItem) => Promise<void>;
  isInWishlist: (id: string) => boolean;
  setWishlist: (items: WishlistItem[]) => void;
  /** Local-only clear */
  clearWishlist: () => Promise<void>;
}
