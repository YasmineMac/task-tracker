import { Amphora, Apple, Beer, CupSoda, GlassWater, Martini, Wine } from "lucide-react";
import type { AlcoholHistoryDrink } from "./alcoholHistory";

export const alcoholDrinkIcons = {
  wine: Wine,
  beer: Beer,
  cider: Apple,
  cocktail: Martini,
  spirit: GlassWater,
  vermouth: Amphora,
  other: CupSoda,
} satisfies Record<AlcoholHistoryDrink["category"], typeof Wine>;

export const alcoholDrinkPalette = {
  wine: ["Wine", "#FB6A87"], vermouth: ["Vermouth", "#B79470"], cocktail: ["Cocktail", "#FD925E"],
  spirit: ["Spirit", "#5FA9FF"], cider: ["Cider", "#6AD922"], beer: ["Beer", "#FCB100"], other: ["Other", "#8293B9"],
} as const;
