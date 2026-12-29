// Página de compra de una pestaña (o de un producto: la misma, con él ya elegido). Aquí, en el servidor, se decide qué
// plantilla usa cada juego y qué datos recibe Google (lib/gameSchema.ts). Fortnite tiene las suyas (app/games/fortnite).
import GameBuyClient from "./GameBuyClient";
import MarvelRivalsBuyClient from "./MarvelRivalsBuyClient";
import PokemonGoBuyClient, { type PokemonGoGroup } from "./PokemonGoBuyClient";
import WildRiftBuyClient, { type WildRiftGroup } from "./WildRiftBuyClient";
import type { BuyGameId } from "./gameBuyConfigs";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { gameSchema } from "@/lib/gameSchema";
import { siteConfig } from "@/lib/siteConfig";
import { pageFaqs } from "./faqs";

/** Juegos con la plantilla común (gameBuyConfigs.tsx), por su dirección. */
const COMMON: Record<string, BuyGameId> = {
  "genshin-impact": "genshin", "honkai-star-rail": "hsr", "zenless-zone-zero": "zzz", "wuthering-waves": "wuwa",
  "honor-of-kings": "hok", "free-fire": "freefire", "blood-strike": "bloodstrike", "mobile-legends": "mlbb",
  "stumble-guys": "stumbleguys", "team-fight-tactics": "tft", "league-of-legends": "lol", "brawl-stars": "brawl",
  "rocket-league": "rocketleague", "roblox": "roblox", "discord": "discord", "tiktok": "tiktok",
};

interface Props { game: string; tab: string; slug?: string | null }

export default async function GamePage(props: Props) {
  const overrides = await siteConfig();
  const schema = gameSchema(props.game, props.tab, overrides);
  return (
    <VisibilityFromServer initial={overrides}>
      {schema.map((s, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s).replace(/</g, "\\u003c") }} />)}
      <Page {...props} />
    </VisibilityFromServer>
  );
}

function Page({ game, tab, slug = null }: Props) {
  const faqs = pageFaqs(game, tab);
  if (game === "wild-rift") return <WildRiftBuyClient group={tab as WildRiftGroup} slug={slug} faqs={faqs} />;
  if (game === "marvel-rivals") return <MarvelRivalsBuyClient slug={slug} faqs={faqs} />;
  if (game === "pokemon-go") return <PokemonGoBuyClient group={tab as PokemonGoGroup} slug={slug} faqs={faqs} />;
  return <GameBuyClient game={COMMON[game]} group={tab} slug={slug} faqs={faqs} />;
}
