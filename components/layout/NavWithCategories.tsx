import { getShopCategories } from "@/lib/dbactions/categories";
import Nav from "@/components/layout/Nav";

/** Server wrapper — loads categories so Shop by Category works with JS off */
export default async function NavWithCategories() {
  const initialShopCategories = await getShopCategories();
  return <Nav initialShopCategories={initialShopCategories} />;
}
