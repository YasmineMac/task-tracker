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
