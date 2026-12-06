import { DAYS_PER_MONTH, DEFAULT_MONTH, EXTREMES, MONTHS, nextMonth, PATTERNS } from "./uvg-weather-data.js";
import { EXTREME_COOLDOWN } from "./uvg-weather-rules.js";
import { openWeatherStorage, readWeatherSave, replaceWeatherSave } from "./uvg-weather-storage.js";
import {
  advanceTimeline, ARCHIVE_COUNT, archiveTimeline, decodeTimeline, displayRecord, editDescriptions,
  encodeTimeline, FILE_LIMIT, formatWeather, JOURNAL_LIMIT, newTimeline, RULES_VERSION, SAVE_KEY,
  setPendingMonth, undoTimeline, weatherDate,
} from "./uvg-weather-timeline.js";

const root = document.querySelector("[data-weather]");
const element = (name) => root.querySelector(`[data-${name}]`);
const action = (name) => root.querySelector(`[data-action="${name}"]`);
const text = (name, value) => { element(name).textContent = value; };
const monthSelect = element("month");
const editDialog = element("edit-dialog");
const editForm = element("edit-form");
const confirmDialog = element("confirm-dialog");
const fileInput = element("file");

const PAGE_SIZE = 7;
let state = null;
let viewedDay = null;
let journalShown = PAGE_SIZE;
let db = null;
let expected = null;
let broken = false;
let conflict = false;
let unsaved = false;
let busy = false;
let confirmation = null;

let channel;
try {
  channel = new BroadcastChannel(SAVE_KEY);
  channel.onmessage = checkForUpdate;
} catch {
  // A visibility check and the transactional write also detect stale saves.
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkForUpdate();
});

for (const [id, month] of Object.entries(MONTHS)) monthSelect.add(new Option(month.name, id));
monthSelect.value = DEFAULT_MONTH;

const feedback = (message) => text("feedback", message);
const mutable = () => !busy && !conflict && !broken;
const isLatest = () => state !== null && viewedDay === state.progress.day;
const viewed = () => state.journal[viewedDay - state.journal[0].day];

function renderStorage() {
  let status = "Start a timeline or import a JSON backup.";
  if (state) status = "Saved in this browser.";
  if (!db || unsaved) status = "Browser storage is unavailable. Download a backup to keep your weather.";
  if (broken) status = "The browser save could not be read. Download it before starting a new timeline.";
  if (conflict) status = "The browser save changed in another tab. Load it before making more changes.";
  text("save-status", status);
  action("reload").hidden = !conflict;
  action("raw").hidden = !broken;
  action("reset").hidden = !state && !broken;
  action("reset").disabled = conflict;
  action("import").disabled = !mutable();
}

function renderDetails(record) {
  const baseline = MONTHS[record.month];
  const { active, next, lastExtremeEnd, day } = state.progress;
  const remaining = active.end - day;
  const lastExtreme = active.pattern === "extreme" ? active.end : lastExtremeEnd;
  text("baseline", `${baseline.name}. Day: ${baseline.dayText} Night: ${baseline.nightText}`);
  text("extreme", EXTREMES[record.month].label);
  text("pattern", `${PATTERNS[active.pattern]} · Days ${active.start}–${active.end} · ${remaining} after today`);
  text("queue", `${PATTERNS[next.pattern]} · Days ${next.start}–${next.end}`);
  text("cooldown", lastExtreme !== null && lastExtreme + EXTREME_COOLDOWN >= day
    ? `An extreme can next start on Day ${lastExtreme + EXTREME_COOLDOWN + 1}.`
    : "An extreme is eligible at a weather-pattern boundary.");
  text("version", RULES_VERSION);
}

function renderJournal() {
  const entries = state.journal.slice(-journalShown).reverse().map((record) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const shown = displayRecord(record);
    const summary = document.createElement("p");
    button.type = "button";
    button.dataset.day = record.day;
    button.textContent = `${weatherDate(record)} · Campaign day ${record.day}`;
    if (viewedDay === record.day) button.setAttribute("aria-current", "true");
    summary.textContent = `Day: ${shown.day} Night: ${shown.night}${shown.edited ? " · GM edited" : ""}`;
    item.append(button, summary);
    return item;
  });
  element("journal-list").replaceChildren(...entries);
  action("show-more").hidden = journalShown >= state.journal.length;
}

function render() {
  renderStorage();
  const hasTimeline = state !== null;
  for (const panel of ["current", "journal", "generator"]) element(panel).hidden = !hasTimeline;
  for (const button of ["export", "copy-day", "copy-week"]) action(button).hidden = !hasTimeline;
  action("start").hidden = hasTimeline;
  action("start").disabled = !mutable();
  action("archive").hidden = !hasTimeline || state.journal.length <= JOURNAL_LIMIT - PAGE_SIZE;
  action("archive").disabled = !mutable();
  const pendingMonth = state?.progress.pendingMonth;
  const rolloverMonth = state?.progress.monthDay === DAYS_PER_MONTH ? nextMonth(state.progress.month) : null;
  const followingMonth = pendingMonth ?? rolloverMonth;
  element("pending").hidden = !followingMonth;
  action("cancel-month").hidden = !pendingMonth;
  action("cancel-month").disabled = !mutable() || !isLatest();
  monthSelect.disabled = !mutable() || (hasTimeline && !isLatest());

  if (!hasTimeline) return;
  const { month } = state.progress;
  monthSelect.value = pendingMonth ?? month;
  if (followingMonth) text("pending", `${MONTHS[followingMonth].name} 1 starts on the next generated day.`);

  const record = viewed();
  const shown = displayRecord(record);
  text("view-label", `${isLatest() ? "Latest weather" : "Viewing history"} · Campaign day ${record.day}`);
  text("current-heading", weatherDate(record));
  text("day", shown.day);
  text("night", shown.night);
  text("detail", record.detail);
  text("cue", record.cue);
  for (const observation of ["hazard", "weird"]) {
    element(`${observation}-row`).hidden = record[observation] === null;
    text(observation, record[observation] ?? "");
  }
  text("note", shown.note);
  element("edited").hidden = !shown.edited;
  action("latest").hidden = isLatest();
  for (const button of ["advance", "week", "undo", "edit"]) action(button).disabled = !mutable() || !isLatest();
  action("undo").disabled ||= state.undo.length === 0;
  renderJournal();
  renderDetails(record);
}

function announceCurrent() {
  if (!state) return;
  const record = viewed();
  const shown = displayRecord(record);
  text("announcement", [
    `${weatherDate(record)}, campaign day ${record.day}.`, `Day. ${shown.day}`, `Night. ${shown.night}`,
    record.cue, record.hazard, record.weird,
  ].filter(Boolean).join(" "));
}

function showDay(day) {
  viewedDay = day;
  element("copy-fallback").hidden = true;
  render();
  element("current-heading").focus();
}

async function loadBrowserSave() {
  if (busy) return;
  busy = true;
  try {
    db ??= await openWeatherStorage();
    expected = await readWeatherSave(db);
    conflict = false;
    unsaved = false;
    broken = false;
    try {
      state = expected === null ? null : decodeTimeline(expected);
    } catch (error) {
      broken = true;
      feedback(error.message);
    }
    viewedDay = state?.progress.day ?? null;
    journalShown = PAGE_SIZE;
  } catch {
    db = null;
    unsaved = state !== null;
  } finally {
    busy = false;
    render();
    element("tool").hidden = false;
  }
}

async function checkForUpdate() {
  if (!db || busy || conflict) return;
  const previous = expected;
  try {
    const current = await readWeatherSave(db);
    if (!busy && expected === previous && current !== expected) {
      conflict = true;
      render();
    }
  } catch {
    // The next write surfaces a storage error and keeps its in-memory result.
  }
}

async function save(next, message = "") {
  if (busy || conflict || (next === state && !broken)) return false;
  busy = true;
  const raw = next === null ? null : encodeTimeline(next);
  let applied = true;
  try {
    if (db) {
      if (!await replaceWeatherSave(db, expected, raw)) {
        conflict = true;
        return false;
      }
      expected = raw;
      unsaved = false;
      channel?.postMessage("changed");
    } else {
      unsaved = next !== null;
    }
  } catch {
    unsaved = true;
    if (next === null) {
      applied = false;
      feedback("The browser save could not be cleared. Try again or keep a backup.");
    }
  } finally {
    busy = false;
    if (!conflict && applied) {
      state = next;
      viewedDay = state?.progress.day ?? null;
      broken = false;
      element("copy-fallback").hidden = true;
      if (!state) monthSelect.value = DEFAULT_MONTH;
      feedback(message);
    }
    render();
  }
  return applied;
}

function download(body, filename, mime) {
  const url = URL.createObjectURL(new Blob([body], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  root.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function exportSave() {
  if (!state) return;
  download(encodeTimeline(state, new Date().toISOString()), `uvg-weather-day-${state.progress.day}.json`, "application/json");
}

function downloadRaw() {
  download(expected, "uvg-weather-existing-save.json", "application/json");
}

async function copyWeather(records) {
  const summary = formatWeather(records);
  try {
    await navigator.clipboard.writeText(summary);
    element("copy-fallback").hidden = true;
    feedback("Weather copied.");
  } catch {
    const fallback = element("copy-fallback");
    const field = fallback.querySelector("textarea");
    fallback.hidden = false;
    field.value = summary;
    field.focus();
    field.select();
    feedback("Clipboard access is unavailable. Copy the selected weather text.");
  }
}

function confirm({ title, description, label, perform, backup, requireDownload = false }) {
  if (busy || conflict) return;
  confirmation = { perform, backup, requireDownload };
  text("confirm-title", title);
  text("confirm-text", description);
  action("confirm").textContent = label;
  action("confirm").disabled = requireDownload;
  action("confirm-download").hidden = !backup;
  if (backup) action("confirm-download").textContent = backup.label;
  confirmDialog.showModal();
}

function askToArchive() {
  const records = state.journal.slice(0, ARCHIVE_COUNT);
  const first = records[0].day;
  const last = records.at(-1).day;
  confirm({
    title: "Archive older weather",
    description: `Download Days ${first}–${last} before removing them from this browser. Archiving clears Undo and keeps the latest day and active weather.`,
    label: "Archive these days",
    requireDownload: true,
    backup: {
      label: "Download older days",
      run: () => download(`# UVG Weather\n\n${formatWeather(records, true)}\n`,
        `uvg-weather-days-${first}-${last}.md`, "text/markdown;charset=utf-8"),
    },
    perform: async () => {
      if (!mutable()) return;
      journalShown = PAGE_SIZE;
      await save(archiveTimeline(state), `Archived Days ${first}–${last}. The current weather is ready to advance.`);
      if (!conflict) action("advance").focus();
    },
  });
}

async function advance(count) {
  if (!mutable() || !isLatest()) return;
  if (state.journal.length + count > JOURNAL_LIMIT) {
    askToArchive();
    return;
  }
  if (await save(advanceTimeline(state, count))) announceCurrent();
}

function openEditor() {
  if (!mutable() || !isLatest()) return;
  const shown = displayRecord(viewed());
  editForm.elements.day.value = shown.day;
  editForm.elements.night.value = shown.night;
  editForm.elements.note.value = shown.note;
  action("restore").hidden = !shown.edited;
  editDialog.showModal();
}

editForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!mutable() || !isLatest()) {
    editDialog.close();
    return;
  }
  const data = new FormData(editForm);
  const override = Object.fromEntries(["day", "night", "note"].map((key) => [key, data.get(key).trim()]));
  if (!override.day || !override.night) {
    const field = editForm.elements[override.day ? "night" : "day"];
    field.setCustomValidity("Enter a weather description.");
    field.reportValidity();
    field.addEventListener("input", () => field.setCustomValidity(""), { once: true });
    return;
  }
  editDialog.close();
  if (await save(editDescriptions(state, override), "Descriptions updated.")) announceCurrent();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file || !mutable()) return;
  try {
    if (file.size > FILE_LIMIT) throw new Error("Choose a weather backup smaller than 5 MiB.");
    const imported = decodeTimeline(await file.text());
    const latest = imported.journal.at(-1);
    confirm({
      title: "Import weather timeline",
      description: `${weatherDate(latest)}, campaign day ${latest.day}, with ${imported.journal.length} journal entries. Importing replaces this browser's timeline and clears Undo.`,
      label: "Replace timeline",
      backup: state ? { label: "Download current backup", run: exportSave } : null,
      perform: async () => {
        if (!mutable()) return;
        journalShown = PAGE_SIZE;
        if (await save({ ...imported, undo: [] }, "Weather timeline imported.")) {
          element("current-heading").focus();
          announceCurrent();
        }
      },
    });
  } catch (error) {
    feedback(error.message);
  }
});

monthSelect.addEventListener("change", async () => {
  if (mutable() && isLatest()) await save(setPendingMonth(state, monthSelect.value));
});

const actions = {
  start: async () => {
    if (!mutable() || state) return;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const id = crypto.randomUUID();
    if (await save(newTimeline(monthSelect.value, seed, id))) {
      element("current-heading").focus();
      announceCurrent();
    }
  },
  advance: () => advance(1),
  week: () => advance(7),
  undo: async () => {
    if (mutable() && isLatest() && await save(undoTimeline(state), "Last weather action undone.")) {
      announceCurrent();
      if (action("undo").disabled) action("advance").focus();
    }
  },
  "cancel-month": async () => {
    if (mutable() && isLatest() && await save(setPendingMonth(state, null))) monthSelect.focus();
  },
  latest: () => showDay(state.progress.day),
  edit: openEditor,
  "close-edit": () => editDialog.close(),
  restore: async () => {
    editDialog.close();
    if (mutable() && isLatest() && await save(editDescriptions(state, null), "Generated descriptions restored.")) announceCurrent();
  },
  "copy-day": () => copyWeather([viewed()]),
  "copy-week": () => copyWeather(state.journal.slice(-PAGE_SIZE)),
  "show-more": () => {
    const previousLast = element("journal-list").children.length;
    journalShown += PAGE_SIZE;
    renderJournal();
    element("journal-list").children[previousLast]?.querySelector("button").focus();
  },
  archive: askToArchive,
  export: exportSave,
  import: () => fileInput.click(),
  raw: downloadRaw,
  reload: async () => {
    feedback("");
    await loadBrowserSave();
    if (state) element("current-heading").focus();
    else if (!broken) monthSelect.focus();
  },
  reset: () => confirm({
    title: "Start a new timeline",
    description: "This clears the weather timeline saved in this browser. Download a backup first if you want to keep it.",
    label: "Clear weather timeline",
    backup: broken ? { label: "Download existing save", run: downloadRaw } :
      { label: "Download JSON backup", run: exportSave },
    perform: async () => {
      journalShown = PAGE_SIZE;
      if (await save(null, "Weather timeline cleared.")) monthSelect.focus();
    },
  }),
  "close-confirm": () => confirmDialog.close(),
  "confirm-download": () => {
    confirmation.backup.run();
    if (confirmation.requireDownload) action("confirm").disabled = false;
  },
  confirm: async () => {
    const { perform } = confirmation;
    confirmDialog.close();
    await perform();
  },
};

root.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled || busy) return;
  try {
    if (button.dataset.day) showDay(Number(button.dataset.day));
    else if (button.dataset.action) await actions[button.dataset.action]();
  } catch (error) {
    feedback(error.message);
  }
});

await loadBrowserSave();
