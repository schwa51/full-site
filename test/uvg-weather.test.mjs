import assert from "node:assert/strict";
import test from "node:test";
import { EXTREMES, MONTHS, PATTERNS } from "../assets/js/uvg-weather-data.js";
import {
  extremeAllowed, selectPattern, startWeather, stepWeather,
} from "../assets/js/uvg-weather-rules.js";
import {
  advanceTimeline, archiveTimeline, decodeTimeline, editDescriptions, encodeTimeline, formatWeather,
  JOURNAL_LIMIT, newTimeline, setPendingMonth, undoTimeline,
} from "../assets/js/uvg-weather-timeline.js";

function dice(...faces) {
  return (state, sides) => {
    assert.ok(faces[state] >= 1 && faces[state] <= sides, `Missing face for d${sides} at draw ${state}`);
    return [faces[state], state + 1];
  };
}

function fixedRoll(face) {
  return (state, sides) => [sides === 100 ? face : 1, state];
}

test("pattern dice boundaries, duration limits, and cooldown use campaign days", () => {
  for (const [first, last, pattern] of [
    [1, 50, "seasonal"], [51, 65, "warmer_drier"], [66, 80, "cooler_wetter"],
    [81, 90, "unsettled"], [91, 97, "windy"], [98, 100, "extreme"],
  ]) {
    for (const face of [first, last]) assert.equal(selectPattern("seasonal", 1, null, () => face), pattern);
  }
  assert.equal(selectPattern("windy", 1, null, () => 60), "seasonal");
  assert.equal(selectPattern("windy", 1, null, () => 61), "windy");
  assert.equal(selectPattern("extreme", 11, 10, () => assert.fail("Forced seasonal should use no d100")), "seasonal");
  for (let day = 11; day <= 17; day += 1) {
    assert.equal(extremeAllowed(day, 10), false);
    assert.equal(selectPattern("seasonal", day, 10, () => 98), "seasonal");
  }
  assert.equal(selectPattern("seasonal", 18, 10, () => 98), "extreme");
  assert.equal(startWeather("newfirst", 0, dice(1, 1, 1, 1, 1)).progress.active.end, 2);
  assert.equal(startWeather("newfirst", 0, dice(1, 4, 1, 1, 1)).progress.active.end, 5);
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
    const results = [1, 51, 66, 81, 91, 98].map((face) => startWeather(id, 0, fixedRoll(face)));
    assert.deepEqual(results.map(({ progress }) => progress.active.pattern), Object.keys(PATTERNS));
    for (const { record } of results) {
      assert.ok(record.dayText && record.nightText && record.detail && record.cue);
      assert.ok(0 <= record.nighttime.temp && record.nighttime.temp <= record.daytime.temp && record.daytime.temp <= 9);
    }
  }
  const freezingRain = startWeather("snowbringer", 0, fixedRoll(98)).record;
  assert.equal(freezingRain.special, "freezing-rain");
  assert.match(freezingRain.dayText, /Freezing rain/);
  assert.match(startWeather("newfirst", 0, fixedRoll(66)).record.dayText, /snow/);
  assert.match(startWeather("snowbringer", 0, fixedRoll(81)).record.detail, /Snowfall pauses/);
});

test("the middle of a disturbance is wetter than its arrival and clearing", () => {
  const roll = dice(66, 2, 60, 1, 1, 1, 1);
  const first = startWeather("unity", 0, roll);
  const middle = stepWeather(first.progress, first.record, roll);
  const last = stepWeather(middle.progress, middle.record, roll);
  assert.deepEqual([first, middle, last].map(({ record }) => record.daytime.moisture), ["showers", "rain", "showers"]);
  assert.deepEqual([first, middle, last].map(({ record }) => record.nighttime.moisture), ["damp", "wet", "damp"]);
  const shortRoll = fixedRoll(66);
  const short = startWeather("unity", 0, shortRoll);
  assert.equal(stepWeather(short.progress, short.record, shortRoll).record.daytime.moisture, "showers");
});

test("the extreme clearing cue appears on the last day, including one-day events", () => {
  const single = startWeather("deadwinter", 0, fixedRoll(98));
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
  const roll = dice(1, 4, 98, 2, 1, 1, 1, 1, 1, 1);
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
  const ordinary = dice(1, 4, 1, 1, 1, 91, 2, 1);
  const first = newTimeline("oldsecond", 0, "month", ordinary);
  const pending = setPendingMonth(first, "unity");
  const ordinaryNext = advanceTimeline(pending, 1, ordinary);
  assert.deepEqual(ordinaryNext.progress.active, first.progress.active);
  assert.equal(ordinaryNext.progress.next.pattern, "windy");
  assert.equal(ordinaryNext.journal.at(-1).phase, "middle");
  assert.equal(ordinaryNext.journal.at(-1).month, "unity");
  assert.equal(ordinaryNext.journal[0].month, "oldsecond");
  assert.deepEqual(undoTimeline(ordinaryNext), pending);

  const rolls = dice(98, 2, 1, 1, 98, 1, 1);
  const extreme = newTimeline("oldsecond", 0, "extreme", rolls);
  const next = advanceTimeline(setPendingMonth(extreme, "unity"), 1, rolls);
  assert.equal(next.blocks[0].end, 1);
  assert.equal(next.progress.active.pattern, "seasonal");
  assert.equal(next.progress.lastExtremeEnd, 1);
  assert.equal(next.progress.next.pattern, "seasonal");
  assert.deepEqual(decodeTimeline(encodeTimeline(next)), next);
});

test("a month change at a boundary cancels a queued extreme before it starts", () => {
  const roll = dice(1, 1, 98, 2, 1, 1, 1, 1, 1, 1);
  const initial = newTimeline("oldsecond", 0, "boundary", roll);
  const final = advanceTimeline(initial, 1, roll);
  assert.equal(final.journal.at(-1).cue, EXTREMES.oldsecond.approach);
  const next = advanceTimeline(setPendingMonth(final, "unity"), 1, roll);
  assert.equal(next.progress.active.start, 3);
  assert.equal(next.progress.active.pattern, "seasonal");
  assert.equal(next.progress.lastExtremeEnd, null);
  assert.equal(next.journal[1].cue, EXTREMES.oldsecond.approach);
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
