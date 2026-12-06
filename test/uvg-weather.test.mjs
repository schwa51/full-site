import assert from "node:assert/strict";
import test from "node:test";
import { EXTREMES, FIELD_OBSERVATIONS, MONTHS, PATTERNS } from "../assets/js/uvg-weather-data.js";
import {
  extremeAllowed, selectPattern, startWeather, stepWeather,
} from "../assets/js/uvg-weather-rules.js";
import {
  advanceTimeline, archiveTimeline, decodeTimeline, editDescriptions, encodeTimeline, formatWeather,
  JOURNAL_LIMIT, newTimeline, setPendingMonth, undoTimeline,
} from "../assets/js/uvg-weather-timeline.js";

function dice(...faces) {
  return (state, sides) => {
    const face = faces[state] ?? 1;
    assert.ok(face >= 1 && face <= sides, `Invalid face for d${sides} at draw ${state}`);
    return [face, state + 1];
  };
}

function fixedRoll(ticket = 1, extremeRoll = 50) {
  return (state, sides) => [sides === 100 ? extremeRoll : sides === 97 ? ticket : 1, state];
}

test("pattern dice boundaries, duration limits, and cooldown use campaign days", () => {
  for (const [first, last, pattern] of [
    [1, 64, "seasonal"], [65, 72, "warmer_drier"], [73, 79, "cooler_wetter"],
    [80, 85, "warm_front"], [86, 92, "unsettled"], [93, 97, "windy"],
  ]) {
    for (const ticket of [first, last]) {
      assert.equal(selectPattern(null, 1, null, (sides) => sides === 100 ? 97 : ticket), pattern);
    }
  }
  for (const pattern of Object.keys(PATTERNS)) {
    assert.notEqual(selectPattern(pattern, 1, null, () => 1), pattern);
  }
  assert.equal(selectPattern("extreme", 11, 10, () => assert.fail("Forced seasonal should use no d100")), "seasonal");
  for (let day = 11; day <= 17; day += 1) {
    assert.equal(extremeAllowed(day, 10), false);
    assert.equal(selectPattern("seasonal", day, 10, (sides) => {
      assert.notEqual(sides, 100);
      return 1;
    }), "warmer_drier");
  }
  assert.equal(selectPattern("seasonal", 18, 10, () => 98), "extreme");
  assert.equal(selectPattern("windy", 18, 10, () => 100), "extreme");
  assert.equal(startWeather("newfirst", 0, dice(1, 1, 1)).progress.active.end, 3);
  assert.equal(startWeather("newfirst", 0, dice(1, 1, 3)).progress.active.end, 5);
  assert.equal(startWeather("newfirst", 0, dice(1, 65, 1)).progress.active.end, 2);
  assert.equal(startWeather("newfirst", 0, dice(1, 65, 3)).progress.active.end, 4);
  assert.equal(startWeather("newfirst", 0, dice(100, 1, 1)).progress.active.end, 1);
  assert.equal(startWeather("newfirst", 0, dice(100, 2, 1)).progress.active.end, 2);
});

test("each monthly profile has coherent baseline, extreme, and pattern output", () => {
  assert.equal(Object.keys(MONTHS).length, 12);
  for (const [id, month] of Object.entries(MONTHS)) {
    assert.ok(EXTREMES[id].label);
    const baseline = startWeather(id, 0, fixedRoll(1)).record;
    assert.deepEqual([baseline.daytime.temp, baseline.nighttime.temp], [month.dayTemp, month.nightTemp]);
    assert.deepEqual([baseline.dayText, baseline.nightText], [month.dayText, month.nightText]);
    const results = [1, 65, 73, 80, 86, 93].map((ticket) => startWeather(id, 0, fixedRoll(ticket)));
    results.push(startWeather(id, 0, fixedRoll(1, 98)));
    assert.deepEqual(results.map(({ progress }) => progress.active.pattern), Object.keys(PATTERNS));
    for (const { record } of results) {
      assert.ok(record.dayText && record.nightText && record.detail && record.cue);
      assert.ok(0 <= record.nighttime.temp && record.nighttime.temp <= record.daytime.temp && record.daytime.temp <= 9);
    }
  }
  const freezingRain = startWeather("snowbringer", 0, fixedRoll(1, 98)).record;
  assert.equal(freezingRain.special, "freezing-rain");
  assert.match(freezingRain.dayText, /Freezing rain/);
  assert.match(startWeather("newfirst", 0, fixedRoll(73)).record.dayText, /snow/);
  assert.match(startWeather("snowbringer", 0, fixedRoll(86)).record.detail, /Snowfall pauses/);
});

test("the middle of a disturbance is wetter than its arrival and clearing", () => {
  const roll = dice(1, 73, 2);
  const first = startWeather("unity", 0, roll);
  const middle = stepWeather(first.progress, first.record, roll);
  const last = stepWeather(middle.progress, middle.record, roll);
  assert.deepEqual([first, middle, last].map(({ record }) => record.daytime.moisture), ["showers", "rain", "showers"]);
  assert.deepEqual([first, middle, last].map(({ record }) => record.nighttime.moisture), ["damp", "wet", "damp"]);
  const shortRoll = fixedRoll(73);
  const short = startWeather("unity", 0, shortRoll);
  assert.equal(stepWeather(short.progress, short.record, shortRoll).record.daytime.moisture, "showers");
});

test("the extreme clearing cue appears on the last day, including one-day events", () => {
  const single = startWeather("deadwinter", 0, fixedRoll(1, 98));
  assert.match(single.record.cue, /worst of the weather begins to ease/);
  const roll = dice(98, 2, 1, 1, 1, 1);
  const first = startWeather("deadwinter", 0, roll);
  const second = stepWeather(first.progress, first.record, roll);
  const third = stepWeather(second.progress, second.record, roll);
  assert.match(first.record.cue, /No clear sign/);
  assert.match(second.record.cue, /worst of the weather begins to ease/);
  assert.equal(third.progress.active.pattern, "seasonal");
  assert.match(third.record.detail, /Snow from the previous spell/);
});

test("seven-day advance matches seven single steps and undoes as one action", () => {
  const initial = newTimeline("orangemonth", 53433, "week");
  const week = advanceTimeline(initial, 7);
  const singles = Array.from({ length: 7 }).reduce((state) => advanceTimeline(state, 1), initial);
  assert.deepEqual(week.progress, singles.progress);
  assert.deepEqual(week.journal, singles.journal);
  assert.deepEqual(week.blocks, singles.blocks);
  assert.equal(week.progress.day, 8);
  assert.deepEqual(undoTimeline(week), initial);
  assert.deepEqual(advanceTimeline(undoTimeline(week), 7), week);
});

test("reload preserves an active block, its queue, and the deterministic next day", () => {
  const roll = dice(1, 1, 3, 98, 2);
  let state = newTimeline("oldsecond", 0, "reload", roll);
  for (let index = 0; index < 2; index += 1) state = advanceTimeline(state, 1, roll);
  const saved = decodeTimeline(encodeTimeline(state));
  assert.deepEqual(saved, state);
  assert.equal(saved.progress.active.end - saved.progress.day, 2);
  assert.equal(saved.progress.next.start, 6);
  assert.equal(saved.progress.next.pattern, "extreme");
  for (let index = 0; index < 2; index += 1) state = advanceTimeline(state, 1, roll);
  assert.equal(state.journal.at(-1).cue, EXTREMES.oldsecond.approach);
  assert.deepEqual(advanceTimeline(saved, 1, roll), advanceTimeline(decodeTimeline(encodeTimeline(saved)), 1, roll));
});

test("pending months preserve ordinary block phases and shorten ongoing extremes", () => {
  const ordinary = dice(1, 1, 3, 1, 1, 1, 1, 1, 33, 2);
  const first = newTimeline("oldsecond", 0, "month", ordinary);
  const pending = setPendingMonth(first, "unity");
  const ordinaryNext = advanceTimeline(pending, 1, ordinary);
  assert.deepEqual(ordinaryNext.progress.active, first.progress.active);
  assert.equal(ordinaryNext.progress.next.pattern, "windy");
  assert.equal(ordinaryNext.journal.at(-1).phase, "middle");
  assert.equal(ordinaryNext.journal.at(-1).month, "unity");
  assert.equal(ordinaryNext.journal[0].month, "oldsecond");
  assert.deepEqual(undoTimeline(ordinaryNext), pending);

  const rolls = dice(98, 2, 1);
  const extreme = newTimeline("oldsecond", 0, "extreme", rolls);
  const next = advanceTimeline(setPendingMonth(extreme, "unity"), 1, rolls);
  assert.equal(next.blocks[0].end, 1);
  assert.equal(next.progress.active.pattern, "seasonal");
  assert.equal(next.progress.lastExtremeEnd, 1);
  assert.notEqual(next.progress.next.pattern, "extreme");
  assert.deepEqual(decodeTimeline(encodeTimeline(next)), next);
});

test("a month change at a boundary cancels a queued extreme before it starts", () => {
  const roll = dice(1, 1, 1, 98, 2);
  const initial = newTimeline("oldsecond", 0, "boundary", roll);
  const final = advanceTimeline(advanceTimeline(initial, 1, roll), 1, roll);
  assert.equal(final.journal.at(-1).cue, EXTREMES.oldsecond.approach);
  const next = advanceTimeline(setPendingMonth(final, "unity"), 1, roll);
  assert.equal(next.progress.active.start, 4);
  assert.equal(next.progress.active.pattern, "seasonal");
  assert.equal(next.progress.lastExtremeEnd, null);
  assert.equal(next.journal[2].cue, EXTREMES.oldsecond.approach);
  assert.deepEqual(decodeTimeline(encodeTimeline(next)), next);
});

test("edits change copy text without changing the underlying conditions or next roll", () => {
  const original = newTimeline("violetmonth", 16, "editing");
  const override = { day: "<b>Fog</b>", night: "Clear after dark.", note: "Caravan camped." };
  const edited = editDescriptions(original, override);
  assert.deepEqual(edited.progress, original.progress);
  assert.equal(edited.journal[0].dayText, original.journal[0].dayText);
  assert.match(formatWeather(edited.journal), /GM edited\)\nDay: <b>Fog<\/b>/);
  assert.deepEqual(advanceTimeline(edited, 1).journal.at(-1), advanceTimeline(original, 1).journal.at(-1));
  assert.deepEqual(undoTimeline(edited), original);
  assert.equal(editDescriptions(edited, null).journal[0].override, null);
  assert.deepEqual(decodeTimeline(encodeTimeline(edited)), edited);
});

test("archiving keeps recent records and preserves the forecast and deterministic continuation", () => {
  let state = newTimeline("newfirst", 686, "archive");
  for (let day = 1; day < JOURNAL_LIMIT; day += 1) state = advanceTimeline(state, 1);
  assert.equal(state.undo.length, 20);
  assert.deepEqual(decodeTimeline(encodeTimeline(state)), state);
  assert.throws(() => advanceTimeline(state, 7), /Archive/);

  const archived = archiveTimeline(state);
  assert.equal(archived.journal[0].day, 61);
  assert.equal(archived.journal.length, 30);
  assert.equal(archived.undo.length, 0);
  assert.deepEqual(archived.progress, state.progress);
  assert.deepEqual(decodeTimeline(encodeTimeline(archived)), archived);
  const expected = stepWeather(state.progress, state.journal.at(-1));
  assert.deepEqual(advanceTimeline(archived, 1).journal.at(-1), expected.record);
});

test("import rejects malformed versions, days, block references, and field lengths", () => {
  const state = newTimeline("violetmonth", 16, "validation");
  const save = JSON.parse(encodeTimeline(state));
  assert.throws(() => decodeTimeline("{"), /valid JSON/);
  assert.throws(() => decodeTimeline(JSON.stringify({ ...save, rulesVersion: -1 })), /unsupported version/);
  assert.throws(() => decodeTimeline(encodeTimeline({ ...state, journal: [{ ...state.journal[0], month: "constructor" }] })), /UVG month/);
  assert.throws(() => decodeTimeline(encodeTimeline({ ...state, journal: [{ ...state.journal[0], block: 2 }] })), /wrong weather block/);
  assert.throws(() => decodeTimeline(encodeTimeline({ ...state, journal: [...state.journal, ...state.journal] })), /consecutive/);
  assert.throws(() => editDescriptions(state, { day: "x".repeat(2001), night: "ok", note: "" }), /text limit/);
});

test("Newfirst can see a substantial thaw front, ice, and a weird sighting", () => {
  const warmRoll = dice(1, 80, 2);
  const warm = startWeather("newfirst", 0, warmRoll);
  const peak = stepWeather(warm.progress, warm.record, warmRoll).record;
  assert.equal(peak.daytime.temp, MONTHS.newfirst.dayTemp + 3);
  assert.match(peak.dayText, /rain and sleet/);
  assert.match(peak.nightText, /snow/);

  let state = newTimeline("newfirst", 0, "observations", dice());
  state = advanceTimeline(state, 1, dice());
  const record = state.journal.at(-1);
  assert.equal(record.hazard, FIELD_OBSERVATIONS.newfirst.hazard);
  assert.equal(record.weird, FIELD_OBSERVATIONS.newfirst.weird);
  assert.match(formatWeather([record], true), /Environmental hazard:.+\nWeird sighting:/);
  assert.deepEqual(decodeTimeline(encodeTimeline(state)), state);
});

test("days and weekly advances roll the calendar over and preserve elapsed campaign days", () => {
  for (const [start, following] of [["newfirst", "lastmonth"], ["deadwinter", "newfirst"]]) {
    let state = newTimeline(start, 512, "calendar");
    for (let week = 0; week < 4; week += 1) state = advanceTimeline(state, 7);
    const before = state;
    const after = advanceTimeline(state, 7);
    assert.deepEqual(after.journal.slice(28, 31).map(({ day, month, monthDay }) => [day, month, monthDay]), [
      [29, start, 29], [30, start, 30], [31, following, 1],
    ]);
    assert.equal(after.progress.monthDay, 6);
    assert.deepEqual(undoTimeline(after), before);
    assert.deepEqual(decodeTimeline(encodeTimeline(after)), after);
  }
});

test("a front can persist across natural rollover but a manual month starts on its first day", () => {
  const roll = dice(98, 2, 1);
  const { progress, record } = startWeather("deadwinter", 0, roll);
  const extreme = stepWeather({ ...progress, monthDay: 30 }, record, roll);
  assert.equal(extreme.record.month, "newfirst");
  assert.equal(extreme.record.monthDay, 1);
  assert.equal(extreme.record.special, "whiteout");
  assert.equal(extreme.progress.active, progress.active);

  let state = newTimeline("greenmonth", 4, "manual-calendar");
  state = advanceTimeline(state, 7);
  const next = advanceTimeline(setPendingMonth(state, "violetmonth"), 1);
  assert.equal(next.progress.month, "violetmonth");
  assert.equal(next.progress.monthDay, 1);
  assert.equal(next.progress.day, 9);
});

test("repeated rolls cannot keep Newfirst in the seasonal pattern", () => {
  const roll = (state) => [1, state];
  let weather = startWeather("newfirst", 0, roll);
  const summaries = new Set();
  for (let day = 1; day <= 30; day += 1) {
    summaries.add(weather.record.dayText);
    const next = stepWeather(weather.progress, weather.record, roll);
    if (weather.progress.active.end === day) {
      assert.notEqual(next.progress.active.pattern, weather.progress.active.pattern);
    }
    weather = next;
  }
  assert.ok(summaries.size > 1);
});

test("an older journal keeps its recorded text and rolls over after a long legacy month", () => {
  const roll = fixedRoll();
  let state = newTimeline("newfirst", 0, "old-save", roll);
  for (let week = 0; week < 5; week += 1) state = advanceTimeline(state, 7, roll);
  const backup = JSON.parse(encodeTimeline(state));
  backup.schemaVersion = 1;
  backup.rulesVersion = 1;
  backup.timeline.progress.month = "newfirst";
  delete backup.timeline.progress.monthDay;
  for (const block of backup.timeline.blocks) block.month = "newfirst";
  backup.timeline.progress.active.month = "newfirst";
  for (const record of backup.timeline.journal) {
    record.month = "newfirst";
    delete record.monthDay;
    delete record.hazard;
    delete record.weird;
  }
  for (const snapshot of backup.timeline.undo) {
    snapshot.progress.month = "newfirst";
    snapshot.progress.active.month = "newfirst";
    snapshot.lastBlock.month = "newfirst";
    delete snapshot.progress.monthDay;
  }
  const migrated = decodeTimeline(JSON.stringify(backup));
  assert.deepEqual(migrated.journal.map(({ dayText }) => dayText), state.journal.map(({ dayText }) => dayText));
  assert.equal(migrated.journal.at(-1).monthDay, null);
  assert.equal(migrated.progress.monthDay, 30);
  assert.equal(undoTimeline(migrated).progress.monthDay, 29);
  const next = advanceTimeline(migrated, 1, roll);
  assert.equal(next.progress.month, "lastmonth");
  assert.equal(next.progress.monthDay, 1);
  assert.deepEqual(decodeTimeline(encodeTimeline(next)), next);
});
