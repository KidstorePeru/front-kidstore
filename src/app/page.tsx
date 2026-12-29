import HomePageClient from "@/components/home/HomePageClient";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { fortniteClock } from "@/data/fortnite";
import { firstReviews } from "@/lib/reviewsServer";
import { HOME_DESCRIPTION, HOME_TITLE, pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";

// Se rehace cada 5 minutos: así llega ya con las ofertas con fecha y las reseñas del momento.
export const revalidate = 300;

export const metadata = pageMetadata({
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  path: "/",
});

export default async function HomePage() {
  const [initial, reviews] = await Promise.all([siteConfig(), firstReviews(3)]);
  return <VisibilityFromServer initial={initial}><HomePageClient clock={fortniteClock()} reviews={reviews} /></VisibilityFromServer>;
}
