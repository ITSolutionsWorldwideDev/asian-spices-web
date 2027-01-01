import Cart from "@/components/features/cart/Cart";
import { resolveCountry } from "@/lib/commerce/country";
import { loadHomeBundleDeals } from "@/lib/commerce/home-bundles";
import React from "react";

const page = async () => {
  const country = await resolveCountry();
  const initialBundles = await loadHomeBundleDeals(country).catch(() => []);

  return (
    <div>
      <Cart initialBundles={initialBundles} />
    </div>
  );
};

export default page;
