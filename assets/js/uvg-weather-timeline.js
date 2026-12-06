import { DAYS_PER_MONTH, EXTREMES, MOISTURE, MONTHS, PATTERNS, TEMPERATURES, WIND } from "./uvg-weather-data.js";
import { extremeAllowed, RANDOM_ENGINE, startWeather, stepWeather } from "./uvg-weather-rules.js";

export const SAVE_KEY = "vaughnrpgs.uvgWeather.v1";
export const SCHEMA_VERSION = 2;
export const RULES_VERSION = 2;
export const JOURNAL_LIMIT = 90;
export const ARCHIVE_COUNT = 60;
export const UNDO_LIMIT = 20;
export const TEXT_LIMIT = 2000;
export const FILE_LIMIT = 5 * 1024 * 1024;

const phases = ["first", "middle", "final", "only"];
const specialTags = ["blowing-dust", ...Object.values(EXTREMES).map(({ tag }) => tag)];
const isMonth = (value) => typeof value === "string" && Object.hasOwn(MONTHS, value);
const isPattern = (value) => typeof value === "string" && Object.hasOwn(PATTERNS, value);
const isDay = (value) => Number.isSafeInteger(value) && value > 0;
const isMonthDay = (value) => Number.isInteger(value) && value >= 1 && value <= DAYS_PER_MONTH;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.length <= TEXT_LIMIT;
const isSummary = (value) => isText(value) && value.trim() !== "";

export function newTimeline(month, seed, id, roll) {
  const { progress, record } = startWeather(month, seed, roll);
  return { id, progress, journal: [record], blocks: [progress.active], undo: [] };
}

function remember(state, changes, record) {
  const snapshot = {
    progress: state.progress,
    journalLength: state.journal.length,
    blockLength: state.blocks.length,
    lastBlock: state.blocks.at(-1),
  };
  if (record) snapshot.override = record.override;
  const undo = [...state.undo, snapshot].slice(-UNDO_LIMIT);
  return { ...state, ...changes, undo };
}

export function advanceTimeline(state, count, roll) {
  if (![1, 7].includes(count) || state.journal.length + count > JOURNAL_LIMIT) {
    throw new RangeError("Archive older weather before advancing.");
  }
  if (state.progress.day + count > Number.MAX_SAFE_INTEGER - 10) {
    throw new RangeError("The campaign day counter has reached its limit.");
  }
  const journal = [...state.journal];
  const blocks = [...state.blocks];
  let { progress } = state;
  for (let step = 0; step < count; step += 1) {
    const result = stepWeather(progress, journal.at(-1), roll);
    if (result.shortened) blocks[blocks.length - 1] = result.shortened;
    if (result.progress.active !== progress.active) blocks.push(result.progress.active);
    journal.push(result.record);
    progress = result.progress;
  }
  return remember(state, { progress, journal, blocks });
}

export function setPendingMonth(state, month) {
  if (month !== null && !isMonth(month)) throw new TypeError("Choose a UVG month.");
  const pendingMonth = month === state.progress.month ? null : month;
  if (pendingMonth === state.progress.pendingMonth) return state;
  return remember(state, { progress: { ...state.progress, pendingMonth } });
}

function validOverride(value) {
  return value === null || (isObject(value) && isSummary(value.day) && isSummary(value.night) && isText(value.note));
}

export function editDescriptions(state, override) {
  if (!validOverride(override)) throw new TypeError("Enter day and night descriptions within the text limit.");
  const record = state.journal.at(-1);
  if (JSON.stringify(record.override) === JSON.stringify(override)) return state;
  return remember(state, { journal: [...state.journal.slice(0, -1), { ...record, override }] }, record);
}

function undoFrom(state) {
  const snapshot = state.undo.at(-1);
  const journal = state.journal.slice(0, snapshot.journalLength);
  const blocks = state.blocks.slice(0, snapshot.blockLength);
  if (Object.hasOwn(snapshot, "override")) journal[journal.length - 1] = { ...journal.at(-1), override: snapshot.override };
  blocks[blocks.length - 1] = snapshot.lastBlock;
  return { ...state, progress: snapshot.progress, journal, blocks, undo: state.undo.slice(0, -1) };
}

export function undoTimeline(state) {
  return state.undo.length ? undoFrom(state) : state;
}

export function archiveTimeline(state) {
  if (state.journal.length <= ARCHIVE_COUNT) throw new RangeError("Keep at least one day in the browser journal.");
  const journal = state.journal.slice(ARCHIVE_COUNT);
  const blocks = state.blocks.filter(({ end }) => end >= journal[0].day);
  return { ...state, journal, blocks, undo: [] };
}

export function displayRecord(record) {
  return {
    day: record.override?.day ?? record.dayText,
    night: record.override?.night ?? record.nightText,
    note: record.override?.note ?? "",
    edited: record.override !== null,
  };
}

export function weatherDate({ month, monthDay }) {
  return monthDay === null ? MONTHS[month].name : `${MONTHS[month].name} ${monthDay}`;
}

export function formatWeather(records, markdown = false) {
  const heading = markdown ? "## " : "";
  return records.map((record) => {
    const shown = displayRecord(record);
    return [
      `${heading}${weatherDate(record)} · Campaign day ${record.day}${shown.edited ? " (GM edited)" : ""}`,
      `Day: ${shown.day}`,
      `Night: ${shown.night}`,
      `Observation: ${record.detail}`,
      `Approach: ${record.cue}`,
      record.hazard ? `Environmental hazard: ${record.hazard}` : "",
      record.weird ? `Weird sighting: ${record.weird}` : "",
      shown.note ? `GM note: ${shown.note}` : "",
    ].filter(Boolean).join("\n");
  }).join("\n\n");
}

const format = "vaughnrpgs-uvg-weather";

export function encodeTimeline(timeline, exportedAt = null) {
  const save = { format, schemaVersion: SCHEMA_VERSION, rulesVersion: RULES_VERSION, randomEngine: RANDOM_ENGINE, timeline };
  if (exportedAt) save.exportedAt = exportedAt;
  return JSON.stringify(save, null, exportedAt ? 2 : undefined);
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function validBlock(block) {
  if (!isObject(block) || !isPattern(block.pattern) || !isDay(block.start) || !isDay(block.end)) return false;
  const duration = block.end - block.start + 1;
  return block.pattern === "extreme" ? duration >= 1 && duration <= 2 : duration >= 2 && duration <= 5;
}

function sameBlock(left, right) {
  return left.start === right.start && left.end === right.end &&
    left.pattern === right.pattern && left.month === right.month;
}

function validPeriod(value) {
  return isObject(value) && Number.isInteger(value.temp) && value.temp >= 0 &&
    value.temp < TEMPERATURES.length && value.label === TEMPERATURES[value.temp] &&
    MOISTURE.includes(value.moisture) && WIND.includes(value.wind);
}

function validSuccessor(previous, next, legacy) {
  if (previous === "extreme") return next === "seasonal";
  return !legacy || previous === "seasonal" || next === "seasonal" || previous === next;
}

function validateProgress(progress, first, last, latestBlock, lastRecordedExtreme, legacy) {
  check(isObject(progress) && progress.day === last.day && progress.month === last.month &&
    (progress.pendingMonth === null || (isMonth(progress.pendingMonth) && progress.pendingMonth !== progress.month)),
  "The saved campaign day or pending month is invalid.");
  check(legacy || (isMonthDay(progress.monthDay) && (last.monthDay === null || progress.monthDay === last.monthDay)),
    "The saved calendar date does not match the journal.");
  check(Number.isInteger(progress.random) && progress.random >= 0 && progress.random <= 0xffffffff,
    "The saved random state is invalid.");
  const { active, next, lastExtremeEnd } = progress;
  check(validBlock(active) && sameBlock(active, latestBlock) && active.start <= last.day && active.end >= last.day,
    "The active weather block is invalid.");
  check(lastExtremeEnd === lastRecordedExtreme || (lastRecordedExtreme === null &&
      isDay(lastExtremeEnd) && lastExtremeEnd < first.day),
    "The saved extreme cooldown does not match the journal.");
  check(active.pattern !== "extreme" || extremeAllowed(active.start, lastExtremeEnd),
    "The active extreme began during the cooldown.");
  check(validBlock(next) && next.start === active.end + 1 && validSuccessor(active.pattern, next.pattern, legacy) &&
    (next.pattern !== "extreme" || extremeAllowed(next.start, lastExtremeEnd)),
  "The queued weather block is invalid.");
}

function validateJournal(state, legacy) {
  const { journal, blocks } = state;
  check(Array.isArray(journal) && journal.length >= 1 && journal.length <= JOURNAL_LIMIT &&
    Array.isArray(blocks) && blocks.length >= 1 && blocks.length <= journal.length,
  "The save must contain a journal of 1–90 days and its weather blocks.");

  const first = journal[0];
  const last = journal.at(-1);
  check(isObject(first) && isDay(first.day) && isObject(last) && isDay(last.day) &&
    last.day <= Number.MAX_SAFE_INTEGER - 10, "The campaign day is invalid.");
  const byStart = new Map();
  let previous;
  let lastExtreme = null;
  let completedExtreme = null;
  for (const block of blocks) {
    check(validBlock(block) && isMonth(block.month) && block.end >= first.day && block.start <= last.day &&
      (previous ? block.start === previous.end + 1 && validSuccessor(previous.pattern, block.pattern, legacy) : block.start <= first.day),
    "The journal's weather blocks are out of order.");
    if (block.pattern === "extreme") {
      check(extremeAllowed(block.start, lastExtreme), "Two extreme weather blocks are too close together.");
      lastExtreme = block.end;
      if (block.end < last.day) completedExtreme = block.end;
    }
    byStart.set(block.start, block);
    previous = block;
  }
  for (const [index, record] of journal.entries()) {
    check(isObject(record) && record.day === first.day + index && isMonth(record.month),
      "Journal days must be consecutive and have a valid UVG month.");
    const block = byStart.get(record.block);
    check(block && block.start <= record.day && block.end >= record.day &&
      (!legacy || block.pattern !== "extreme" || record.month === block.month), "A journal day references the wrong weather block.");
    check(phases.includes(record.phase) && validPeriod(record.daytime) && validPeriod(record.nighttime) &&
      record.nighttime.temp <= record.daytime.temp && (record.special === null || specialTags.includes(record.special)),
    "A saved day contains invalid weather conditions.");
    check([record.dayText, record.nightText, record.detail, record.cue].every(isSummary) && validOverride(record.override),
      "A saved description is missing or exceeds the text limit.");
    if (!legacy) {
      const priorDay = journal[index - 1];
      const hasPriorDate = priorDay && priorDay.monthDay !== null;
      check((record.monthDay === null && !hasPriorDate) || (isMonthDay(record.monthDay) &&
        (!hasPriorDate || record.monthDay === (priorDay.month === record.month ? priorDay.monthDay + 1 : 1))),
      "The journal contains an invalid UVG calendar date.");
      check([record.hazard, record.weird].every((value) => value === null || isSummary(value)),
        "A field observation exceeds the text limit.");
    }
  }
  validateProgress(state.progress, first, last, previous, completedExtreme, legacy);
}

function migrateCalendar(state) {
  // Old journals had months but no dates. Keep those entries intact and use the
  // known days in the current month to anchor the calendar for future entries.
  let monthDay = 0;
  const dates = state.journal.map((record, index) => {
    if (record.month !== state.journal[index - 1]?.month) monthDay = 0;
    monthDay = Math.min(monthDay + 1, DAYS_PER_MONTH);
    return monthDay;
  });
  return {
    ...state,
    progress: { ...state.progress, monthDay: dates.at(-1) },
    journal: state.journal.map((record) => ({ ...record, monthDay: null, hazard: null, weird: null })),
    undo: state.undo.map((snapshot) => ({
      ...snapshot,
      progress: { ...snapshot.progress, monthDay: dates[snapshot.journalLength - 1] },
    })),
  };
}

export function decodeTimeline(raw) {
  let save;
  try {
    save = JSON.parse(raw);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  check(isObject(save) && save.format === format, "Choose a UVG Weather JSON backup.");
  const legacy = save.schemaVersion === 1 && save.rulesVersion === 1;
  check((legacy || (save.schemaVersion === SCHEMA_VERSION && save.rulesVersion === RULES_VERSION)) && save.randomEngine === RANDOM_ENGINE,
    "This UVG Weather backup uses an unsupported version.");
  const state = save.timeline;
  check(isObject(state) && isSummary(state.id) && state.id.length <= 100 &&
    Array.isArray(state.undo) && state.undo.length <= UNDO_LIMIT, "The timeline or its undo history is invalid.");
  validateJournal(state, legacy);

  let earlier = state;
  while (earlier.undo.length) {
    const snapshot = earlier.undo.at(-1);
    check(isObject(snapshot) && Number.isInteger(snapshot.journalLength) && Number.isInteger(snapshot.blockLength) &&
      snapshot.journalLength > 0 && [0, 1, 7].includes(earlier.journal.length - snapshot.journalLength) &&
      snapshot.blockLength > 0 && snapshot.blockLength <= earlier.blocks.length &&
      validBlock(snapshot.lastBlock) && (!Object.hasOwn(snapshot, "override") ||
        (snapshot.journalLength === earlier.journal.length && validOverride(snapshot.override))),
    "The backup contains an invalid undo action.");
    earlier = undoFrom(earlier);
    validateJournal(earlier, legacy);
  }
  return legacy ? migrateCalendar(state) : state;
}
