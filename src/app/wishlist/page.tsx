import WishlistPageClient from "@/components/wishlist/WishlistPageClient";
import { pageMetadata } from "@/lib/seo";

// Lista personal de cada cliente: no la indexan los buscadores.
export const metadata = pageMetadata({
  title: "Lista de deseos — KidStore",
  description: "Los productos que guardaste en KidStore.",
  path: "/wishlist",
  noIndex: true,
});

export default function WishlistPage() {
  return <WishlistPageClient />;
}
