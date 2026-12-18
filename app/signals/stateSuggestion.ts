import type { StatePosition } from "./stateMap";

const regions = [
  { x: .84, y: .19, title: "Engaged & energised", words: ["Motivated", "Focused", "Energetic", "Confident", "Happy", "Wired", "Hyper"], description: "There is energy here, and the experience leans pleasant." },
  { x: .16, y: .19, title: "Wired & tense", words: ["Wired", "Jittery", "Anxious", "Stressed", "Tense", "Irritable", "Hyper"], description: "There is energy here, with some discomfort or tension." },
  { x: .84, y: .83, title: "Calm & content", words: ["Relaxed", "Peaceful", "Content", "Calm", "Myself"], description: "The experience feels settled, with a pleasant quality." },
  { x: .16, y: .83, title: "Low & tired", words: ["Sad", "Low energy", "Tired", "Low", "Sleepy", "Drained", "Bored"], description: "The experience leans unpleasant, with less energy." },
  { x: .5, y: .5, title: "Steady or mixed", words: ["Neutral", "Myself", "Distracted"], description: "Pleasantness and activation sit near the middle." },
];

export function suggestState(position: StatePosition, vocabulary: readonly string[]) {
  const distance = (region: StatePosition) => (region.x - position.x) ** 2 + (region.y - position.y) ** 2;
  const region = [...regions].sort((a, b) => distance(a) - distance(b))[0];
  const recorded = new Map(vocabulary.map((word) => [word.toLowerCase(), word]));
  const preferred = region.words.flatMap((word) => recorded.has(word.toLowerCase()) ? [recorded.get(word.toLowerCase())!] : []);
  return { title: region.title, description: region.description, words: [...new Set([...preferred, ...region.words])].slice(0, 3) };
}

export function lastNightDate(date: string) {
  const previous = new Date(date + "T12:00:00Z");
  previous.setUTCDate(previous.getUTCDate()-1);
  return previous.toISOString().slice(0, 10);
}
