import type { SemanticCategory } from "./plannerSemantics";

export const importedCategoryRules: [SemanticCategory, RegExp][] = [
  ["admin", /\b(dr|doctor|dentist|clinic|hospital|appointment|appt|gp|physio|pharmacy|salon|hair|haircut|barber|nails?|tips and toes|manicure|pedicure|spa|bank|visa|embassy|passport|insurance|pick ?up|drop ?off|collect|delivery|car service|mot|plumber|landlord|tax)\b/i],
  ["travel", /\b(flight|fly|airport|hotel|airbnb|check[ -]?in|trip|holiday|abu dhabi|dubai|london|paris|train to|ferry)\b/i],
  ["university", /\b(lecture|seminar|tutorial|studio|finals?|exam|thesis|iaac|class review|crit|jury|algorithmic|r ?& ?m)\b/i],
  ["languages", /\b(spanish|french|arabic|italian|language|español|clase)\b/i],
  ["career", /\b(meeting|presentation|interview|business|client|pitch|call with|investor|networking|tech spirit|conference)\b/i],
  ["activity", /\b(run|gym|yoga|pilates|padel|tennis|swim|hike|climb|workout|football|fc|match)\b/i],
  ["culture", /\b(comedy|show|cinema|film|museum|gallery|exhibition|concert|theatre|opera|gig)\b/i],
  ["date_night", /\b(date|anniversary)\b/i],
  ["girlies", /\b(girls?|girlies|ladies|brunch with the)\b/i],
  ["gathering", /\b(party|christmas|new years?|birthday|bday|dinner|drinks|bbq|wedding|celebration)\b/i],
  ["meetup", /\b(coffee|catch ?up|meet|lunch with)\b/i],
  ["skillset", /\b(course|workshop|bootcamp|coding|tutorial online|webinar|practice)\b/i],
];
