export const ICO={
 pineapple:'<path d="M12 7V2.5"/><path d="M12 7 8.5 3.5"/><path d="m12 7 3.5-3.5"/><ellipse cx="12" cy="14.5" rx="5" ry="6.5"/><path d="m9.2 11.6 5.6 5.6"/><path d="m14.8 11.6-5.6 5.6"/>',
 sparkle:'<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
 sparkles:'<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
 citrus:'<path d="M21.66 17.67a1.08 1.08 0 0 1-.04 1.6A12 12 0 0 1 4.73 2.38a1.1 1.1 0 0 1 1.61-.04z"/><path d="M19.65 15.66A8 8 0 0 1 8.35 4.34"/><path d="m14 10-5.5 5.5"/><path d="M14 17.85V10H6.15"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
 flower:'<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/><path d="M12 7.5V9"/><path d="M7.5 12H9"/><path d="M16.5 12H15"/><path d="M12 16.5V15"/><path d="m8 8 1.88 1.88"/><path d="M14.12 9.88 16 8"/><path d="m8 16 1.88-1.88"/><path d="M14.12 14.12 16 16"/>',
 leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>'};
const mk=(top: string,mid: string,bot: string,glow: string,haze: string,base2: string)=>`radial-gradient(55% 40% at 52% 96%,${haze} 0%,transparent 75%),radial-gradient(75% 45% at 40% 78%,${bot} 0%,transparent 72%),radial-gradient(70% 55% at 28% 34%,${mid} 0%,transparent 72%),radial-gradient(60% 45% at 85% 12%,${glow} 0%,transparent 70%),linear-gradient(180deg,${top} 0%,${base2} 100%)`;
export const GR={
 sunset:['Sunset',mk('#FF8E5C','#FFAF5E','#86A6D2','#FF8770','#E6E6EC','#F2A7BE'),'#F2785A'],
 mango:['Mango',mk('#FFB347','#FFD46B','#FF7FA0','#FF8A4C','#FFE7B0','#FF9A8A'),'#FF9A4C'],
 peach:['Peach lilac',mk('#FFB49A','#FFD0B5','#B9A6F0','#FF9FA0','#DCE6FA','#C9B8F2'),'#C9A0E0'],
 dusk:['Ocean dusk',mk('#5B7FE8','#7E8CF2','#F2A0C4','#8F78F0','#FFD1C2','#B07FD8'),'#6F7FE8'],
 berry:['Berry',mk('#E85D9F','#FF8A6B','#8A6CF0','#F7699A','#FFC6B5','#B46FD9'),'#E0609A'],
 lime:['Lemon mint',mk('#F4D86A','#F9EA8E','#6FD3B4','#FFC05C','#DDF6EC','#5BC2C4'),'#7FCF9E'],
 rose:['Rose gold',mk('#F2A49E','#FBD9C0','#E58FA6','#F4B48C','#FFF0E2','#E79AAE'),'#E89A9A'],
 aqua:['Aqua pop',mk('#3FC8E6','#7FE3F0','#8E8CF2','#4FA8F0','#E2F4FF','#A39AF2'),'#4FB4EA'],
 night:['Midnight',mk('#16203A','#2A3A6E','#FF8E5C','#3C4F94','#FFB36B','#3A2F5A'),'#3A3F6E']} as const;
export const LOGOS=[['pineapple','sunset'],['sparkle','sunset'],['pineapple','mango'],['citrus','mango'],['sparkles','peach'],['pineapple','dusk'],['flower','berry'],['sun','rose'],['leaf','lime'],['pineapple','aqua'],['sparkle','night'],['citrus','rose']] as const;

export const slots = ["morning", "midday", "evening", "night"] as const;
export type Gradient = keyof typeof GR;
export type LogoConfig = {
  favourites: number[];
  fixed: number;
  iconMode: "week" | "random" | "fixed";
  colourMode: "time" | "theme" | "fav";
  gradients: Gradient[];
  nightGradients: Gradient[];
  favouriteGradients: Gradient[];
};

export const defaultLogo: LogoConfig = {
  favourites: [0, 4, 5], fixed: 0, iconMode: "week", colourMode: "time",
  gradients: ["peach", "aqua", "sunset", "dusk"], nightGradients: ["dusk", "dusk", "berry", "night"],
  favouriteGradients: LOGOS.map(([, gradient]) => gradient),
};

export const logoKey = 'brand:["pineapple"]';
const logoIndex = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value < LOGOS.length;
export function validLogo(value: unknown): value is LogoConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as LogoConfig;
  const gradients = (values: unknown, length: number) => Array.isArray(values) && values.length === length &&
    values.every((item) => typeof item === "string" && Object.hasOwn(GR, item));
  return Object.keys(row).length === 7 && logoIndex(row.fixed) && ["week", "random", "fixed"].includes(row.iconMode)
    && ["time", "theme", "fav"].includes(row.colourMode)
    && Array.isArray(row.favourites) && row.favourites.length <= LOGOS.length && row.favourites.every(logoIndex)
    && new Set(row.favourites).size === row.favourites.length && gradients(row.gradients, 4)
    && gradients(row.nightGradients, 4) && gradients(row.favouriteGradients, LOGOS.length);
}

// Keep icon rotation on a shared date while the palette follows the device clock.
const sharedLogoDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
});
export function sharedLogoDay(now: number) {
  const parts = Object.fromEntries(sharedLogoDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 86400000;
}

const logoSlot = (hour: number) => hour >= 5 && hour < 11 ? 0 : hour >= 11 && hour < 16 ? 1 : hour >= 16 && hour < 20 ? 2 : 3;

export function resolveLogo(config: LogoConfig, now: number, dark: boolean, hour = new Date(now).getHours()) {
  const day = sharedLogoDay(now);
  const slot = logoSlot(hour);
  const choices = config.favourites.length ? config.favourites : [config.fixed];
  const rank = config.iconMode === "random" ? (Math.imul(day, 2654435761) ^ (day >>> 7)) >>> 0 : (day + 3) % 7;
  const weeklyRank = rank === 6 && choices.length > 2 && rank % choices.length === 0 ? 2 : rank;
  const index = config.iconMode === "fixed" ? config.fixed : choices[(config.iconMode === "week" ? weeklyRank : rank) % choices.length];
  const gradient = dark ? (config.colourMode === "time" ? config.nightGradients[slot] : "night")
    : config.colourMode === "time" ? config.gradients[slot] : config.colourMode === "theme" ? config.gradients[0] : config.favouriteGradients[index];
  return { icon: LOGOS[index][0], gradient };
}
