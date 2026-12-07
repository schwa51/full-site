import assert from "node:assert/strict";
import test from "node:test";
import { SETTING_TOOLS, settingResult } from "../assets/js/uvg-setting-data.js";

const expectedTables = {
  voyagers: 100,
  "gate-names": 10,
  "gate-rumors": 6,
  "gate-condition": 6,
  "gate-function": 10,
  "gate-sickness": 20,
  scenery: 12,
  discoveries: 20,
  styles: 20,
  "forgotten-times": 12,
  "remembered-strife": 12,
  "fabled-stories": 12,
  "oral-histories": 12,
};

test("all setting tables cover every die face with complete rows", () => {
  const tables = SETTING_TOOLS.flatMap(({ tables }) => tables);
  assert.deepEqual(Object.fromEntries(tables.map(({ id, sides }) => [id, sides])), expectedTables);
  for (const table of tables) {
    let nextFace = 1;
    for (const row of table.rows) {
      assert.equal(row.first, nextFace, table.id);
      assert.ok(row.last >= row.first, table.id);
      assert.equal(row.values.length, table.columns.length, table.id);
      assert.ok(row.values.every((value) => value.trim()), table.id);
      for (let face = row.first; face <= row.last; face += 1) {
        assert.equal(settingResult(table, face), row.values);
      }
      nextFace = row.last + 1;
    }
    assert.equal(nextFace, table.sides + 1, table.id);
    assert.throws(() => settingResult(table, 0), RangeError);
    assert.throws(() => settingResult(table, table.sides + 1), RangeError);
    assert.deepEqual(table.groups.flat(), table.columns.map((_, index) => index), table.id);
  }
});

test("discovery distance and reward share a roll, while scenery fields can be rerolled separately", () => {
  const [{ tables: [discovery] }] = SETTING_TOOLS.filter(({ id }) => id === "discoveries");
  const [{ tables: [scenery] }] = SETTING_TOOLS.filter(({ id }) => id === "scenery");
  assert.deepEqual(discovery.groups[0].map((index) => discovery.columns[index]), ["Distance", "Reward guidance"]);
  assert.ok(scenery.groups.every((group) => group.length === 1));
});
