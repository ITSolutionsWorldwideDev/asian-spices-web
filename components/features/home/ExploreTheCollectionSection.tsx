import { getShopCategories } from "@/lib/dbactions/categories";
import ExploreTheCollection from "./ExploreTheCollection";

/** Server wrapper — seeds category tabs so SSR matches the client (no hydration mismatch). */
export default async function ExploreTheCollectionSection() {
  const initialCategories = await getShopCategories();
  return <ExploreTheCollection initialCategories={initialCategories} />;
}
