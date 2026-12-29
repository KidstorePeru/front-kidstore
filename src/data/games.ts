import type { Game, Product } from "@/types";

import { ALL_FORTNITE_PRODUCTS, isOnSale } from "./fortnite";
import { ALL_WILDRIFT_PRODUCTS }      from "./wildrift";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "./marvelrivals";
import { ALL_POKEMON_GO_PRODUCTS }    from "./pokemongo";
import { ALL_ROBLOX_PRODUCTS }        from "./roblox";
import { ALL_GENSHIN_PRODUCTS }       from "./genshinimpact";
import { ALL_ZZZ_PRODUCTS }           from "./zenlesszonezero";
import { ALL_HSR_PRODUCTS }           from "./honkaistarrail";
import { ALL_WW_PRODUCTS }            from "./wutheringwaves";
import { ALL_HOK_PRODUCTS }           from "./honorofkings";
import { ALL_FREE_FIRE_PRODUCTS }      from "./freefire";
import { ALL_BLOOD_STRIKE_PRODUCTS }   from "./bloodstrike";
import { ALL_MOBILE_LEGENDS_PRODUCTS } from "./mobilelegends";
import { ALL_STUMBLE_GUYS_PRODUCTS }   from "./stumbleguys";
import { ALL_TFT_PRODUCTS }           from "./tft";
import { ALL_LOL_PRODUCTS }           from "./leagueoflegends";
import { ALL_BRAWL_STARS_PRODUCTS }   from "./brawlstars";
import { ALL_DISCORD_PRODUCTS }       from "./discord";
import { ALL_ROCKET_LEAGUE_PRODUCTS } from "./rocketleague";
import { ALL_TIKTOK_PRODUCTS }        from "./tiktok";

/**
 * La fuente de verdad de cada juego es su catálogo propio en
 * `src/data/<juego>.ts`. Aquí solo derivamos un resumen ligero que usan las
 * tarjetas de juego (precio "desde", nº de opciones) y la sección de ofertas
 * (% de descuento). Así el catálogo del home nunca se desincroniza de los
 * precios reales.
 */
interface RawProduct {
  id:              string;
  slug:            string;
  tab?:            string;
  name?:           string;
  nameEN?:         string;
  description?:    string;
  descriptionEN?:  string;
  amount?:         string;
  amountEN?:       string;
  badge?:          string;
  img?:            string;
  price?:          number;
  priceOld?:       number;
  priceCuenta?:    number;
  priceOldCuenta?: number;
  priceUID?:       number;
  priceOldUID?:    number;
}

function summarize(list: readonly RawProduct[]): Product[] {
  return list.map((p) => {
    const priceCandidates = [p.price, p.priceCuenta, p.priceUID].filter(
      (n): n is number => typeof n === "number" && n > 0,
    );
    const price    = priceCandidates.length ? Math.min(...priceCandidates) : 0;
    const priceOld = p.priceOld ?? p.priceOldCuenta ?? p.priceOldUID;
    const discount =
      priceOld && priceOld > price ? Math.round((1 - price / priceOld) * 100) : undefined;
    const label = p.name ?? p.amount ?? p.nameEN ?? p.id;
    return {
      id:            p.id,
      slug:          p.slug,
      tab:           p.tab,
      name:          label,
      nameEN:        p.nameEN ?? p.amountEN ?? label,
      description:   p.description ?? "",
      descriptionEN: p.descriptionEN ?? p.description ?? "",
      price,
      priceOld,
      currency:      "PEN",
      amount:        p.amount ?? label,
      amountEN:      p.amountEN ?? p.amount ?? label,
      badge:         p.badge || undefined,
      discount,
      image:         p.img,
    };
  });
}

// El orden es el de la web (portada, menú y lista): primero los más conocidos. «Nuevo» solo en los que acaban de llegar; la
// etiqueta «Oferta» la calcula la tarjeta con los descuentos reales.
export const games: Game[] = [
  {
    id: "1", name: "Fortnite", slug: "fortnite",
    image: "/games/fortnite.jpg", banner: "/games/fortnite.jpg", logoAt: "top",
    category: "battle-royale", tags: ["Battle Royale", "Popular"],
    popular: true, featured: true,
    products: summarize(ALL_FORTNITE_PRODUCTS.filter((p) => isOnSale(p, Date.now()))),
  },
  {
    id: "5", name: "Roblox", slug: "roblox",
    image: "/games/roblox.jpg", banner: "/games/roblox.jpg",
    category: "otros", tags: ["Popular"],
    popular: true,
    products: summarize(ALL_ROBLOX_PRODUCTS),
  },
  {
    id: "14", name: "Free Fire", slug: "free-fire",
    image: "/games/free-fire.jpg", banner: "/games/free-fire.jpg",
    category: "battle-royale", tags: ["Battle Royale", "Nuevo"],
    popular: true,
    products: summarize(ALL_FREE_FIRE_PRODUCTS),
  },
  {
    id: "18", name: "League of Legends", slug: "league-of-legends",
    image: "/games/league-of-legends.jpg", banner: "/games/league-of-legends.jpg", logoAt: "top",
    category: "moba", tags: ["MOBA", "Nuevo"],
    popular: true,
    products: summarize(ALL_LOL_PRODUCTS),
  },
  {
    id: "19", name: "Brawl Stars", slug: "brawl-stars",
    image: "/games/brawl-stars.jpg", banner: "/games/brawl-stars.jpg", logoAt: "top",
    category: "shooter", tags: ["Shooter", "Nuevo"],
    popular: true,
    products: summarize(ALL_BRAWL_STARS_PRODUCTS),
  },
  {
    id: "6", name: "Genshin Impact", slug: "genshin-impact",
    image: "/games/genshin-impact.jpg", banner: "/games/genshin-impact.jpg", logoAt: "bottom",
    category: "rpg", tags: ["RPG", "Popular"],
    popular: true, featured: true,
    products: summarize(ALL_GENSHIN_PRODUCTS),
  },
  {
    id: "15", name: "Mobile Legends", slug: "mobile-legends",
    image: "/games/mobile-legends.jpg", banner: "/games/mobile-legends.jpg",
    category: "moba", tags: ["MOBA", "Nuevo"],
    popular: true,
    products: summarize(ALL_MOBILE_LEGENDS_PRODUCTS),
  },
  {
    id: "3", name: "Marvel Rivals", slug: "marvel-rivals",
    image: "/games/marvel-rivals.jpg", banner: "/games/marvel-rivals.jpg",
    category: "shooter", tags: ["Shooter"],
    popular: true, featured: true,
    products: summarize(ALL_MARVEL_RIVALS_PRODUCTS),
  },
  {
    id: "2", name: "Wild Rift", slug: "wild-rift",
    image: "/games/wild-rift.jpg", banner: "/games/wild-rift.jpg", logoAt: "bottom",
    category: "moba", tags: ["MOBA", "Popular"],
    popular: true, featured: true,
    products: summarize(ALL_WILDRIFT_PRODUCTS),
  },
  {
    id: "4", name: "Pokémon GO", slug: "pokemon-go",
    image: "/games/pokemon-go.jpg", banner: "/games/pokemon-go.jpg",
    category: "rpg", tags: ["RPG", "Popular"],
    popular: true,
    products: summarize(ALL_POKEMON_GO_PRODUCTS),
  },
  {
    id: "7", name: "Zenless Zone Zero", slug: "zenless-zone-zero",
    image: "/games/zenless-zone-zero.jpg", banner: "/games/zenless-zone-zero.jpg", logoAt: "bottom",
    category: "rpg", tags: ["RPG"],
    popular: true,
    products: summarize(ALL_ZZZ_PRODUCTS),
  },
  {
    id: "13", name: "Rocket League", slug: "rocket-league",
    image: "/games/rocket-league.jpg", banner: "/games/rocket-league.jpg", logoAt: "top",
    category: "otros", tags: ["Popular"],
    popular: true,
    products: summarize(ALL_ROCKET_LEAGUE_PRODUCTS),
  },
  {
    id: "8", name: "Honkai: Star Rail", slug: "honkai-star-rail",
    image: "/games/honkai-star-rail.jpg", banner: "/games/honkai-star-rail.jpg", logoAt: "bottom",
    category: "rpg", tags: ["RPG"],
    popular: false,
    products: summarize(ALL_HSR_PRODUCTS),
  },
  {
    id: "9", name: "Wuthering Waves", slug: "wuthering-waves",
    image: "/games/wuthering-waves.jpg", banner: "/games/wuthering-waves.jpg", logoAt: "bottom",
    category: "rpg", tags: ["RPG"],
    popular: false,
    products: summarize(ALL_WW_PRODUCTS),
  },
  {
    id: "10", name: "Honor of Kings", slug: "honor-of-kings",
    image: "/games/honor-of-kings.jpg", banner: "/games/honor-of-kings.jpg", logoAt: "bottom",
    category: "moba", tags: ["MOBA"],
    popular: false,
    products: summarize(ALL_HOK_PRODUCTS),
  },
  {
    id: "16", name: "Blood Strike", slug: "blood-strike",
    image: "/games/blood-strike.jpg", banner: "/games/blood-strike.jpg",
    category: "battle-royale", tags: ["Battle Royale", "Nuevo"],
    popular: false,
    products: summarize(ALL_BLOOD_STRIKE_PRODUCTS),
  },
  {
    id: "17", name: "Stumble Guys", slug: "stumble-guys",
    image: "/games/stumble-guys.jpg", banner: "/games/stumble-guys.jpg", logoAt: "top",
    category: "otros", tags: ["Nuevo"],
    popular: false,
    products: summarize(ALL_STUMBLE_GUYS_PRODUCTS),
  },
  {
    id: "12", name: "Discord", slug: "discord",
    image: "/games/discord.jpg", banner: "/games/discord.jpg", logoAt: "bottom",
    category: "suscripciones", tags: ["Suscripción"],
    popular: false,
    products: summarize(ALL_DISCORD_PRODUCTS),
  },
  {
    id: "11", name: "Teamfight Tactics", slug: "team-fight-tactics",
    image: "/games/team-fight-tactics.jpg", banner: "/games/team-fight-tactics.jpg", logoAt: "bottom",
    category: "estrategia", tags: ["Estrategia"],
    popular: false,
    products: summarize(ALL_TFT_PRODUCTS),
  },
  {
    id: "20", name: "TikTok", slug: "tiktok",
    image: "/games/tiktok.jpg", banner: "/games/tiktok.jpg",
    category: "otros", tags: ["Nuevo"],
    popular: false,
    products: summarize(ALL_TIKTOK_PRODUCTS),
  },
];
