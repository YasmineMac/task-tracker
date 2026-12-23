const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
const { runInNewContext } = require("node:vm");

const model = {};
runInNewContext(ts.transpileModule(readFileSync(__dirname + "/trackerAnalytics.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: model, Date, Intl });
const { trackerScale, trackerIntensity, trackerRange, trackerDailyRecords, trackerAnalytics } = model;
const day = (amount, unknown = false) => ({ amount, count: 1, unknown });

test("numerical scales reclassify historical heatmap cells when the full-history maximum changes", () => {
  const days = new Map([["2035-02-01", day(1.8)], ["2035-02-02", day(9)], ["2035-02-03", day(null, true)]]);
  assert.deepEqual(Array.from(trackerScale(days)), [0, 1.8, 3.6, 5.4, 7.2, 9]);
  assert.equal(trackerIntensity(1.8, 9), 1);
  assert.equal(trackerIntensity(9, 9), 5);
  days.set("2035-03-01", day(12));
  assert.deepEqual(Array.from(trackerScale(days)), [0, 2.4, 4.8, 7.2, 9.6, 12]);
  assert.equal(trackerIntensity(9, 12), 4);
  assert.equal(trackerIntensity(0, 12), 0);
  assert.equal(trackerIntensity(null, 12), 0);
  assert.deepEqual(Array.from(trackerScale(new Map())), [0]);
});

test("calendar periods begin on Monday, handle leap years and exclude future days", () => {
  const literal = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(literal(trackerRange("2036-01-01", "week", 0)), { start: "2035-12-31", end: "2036-01-06" });
  assert.deepEqual(literal(trackerRange("2036-03-31", "month", -1)), { start: "2036-02-01", end: "2036-02-29" });
  assert.deepEqual(literal(trackerRange("2036-01-01", "year", -1)), { start: "2035-01-01", end: "2035-12-31" });
  const result = trackerAnalytics(new Map([["2036-01-01", day(50)], ["2036-01-03", day(500)]]), trackerRange("2036-01-02", "week", 0), "2036-01-02", "caffeine", true);
  assert.equal(result.elapsedDays, 2);
  assert.equal(result.total, 50);
  assert.equal(result.average, 25);
  assert.equal(result.highest, 50);
  assert.equal(result.inactiveDays, 1);
});

test("alcohol-free streaks start at the first tracked date and weekly guideline uses whole weeks", () => {
  const days = new Map([["2036-01-29", day(8)], ["2036-02-02", day(9)], ["2036-02-05", day(null, true)], ["2036-02-06", day(0)]]);
  const result = trackerAnalytics(days, trackerRange("2036-02-07", "month", 0), "2036-02-07", "alcohol", true);
  assert.equal(result.activeDays, 2);
  assert.equal(result.inactiveDays, 5);
  assert.equal(result.longest, 2);
  assert.equal(result.total, 9);
  assert.equal(result.average, null);
  assert.equal(result.guideline[0].value, 17);
  assert.equal(result.guideline[1].partial, true);
});

test("missing amounts and incomplete sources stay distinct from genuine zero", () => {
  const range = { start: "2035-01-01", end: "2035-01-07" };
  const unknown = trackerDailyRecords([{ date: "2035-01-01", timestamp: "2035-01-01T10:00:00Z", amount: null }]);
  assert.equal(trackerAnalytics(unknown, range, range.end, "vyvanse", true).total, null);
  assert.equal(trackerAnalytics(unknown, range, range.end, "vyvanse", true).activeDays, 1);
  const partial = trackerAnalytics(new Map([["2035-01-01", day(5)]]), range, range.end, "alcohol", false);
  assert.equal(partial.inactiveDays, null);
  assert.equal(partial.guideline[0].value, 5);
  assert.equal(partial.guideline[0].partial, true);
  assert.equal(partial.bars("day", "amount")[1].value, null);
  assert.equal(trackerAnalytics(new Map([["2035-01-01", day(0)]]), range, range.end, "caffeine", true).total, 0);
  assert.equal(trackerAnalytics(new Map(), range, range.end, "caffeine", true).total, null);
  assert.equal(model.trackerAmount(3400, "mg", "g"), 3.4);
  assert.equal(model.trackerAmount(12, "cup", "mg"), null);
});

test("selection restores only supported IDs and midnight intake times remain local", () => {
  assert.equal(model.readTrackerSignal("alcohol"), "alcohol");
  assert.equal(model.readTrackerSignal("prozac"), "prozac");
  assert.equal(model.readTrackerSignal("historic-other"), "caffeine");
  assert.equal(model.readTrackerSignal(null), "caffeine");
  assert.equal(model.typicalTrackerTime(["2035-01-01T23:50:00", "2035-01-02T00:10:00"]), "00:00");
});

test("Tracker reads beyond the first database page before setting the historical maximum", async () => {
  const pages = {};
  runInNewContext(ts.transpileModule(readFileSync(__dirname + "/readSignalsPages.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports: pages });
  const calls = [];
  const result = await pages.readSignalsPages(async (from, to) => {
    calls.push([from, to]);
    return { data: from === 0 ? Array(500).fill(9) : [12], error: null };
  });
  assert.deepEqual(calls, [[0, 499], [500, 999]]);
  assert.equal(result.data.length, 501);
  assert.equal(Math.max(...result.data), 12);
});

test("drink rankings change with the selected metric and exclude records outside the period", () => {
  const row = (date, label, quantity, amount) => ({ date, label, quantity, amount, timestamp: date + "T12:00:00Z" });
  const records = [
    row("2035-02-01", "Cider", 3, 5),
    row("2035-02-02", "Wine", 2, 8),
    row("2035-02-03", "cider", 1, null),
    row("2035-02-04", "Vermouth", 1, null),
    row("2035-02-11", "Beer", 20, 40),
    row("2035-01-31", "Martini", 22, 38),
  ];
  const range = { start: "2035-02-01", end: "2035-02-28" };
  const units = model.rankTrackerDrinks(records, range, "2035-02-10", "units");
  const quantities = model.rankTrackerDrinks(records, range, "2035-02-10", "quantity");
  assert.deepEqual(Array.from(units, ({ label, value }) => [label, value]), [["Wine", 8], ["Cider", 5], ["Vermouth", null]]);
  assert.equal(units[1].partial, true);
  assert.deepEqual(Array.from(quantities, ({ label, value }) => [label, value]), [["Cider", 4], ["Wine", 2], ["Vermouth", 1]]);
});

test("drink names map to distinct icons without changing the saved category", () => {
  const labels = ["Pinot Grigio", "Heineken beer", "Apple cider", "Espresso martini", "Vodka shot", "Sweet vermouth", "Unspecified"];
  assert.deepEqual(labels.map(model.trackerDrinkCategory), ["wine", "beer", "cider", "cocktail", "spirit", "vermouth", "other"]);
});

test("chart axes are complete for empty weeks, historical months and partial years", () => {
  const empty = trackerAnalytics(new Map(), trackerRange("2036-02-01", "week", 0), "2036-02-01", "caffeine", true);
  const emptySlots = empty.bars("day", "amount");
  assert.equal(emptySlots.length, 7);
  assert(emptySlots.every(({ value }) => value === null));
  assert.equal(emptySlots.filter(({ future }) => future).length, 2);
  assert.equal(empty.total, null);

  const dates = new Map([["2036-01-14", day(1)], ["2036-02-02", day(7.25)], ["2036-02-04", day(null, true)], ["2036-02-28", day(300)]]);
  const current = trackerAnalytics(dates, trackerRange("2036-02-05", "month", 0), "2036-02-05", "alcohol", true);
  const slots = current.bars("day", "amount");
  assert.equal(slots.length, 29);
  assert.equal(slots[0].value, 0);
  assert.equal(slots[1].value, 7.25);
  assert.equal(slots[3].value, null);
  assert.equal(slots[3].incomplete, true);
  assert.equal(slots[27].future, true);
  assert.equal(slots[27].value, null);
  assert.equal(current.total, 7.25);
  assert.equal(current.elapsedDays, 5);
  assert.equal(current.partial, true);

  const historic = trackerAnalytics(dates, trackerRange("2036-02-05", "month", -1), "2036-02-05", "alcohol", true);
  assert.equal(historic.bars("day", "amount").length, 31);
  assert.equal(historic.bars("day", "amount")[0].value, null);
  assert.equal(historic.bars("day", "amount").at(-1).value, 0);
  assert(!historic.bars("day", "amount").some(({ future }) => future));
  const yearSlots = trackerAnalytics(dates, trackerRange("2036-02-05", "year", 0), "2036-02-05", "alcohol", true).bars("month", "amount");
  assert.equal(yearSlots.length, 12);
  assert.equal(yearSlots[1].partial, true);
  assert(yearSlots.slice(2).every(({ future, value }) => future && value === null));
});

test("chart ticks use a zero baseline and put the weekly reference inside the numeric scale", () => {
  assert.deepEqual(Array.from(model.trackerChartTicks([{ key: "a", label: "a", value: 7.25 }])), [0, 2, 4, 6, 8]);
  assert.deepEqual(Array.from(model.trackerChartTicks([{ key: "a", label: "a", value: 7.25 }], 14)), [0, 5, 10, 15, 20]);
  assert.equal(model.trackerChartTicks([])[0], 0);
  assert(model.trackerChartTicks([{ key: "a", label: "a", value: 39 }], 14).at(-1) >= 39);
});

test("coffee logs count once regardless of servings, shots, caffeine amount or missing type", () => {
  const date = "2035-02-01";
  const records = [
    { date, label: "Espresso", shots: 5, amount: 325 },
    { date, label: "Latte", quantity: 2, amount: 130 },
    { date, label: "latte", shots: 1, amount: 65 },
    { date, label: "Matcha", quantity: 1, amount: 70 },
    { date, amount: null },
    { date: "2035-01-31", label: "Outside period", amount: 20 },
  ];
  const ranks = model.rankTrackerDrinks(records, model.trackerRange(date, "month", 0), date, "logs", "Coffee type unspecified");
  assert.deepEqual(Array.from(model.trackerDrinkShares(ranks).shares, (entry) => [entry.label, entry.displayPercentage]),
    [["Latte", 40], ["Coffee type unspecified", 20], ["Espresso", 20], ["Matcha", 20]]);
});

test("coffee type remains available from preset, explicit legacy type, or a recognized medication name", () => {
  const presets = [{ id: "iced_latte", label: "Iced latte" }, { id: "espresso", label: "Espresso" }];
  assert.equal(model.trackerCoffeeLabel("", "iced_latte", "Coffee", presets), "Iced latte");
  assert.equal(model.trackerCoffeeLabel("", "Mocha", "Coffee", presets), "Mocha");
  assert.equal(model.trackerCoffeeLabel("ESPRESSO", "", "Coffee", presets), "Espresso");
  assert.equal(model.trackerCoffeeLabel("", "", "Iced latte", presets), "Iced latte");
  assert.equal(model.trackerCoffeeLabel("", "", "Caffeine", presets), undefined);
});

test("an Alcohol date selection includes every drink on that date and retains nullable data in both modes", () => {
  const date = "2026-11-28";
  const today = "2026-11-30";
  const month = model.trackerRange(date, "month", 0);
  const rows = [
    { date, label: "White wine", quantity: 3, amount: 5.4 },
    { date, label: "Second drink", quantity: 1, amount: null },
    { date: "2026-11-27", label: "Other day", quantity: 2, amount: 4 },
  ];
  const selection = model.trackerDrinkRange(month, date);
  const shares = (range, metric) => model.trackerDrinkShares(model.rankTrackerDrinks(rows, range, today, metric));
  assert.equal(shares(selection, "quantity").total, 4);
  assert.equal(shares(selection, "quantity").shares[0].displayPercentage, 75);
  assert.equal(shares(selection, "units").total, 5.4);
  assert.equal(shares(selection, "units").shares[1].displayPercentage, null);
  assert.equal(shares(model.trackerDrinkRange(month, null), "quantity").total, 6);
});

test("drink percentages exclude unknown amounts and leave all-unknown distributions undefined", () => {
  const bars = [{ key: "a", label: "Wine", value: 3 }, { key: "b", label: "Beer", value: 1, partial: true },
    { key: "c", label: "Other", value: null, partial: true }, { key: "d", label: "Cider", value: 0 }];
  const composition = model.trackerDrinkShares(bars);
  assert.equal(composition.total, 4);
  assert.deepEqual(Array.from(composition.shares, (entry) => entry.percentage), [75, 25, null, 0]);
  assert.equal(composition.shares[1].partial, true);
  assert.equal(model.trackerDrinkShares([bars[2]]).shares[0].percentage, null);
  assert.equal(model.trackerDrinkShares([]).total, 0);
});

test("shot equivalents retain precision and leave the underlying values in mg", () => {
  const bar = { key: "a", label: "Nov 1", value: 190 };
  assert.equal(model.trackerShotEquivalents(65), 1);
  assert.equal(model.trackerShotEquivalents(bar.value), 190 / 65);
  assert.equal(bar.value, 190);
});

test("all drink categories contribute to period percentages in both metrics", () => {
  const date = "2035-02-04";
  const range = model.trackerRange(date, "month", 0);
  const records = Array.from({ length: 12 }, (_, i) => ({
    date, label: `Drink ${i + 1}`, amount: i + 1, quantity: 12 - i,
  }));
  records.push(
    { date, label: "Unknown quantity", amount: 2, quantity: null },
    { date, label: "Unknown units", amount: null, quantity: 3 },
    { date, label: "Drink 12", amount: null, quantity: null },
    { date: "2035-02-05", label: "Future", amount: 1000, quantity: 1000 },
    { date: "2035-01-30", label: "Previous month", amount: 1000, quantity: 1000 },
  );
  for (const metric of ["units", "quantity"]) {
    const ranked = model.rankTrackerDrinks(records, range, date, metric);
    assert.equal(ranked.length, 14);
    assert.equal(ranked[0].label, metric === "units" ? "Drink 12" : "Drink 1");
    assert.equal(ranked.at(-1).label, metric === "units" ? "Unknown units" : "Unknown quantity");
    const { total, shares } = model.trackerDrinkShares(ranked);
    assert.equal(total, metric === "units" ? 80 : 81);
    assert.equal(shares.at(-1).percentage, null);
    assert(Math.abs(shares.reduce((sum, share) => sum + (share.percentage ?? 0), 0) - 100) < 1e-10);
    assert.equal(shares.reduce((sum, share) => sum + Math.round((share.displayPercentage ?? 0) * 10), 0), 1000);
  }
  assert.equal(records.length, 17);
});

test("six-hour sessions use recorded end, cross midnight and leave missing timestamps unassigned", () => {
  const localDate = (date) => date.toISOString().slice(0, 10);
  const drink = (startedAt, endedAt, alcoholUnits) => ({ startedAt, endedAt, alcoholUnits });
  const result = model.identifyAlcoholSessions([
    drink("2035-02-02T23:00:00Z", null, 2),
    drink("2035-02-01T21:00:00Z", null, 3),
    drink("2035-02-01T23:00:00Z", "2035-02-02T00:00:00Z", 4),
    drink("2035-02-02T06:00:00Z", null, null),
    drink("2035-02-02T12:00:01Z", null, 1),
    drink(null, null, 100),
    drink("2035-02-03T02:00:00Z", "2035-02-03T03:00:00Z", 5),
  ], localDate);
  assert.deepEqual(Array.from(result.sessions, (s) => [s.date, s.drinks.length, s.units, s.partial]), [
    ["2035-02-01", 3, 7, true], ["2035-02-02", 1, 1, false], ["2035-02-02", 2, 7, false],
  ]);
  assert.equal(result.sessions[2].end, Date.parse("2035-02-03T03:00:00Z"));
  assert.equal(result.unassigned.length, 1);
  assert.equal(model.alcoholSessionSummary(result.sessions).heaviest, result.sessions[0]);
});

test("median clock times span midnight and the heaviest occasion beats separate sessions on one date", () => {
  const localTime = (time) => new Date("2035-02-01T" + time).valueOf();
  const local = (start, end, units) => ({ date: "2035-02-01", start: localTime(start), end: localTime(end), units, partial: false, drinks: [{ endedAt: new Date(localTime(end)).toISOString() }] });
  const sessions = [local("23:00", "23:30", 5), local("01:00", "00:30", 5), local("00:00", "00:00", 9)];
  const summary = model.alcoholSessionSummary(sessions);
  assert.equal(summary.start, "00:00");
  assert.equal(summary.finish, "00:00");
  assert.equal(summary.heaviest.units, 9);
  assert.equal(model.alcoholSessionSummary([]).finish, null);
});

test("weekly average spans all inclusive calendar weeks and discloses missing units", () => {
  const days = new Map([["2035-02-02", day(6)], ["2035-02-19", day(9, true)], ["2035-02-26", day(30)]]);
  const average = model.alcoholWeeklyAverage(days, "2035-02-20", true);
  assert.equal(average.weeks, 4);
  assert.equal(average.value, 3.75);
  assert.equal(average.partial, true);
  const weeks = trackerAnalytics(days, trackerRange("2035-02-20", "month", 0), "2035-02-20", "alcohol", true).guideline;
  assert.deepEqual(Array.from(weeks, ({ value }) => value), [6, null, null, 9]);
});

test("alcohol analytics consolidates clear variants and keeps every distinct drink in the breakdown", () => {
  const date = "2035-02-01";
  const records = Array.from({ length: 12 }, (_, i) => ({ date, label: `Drink ${i}`, quantity: 1, amount: 2 }));
  records.push(
    { date, label: "White wine small glass", quantity: 2, amount: 1.5 },
    { date, label: "White wine", quantity: 3, amount: 5.4 },
    { date, label: "Gin & tonic", quantity: 1, amount: 2 },
    { date, label: "Gin and tonic", quantity: 1, amount: null },
    { date, label: "Espresso martini", quantity: 1, amount: 2 },
    { date, label: "Espresso martini shot", quantity: 1, amount: 1 },
  );
  for (const [metric, total, wine] of [["quantity", 21, 5], ["units", 35.9, 6.9]]) {
    const bars = model.rankAlcoholDrinks(records, { start: date, end: date }, date, metric);
    const result = model.trackerDrinkShares(bars);
    assert.equal(result.shares.length, 16);
    assert.equal(result.shares[0].label, "White wine");
    assert.equal(result.shares[0].value, wine);
    assert(Math.abs(result.total - total) < 1e-10);
    assert.equal(result.shares.reduce((sum, row) => sum + Math.round(row.displayPercentage * 10), 0), 1000);
  }
  assert.equal(records[12].label, "White wine small glass");
});

test("seasonal preferences compare quantities and UK units independently and group winter across years", () => {
  const drink = (date, label, category, quantity, amount) => ({ date, label, category, quantity, amount });
  const drinks = [
    drink("2034-12-31", "Wine", "wine", 3, 2),
    drink("2035-01-03", "Cocktail", "cocktail", 1, 10),
    drink("2035-03-01", "Lager", "beer", 2, null),
    drink("2035-04-04", "Cider", "cider", 1, 4),
    drink("2035-06-01", "Wine", "wine", 1, 2),
  ];
  assert.equal(model.alcoholSeason("2035-02-28").year, 2034);
  assert.equal(model.alcoholSeason("2035-09-01").name, "Autumn");
  const results = model.alcoholSeasonalPreferences(drinks, "2035-12-31");
  assert.deepEqual(Array.from(results, ({ label }) => label), ["Winter 2034–2035", "Spring 2035"]);
  assert.equal(results[0].quantityCategory, "Wine");
  assert.equal(results[0].unitCategory, "Spirits and spirit-based drinks");
  assert.equal(results[0].quantityDrink, "Wine");
  assert.equal(results[0].unitDrink, "Cocktail");
});


test("completed week denominators require seven known days and exclude the current week", () => {
  const values = new Map(Array.from({ length: 14 }, (_, i) => [
    `2035-01-${String(i + 1).padStart(2, "0")}`, day(i === 5 ? 7 : i === 12 ? 18 : 0),
  ]));
  const stats = model.alcoholConsumptionInsights(values, "2035-01-15");
  assert.equal(stats.eligibleWeeks, 2);
  assert.equal(stats.withinGuideline, 1);
  assert.equal(stats.weekendShare, 100);
  values.delete("2035-01-02");
  assert.equal(model.alcoholConsumptionInsights(values, "2035-01-15").eligibleWeeks, 1);
  assert.equal(model.alcoholConsumptionInsights(values, "2035-01-12").eligibleWeeks, 0);
});

test("incomplete completed months compare known subtotals without inferring intensity", () => {
  const dates = new Map([["2035-08-25", day(1)], ["2035-09-10", day(10)], ["2035-10-12", day(15, true)]]);
  const insight = model.alcoholConsumptionInsights(dates, "2035-11-02");
  assert.equal(insight.monthly.percent, 50);
  assert.equal(insight.monthly.partial, true);
  assert.equal(insight.monthly.intensity, null);
  assert.equal(insight.eligibleWeeks, 0);
});

test("occasion metrics use recorded ends and exclude partial totals from heavy-session denominators", () => {
  const report = model.identifyAlcoholSessions([
    { startedAt: "2035-02-01T22:00:00Z", endedAt: "2035-02-02T02:00:00Z", alcoholUnits: 8 },
    { startedAt: "2035-02-02T22:00:00Z", alcoholUnits: null },
    { startedAt: "2035-02-03T22:00:00Z", alcoholUnits: 4 },
  ], date => date.toISOString().slice(0, 10));
  assert.equal(model.observedSessionFinish(report.sessions[1]), null);
  const values = model.alcoholOccasionInsights(report.sessions);
  assert.equal(values.count, 2);
  assert.equal(values.heavy, 1);
  assert.equal(values.average, 6);
  assert.equal(values.duration, 240);
  assert.equal(values.durationCount, 1);
});

test("alcohol ranges stay separate from known amounts and aggregate across calendar periods", () => {
  const days = new Map([
    ["2035-02-06", day(4)],
    ["2035-02-07", { ...day(null), unitRange: { min: 2, max: 5 } }],
  ]);
  const stats = trackerAnalytics(days, { start: "2035-02-01", end: "2035-02-28" }, "2035-03-01", "alcohol", true);
  assert.equal(stats.total, 4);
  assert.equal(stats.activeDays, 2);
  assert.equal(stats.partial, true);
  assert.deepEqual({ ...stats.unitRange }, { min: 6, max: 9 });
  const feb = stats.bars("month", "amount")[0];
  assert.equal(feb.value, 4);
  assert.deepEqual({ ...feb.unitRange }, { min: 6, max: 9 });
  const ranged = stats.bars("day", "amount").find(bar => bar.key === "2035-02-07");
  assert.equal(ranged.value, null);
  assert.deepEqual({ ...ranged.unitRange }, { min: 2, max: 5 });
});
