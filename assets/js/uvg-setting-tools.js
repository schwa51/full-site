import { SETTING_TOOLS, settingResult } from "./uvg-setting-data.js";

function addText(parent, tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

for (const card of SETTING_TOOLS) {
  const root = document.querySelector(`[data-setting-card="${card.id}"]`);
  if (!root) continue;
  const { tables } = card;
  const select = root.querySelector("[data-setting-select]");
  const rollButton = root.querySelector("[data-setting-roll]");
  const status = root.querySelector("[data-setting-status]");
  const copyActions = root.querySelector("[data-setting-actions]");
  const copyButton = root.querySelector("[data-setting-copy]");
  const copyFallback = root.querySelector("[data-setting-copy-fallback]");
  const reveal = root.querySelector("[data-setting-gate-reveal]");
  const results = new Map(tables.map((table) => [table.id, new Map()]));
  const outputs = new Map(tables.map((table) => [table.id, root.querySelector(`[data-setting-output="${table.id}"]`)]));

  function groupIndexes(table) {
    if (table.id !== "scenery") return table.groups.keys();
    return [Number(select.value), 3, 4, 5, 6, 7];
  }

  function draw(table, groupIndex) {
    const face = Math.floor(Math.random() * table.sides) + 1;
    const values = settingResult(table, face);
    const fields = table.groups[groupIndex].map((index) => ({ label: table.columns[index], text: values[index] }));
    const result = { face, fields };
    results.get(table.id).set(groupIndex, result);
    return result;
  }

  function renderResult(output, table, groupIndex, result) {
    const group = document.createElement("div");
    group.className = "setting-result-group";
    addText(group, "p", `d${table.sides} · ${result.face}`, "setting-roll");
    const fields = document.createElement("dl");
    for (const { label, text } of result.fields) {
      const field = document.createElement("div");
      addText(field, "dt", label);
      addText(field, "dd", text);
      fields.append(field);
    }
    group.append(fields);

    if (table.groups.length > 1) {
      const labels = result.fields.map(({ label }) => label).join(" and ");
      const button = addText(group, "button", "Reroll", "uvg-button");
      button.type = "button";
      button.dataset.settingReroll = groupIndex;
      button.dataset.settingTable = table.id;
      button.setAttribute("aria-label", `Reroll ${labels.toLowerCase()}`);
    }
    output.append(group);
  }

  function render() {
    for (const table of tables) {
      const output = outputs.get(table.id);
      output.replaceChildren();
      if (card.id !== "histories" || table.id === select.value) {
        const rolls = results.get(table.id);
        for (const index of groupIndexes(table)) {
          if (rolls.has(index)) renderResult(output, table, index, rolls.get(index));
        }
      }
      output.hidden = output.childElementCount === 0;
    }
    updateCopy();
  }

  function showsResult(output) {
    const disclosure = output.closest("details");
    return !output.hidden && (!disclosure || disclosure.open);
  }

  function updateCopy() {
    copyActions.hidden = ![...outputs.values()].some(showsResult);
    copyFallback.hidden = true;
    copyButton.textContent = "Copy result";
  }

  function rollCard() {
    let activeTables = tables;
    if (card.id === "gates") {
      activeTables = tables.filter((table) => table.id !== "gate-sickness");
      results.get("gate-sickness").clear();
      reveal.hidden = false;
      reveal.open = false;
    }
    if (card.id === "histories") activeTables = tables.filter((table) => table.id === select.value);

    for (const table of activeTables) {
      const rolls = results.get(table.id);
      rolls.clear();
      for (const index of groupIndexes(table)) draw(table, index);
    }
    render();
    status.textContent = `${activeTables[0].title} result ready.`;
  }

  function selectOption() {
    if (card.id === "scenery" && results.get("scenery").size) {
      const table = tables[0];
      const index = Number(select.value);
      for (const terrain of [0, 1, 2]) results.get(table.id).delete(terrain);
      const result = draw(table, index);
      status.textContent = result.fields[0].text;
    }
    render();
  }

  async function copy() {
    const lines = [];
    for (const table of tables) {
      if (!showsResult(outputs.get(table.id))) continue;
      const rolls = results.get(table.id);
      lines.push(table.title);
      for (const index of groupIndexes(table)) {
        const result = rolls.get(index);
        if (result) lines.push(...result.fields.map(({ label, text }) => `${label}: ${text}`));
      }
      lines.push("");
    }
    if (!lines.length) {
      status.textContent = "Open the result you want to copy.";
      return;
    }
    const text = lines.join("\n").trimEnd();
    try {
      await navigator.clipboard.writeText(text);
      copyFallback.hidden = true;
      copyButton.textContent = "Copied";
      status.textContent = "Result copied.";
    } catch {
      const field = copyFallback.querySelector("textarea");
      copyFallback.hidden = false;
      field.value = text;
      field.focus();
      field.select();
      status.textContent = "Copy the selected result text.";
    }
  }

  rollButton.addEventListener("click", rollCard);
  select?.addEventListener("change", selectOption);
  for (const disclosure of root.querySelectorAll(".setting-gate-details")) {
    disclosure.addEventListener("toggle", updateCopy);
  }
  copyButton.addEventListener("click", copy);
  root.querySelector("[data-setting-sickness]")?.addEventListener("click", () => {
    const result = draw(tables.find(({ id }) => id === "gate-sickness"), 0);
    render();
    status.textContent = result.fields[0].text;
  });

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-setting-reroll]");
    if (!button) return;
    const { settingReroll, settingTable } = button.dataset;
    const table = tables.find(({ id }) => id === settingTable);
    const result = draw(table, Number(settingReroll));
    render();
    outputs.get(table.id).querySelector(`[data-setting-reroll="${settingReroll}"]`).focus();
    status.textContent = result.fields.map(({ label, text }) => `${label}. ${text}`).join(" ");
  });

  rollButton.hidden = false;
  root.querySelector("[data-setting-ui]").hidden = false;
}
