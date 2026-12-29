// Solo lo usa el servidor (GamePage.tsx): así cada página envía al navegador sus preguntas y no las de todos los juegos.
import { bloodStrikeFaqs } from "./blood-strike";
import { brawlStarsFaqs } from "./brawl-stars";
import { discordFaqs } from "./discord";
import { freeFireFaqs } from "./free-fire";
import { genshinFaqs } from "./genshin-impact";
import { honkaiFaqs } from "./honkai-star-rail";
import { honorOfKingsFaqs } from "./honor-of-kings";
import { leagueOfLegendsFaqs } from "./league-of-legends";
import { marvelRivalsFaqs } from "./marvel-rivals";
import { mobileLegendsFaqs } from "./mobile-legends";
import { pokemonGoFaqs } from "./pokemon-go";
import { robloxFaqs } from "./roblox";
import { rocketLeagueFaqs } from "./rocket-league";
import { stumbleGuysFaqs } from "./stumble-guys";
import { teamFightTacticsFaqs } from "./team-fight-tactics";
import { tiktokFaqs } from "./tiktok";
import { wildRiftFaqs } from "./wild-rift";
import { wutheringFaqs } from "./wuthering-waves";
import { zenlessFaqs } from "./zenless-zone-zero";
import type { GameFaqs, PageFaq } from "./types";

const FAQS: Record<string, () => GameFaqs> = {
  "blood-strike": bloodStrikeFaqs,
  "brawl-stars": brawlStarsFaqs,
  discord: discordFaqs,
  "free-fire": freeFireFaqs,
  "genshin-impact": genshinFaqs,
  "honkai-star-rail": honkaiFaqs,
  "honor-of-kings": honorOfKingsFaqs,
  "league-of-legends": leagueOfLegendsFaqs,
  "marvel-rivals": marvelRivalsFaqs,
  "mobile-legends": mobileLegendsFaqs,
  "pokemon-go": pokemonGoFaqs,
  roblox: robloxFaqs,
  "rocket-league": rocketLeagueFaqs,
  "stumble-guys": stumbleGuysFaqs,
  "team-fight-tactics": teamFightTacticsFaqs,
  tiktok: tiktokFaqs,
  "wild-rift": wildRiftFaqs,
  "wuthering-waves": wutheringFaqs,
  "zenless-zone-zero": zenlessFaqs,
};

export const pageFaqs = (game: string, tab: string): PageFaq[] => FAQS[game]?.()[tab] ?? [];
