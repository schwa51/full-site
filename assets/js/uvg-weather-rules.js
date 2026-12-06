import { DAYS_PER_MONTH, EXTREMES, FIELD_OBSERVATIONS, MONTHS, nextMonth, TEMPERATURES } from "./uvg-weather-data.js";

export const RANDOM_ENGINE = "mulberry32-v1";
export const EXTREME_COOLDOWN = 7;

const UINT32_RANGE = 0x100000000;

// Mulberry32 with rejection sampling so each face of a die has equal weight.
export function rollDie(state, sides) {
  const limit = UINT32_RANGE - UINT32_RANGE % sides;
  let value;
  do {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = Math.imul(state ^ (state >>> 15), state | 1);
    word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
    value = (word ^ (word >>> 14)) >>> 0;
  } while (value >= limit);
  return [1 + value % sides, state];
}

const ordinaryWeights = [
  ["seasonal", 64], ["warmer_drier", 8], ["cooler_wetter", 7],
  ["warm_front", 6], ["unsettled", 7], ["windy", 5],
];

export function extremeAllowed(start, lastExtremeEnd) {
  return lastExtremeEnd === null || start - lastExtremeEnd > EXTREME_COOLDOWN;
}

export function selectPattern(previous, start, lastExtremeEnd, draw) {
  if (previous === "extreme") return "seasonal";
  if (extremeAllowed(start, lastExtremeEnd) && draw(100) >= 98) return "extreme";
  const choices = ordinaryWeights.filter(([pattern]) => pattern !== previous);
  let ticket = draw(choices.reduce((total, [, weight]) => total + weight, 0));
  for (const [pattern, weight] of choices) {
    ticket -= weight;
    if (ticket <= 0) return pattern;
  }
  throw new RangeError("Weather roll exceeds the pattern weights.");
}

function makeBlock(pattern, start, draw) {
  const duration = pattern === "extreme" ? draw(2) : draw(3) + (pattern === "seasonal" ? 2 : 1);
  return { pattern, start, end: start + duration - 1 };
}

function queueBlock(active, lastExtremeEnd, draw) {
  const start = active.end + 1;
  const lastExtreme = active.pattern === "extreme" ? active.end : lastExtremeEnd;
  return makeBlock(selectPattern(active.pattern, start, lastExtreme, draw), start, draw);
}

const clamp = (value) => Math.max(0, Math.min(TEMPERATURES.length - 1, value));
const lightened = { rain: "showers", storms: "showers", snow: "intermittent-snow", wet: "damp" };
const snowMoisture = ["snow", "intermittent-snow"];
const precipitation = ["wet", "showers", "rain", "storms", ...snowMoisture];

function period(temp, moisture, wind) {
  return { temp, label: TEMPERATURES[temp], moisture, wind };
}

function windFor(pattern, phase, moisture, night) {
  if (pattern === "windy") return !night && phase !== "final" ? "strong" : "moderate";
  if (["unsettled", "cooler_wetter", "warm_front"].includes(pattern) || moisture === "storms") return "moderate";
  return "light";
}

function ordinaryWeather(month, pattern, phase) {
  let { dayTemp, nightTemp, dayMoisture, nightMoisture } = month;
  const peak = phase === "middle" ? 1 : 0;
  if (pattern === "warmer_drier") {
    dayTemp += 1 + peak;
    nightTemp += 1 + peak;
    dayMoisture = nightMoisture = "dry";
  } else if (pattern === "cooler_wetter") {
    dayTemp -= 1 + peak;
    nightTemp -= 1 + peak;
    dayMoisture = "rain";
    nightMoisture = "wet";
  } else if (pattern === "warm_front") {
    dayTemp += 2 + peak;
    nightTemp += 2 + peak;
    dayMoisture = "rain";
    nightMoisture = "wet";
  } else if (pattern === "unsettled") {
    if (!["snow", "storms"].includes(dayMoisture)) dayMoisture = "showers";
    nightMoisture = "damp";
  }
  if (["cooler_wetter", "warm_front", "unsettled"].includes(pattern) && phase !== "middle") {
    dayMoisture = lightened[dayMoisture] ?? dayMoisture;
    nightMoisture = lightened[nightMoisture] ?? nightMoisture;
  }
  return [
    period(clamp(dayTemp), dayMoisture, windFor(pattern, phase, dayMoisture, false)),
    period(clamp(nightTemp), nightMoisture, windFor(pattern, phase, nightMoisture, true)),
  ];
}

function extremeWeather(month, extreme) {
  const { temperatures, moisture, wind } = extreme;
  const [day, night] = Array.isArray(temperatures)
    ? temperatures
    : [month.dayTemp + temperatures, month.nightTemp + temperatures];
  return [period(clamp(day), moisture[0], wind[0]), period(clamp(night), moisture[1], wind[1])];
}

function precipitationForm({ temp, moisture }) {
  if (snowMoisture.includes(moisture) || temp <= 3) return "snow";
  return temp === 4 ? "rain and sleet" : "rain";
}

function moistureText(conditions) {
  const { moisture } = conditions;
  if (moisture === "dry") return "dry air";
  if (moisture === "damp") return "damp air";
  if (moisture === "humid") return "humid air";
  if (moisture === "snow") return "snowfall";
  if (moisture === "intermittent-snow") return "breaks between spells of snow";
  const form = precipitationForm(conditions);
  if (moisture === "storms") return form === "snow" ? "snow squalls" : `gusty storms with ${form}`;
  if (moisture === "showers") return form === "rain and sleet" ? "passing showers of rain and sleet" : `passing ${form} showers`;
  return `${moisture === "wet" ? "intermittent light" : "steady"} ${form}`;
}

function describe(conditions, pattern, phase, night) {
  const { label, wind, moisture } = conditions;
  let windText = `${wind} winds`;
  if (pattern === "windy" && !night) {
    if (phase === "first") windText = "a wind building to strong gusts";
    if (phase === "final") windText = "a strong wind easing to moderate";
  }
  const blowing = pattern === "windy" && (wind === "strong" || (!night && phase === "final"));
  let moistureDescription = moistureText(conditions);
  if (blowing && precipitation.includes(moisture)) {
    moistureDescription = `wind-driven ${precipitationForm(conditions)}`;
  }
  if (blowing && moisture === "dry") moistureDescription = "dry air with blowing dust";
  return `${label} with ${moistureDescription} and ${windText}.`;
}

const details = {
  seasonal: [
    "The air settles into the month's familiar rhythm.",
    "The light shifts over the route as the day wears on.",
    "The day's weather keeps its familiar character.",
  ],
  warmer_drier: [
    "Clearer skies expose the caravan to the sun.",
    "Clouds thin as the day goes on.",
    "Dry air slips through the gaps in the canvas.",
  ],
  cooler_wetter: [
    "Low cloud drifts across the route.",
    "Moisture beads on exposed canvas.",
    "Damp air carries the smell of wet ground.",
  ],
  warm_front: [
    "A low bank of cloud spreads steadily across the sky.",
    "The wind feels noticeably milder between showers.",
    "The far horizon disappears under a curtain of precipitation.",
  ],
  unsettled: [
    "Sunlight and cloud shadow trade places across the grasslands.",
    "Brief shifts in the wind mark the passing weather.",
    "The sky clears briefly before cloud returns.",
  ],
  windy: [
    "Loose canvas snaps in the gusts.",
    "The wind carries sound away from the caravan.",
    "Sheltered hollows feel calmer than exposed ground.",
  ],
};

const approaches = {
  seasonal: "The wind settles and the clouds begin to break.",
  warmer_drier: "Clouds thin and the air grows warmer and drier.",
  cooler_wetter: "Low clouds gather and the wind feels cooler.",
  warm_front: "Milder air moves in beneath a wide bank of low cloud.",
  unsettled: "Broken clouds and shifting winds suggest changeable weather.",
  windy: "A steady wind begins to strengthen.",
};

function recovery(previous) {
  if (!previous) return "";
  const { daytime, nighttime, special } = previous;
  if (special === "thaw-refreeze" || special === "freezing-rain") {
    return "A glaze of ice remains on exposed surfaces.";
  }
  const forms = [daytime, nighttime].filter(({ moisture }) => precipitation.includes(moisture));
  if (forms.some((conditions) => precipitationForm(conditions) === "snow") && special !== "heavy-rain") {
    return "Snow from the previous spell still lies in sheltered places.";
  }
  if (forms.length) return "The ground is still damp from the previous spell.";
  if (special === "blowing-dust") return "Less dust hangs in the air as visibility improves.";
  return "";
}

function phaseOf(block, day) {
  if (block.start === block.end) return "only";
  if (day === block.start) return "first";
  if (day === block.end) return "final";
  return "middle";
}

function hazardFits(month, { temp, moisture, wind }, special, pattern) {
  const wet = precipitation.includes(moisture);
  switch (month) {
    case "newfirst": return temp <= 3;
    case "lastmonth": return wet && temp <= 3;
    case "firstmonth": return temp >= 4 && wet && !snowMoisture.includes(moisture);
    case "greenmonth": return wet;
    case "redmonth": return moisture === "storms" || moisture === "rain";
    case "orangemonth": return special === "blowing-dust";
    case "yellowmonth": return temp >= 8 && moisture === "dry";
    case "oldsecond": return moisture === "storms";
    case "unity": return moisture === "rain" || moisture === "storms";
    case "violetmonth": return wet && temp >= 4;
    case "snowbringer": return wind === "strong" || pattern === "windy";
    case "deadwinter": return wet && (temp <= 3 || snowMoisture.includes(moisture));
  }
}

function resolveDay({ day, month: monthId, monthDay, active, next }, previous, previousPattern, draw) {
  const { pattern, start, end } = active;
  const month = MONTHS[monthId];
  const phase = phaseOf(active, day);
  const extreme = pattern === "extreme" ? EXTREMES[active.month] : null;
  const [daytime, nighttime] = extreme
    ? extremeWeather(MONTHS[active.month], extreme)
    : ordinaryWeather(month, pattern, phase);

  let special = extreme?.tag ?? null;
  if (pattern === "windy" && daytime.moisture === "dry") special = "blowing-dust";
  let detail = extreme ? extreme.detail : details[pattern][draw(3) - 1];
  if (pattern === "unsettled" && month.dayMoisture === "snow") {
    detail = "Snowfall pauses briefly before returning.";
  }
  if (pattern === "cooler_wetter" && daytime.temp <= 3 && detail !== details.cooler_wetter[0]) {
    detail = "Fine snow collects on exposed canvas.";
  }
  if (pattern === "seasonal" && day === start && previousPattern !== "seasonal") {
    detail = recovery(previous) || detail;
  }

  let cue = "No clear sign of a change.";
  if (day === end) {
    if (extreme) cue = "By the end of the day, the worst of the weather begins to ease.";
    else if (pattern === next.pattern) cue = "There is little sign of a change.";
    else if (next.pattern === "extreme") {
      const nextMonthId = monthDay === DAYS_PER_MONTH ? nextMonth(monthId) : monthId;
      cue = EXTREMES[nextMonthId].approach;
    }
    else cue = approaches[next.pattern];
  }

  // Roll once per block. Terrain-dependent hazards are prompts for the GM.
  const midpoint = day - start === Math.floor((end - start + 1) / 2);
  const { hazard, weird } = FIELD_OBSERVATIONS[monthId];
  const hazardText = midpoint && hazardFits(monthId, daytime, special, pattern) && draw(100) <= 20 ? hazard : null;
  const weirdText = midpoint && draw(100) <= 10 ? weird : null;

  return {
    day, month: monthId, monthDay, block: start, phase, daytime, nighttime, special,
    dayText: extreme?.day ?? (pattern === "seasonal" ? month.dayText : describe(daytime, pattern, phase, false)),
    nightText: extreme?.night ?? (pattern === "seasonal" ? month.nightText : describe(nighttime, pattern, phase, true)),
    detail, cue, hazard: hazardText, weird: weirdText, override: null,
  };
}

function resolveStep(progress, previous, roll, update) {
  let random = progress.random;
  const draw = (sides) => {
    const [face, state] = roll(random, sides);
    random = state;
    return face;
  };
  const { state, shortened } = update(draw);
  const record = resolveDay(state, previous, progress.active?.pattern, draw);
  return { progress: { ...state, random }, record, shortened };
}

export function startWeather(month, seed, roll = rollDie) {
  return resolveStep({ random: seed }, null, roll, (draw) => {
    const active = { ...makeBlock(selectPattern(null, 1, null, draw), 1, draw), month };
    return {
      state: { day: 1, month, monthDay: 1, pendingMonth: null, active, next: queueBlock(active, null, draw), lastExtremeEnd: null },
      shortened: null,
    };
  });
}

export function stepWeather(progress, previous, roll = rollDie) {
  return resolveStep(progress, previous, roll, (draw) => {
    const day = progress.day + 1;
    const manualMonth = progress.pendingMonth !== null;
    const rollover = progress.monthDay === DAYS_PER_MONTH;
    const month = progress.pendingMonth ?? (rollover ? nextMonth(progress.month) : progress.month);
    const monthDay = manualMonth || rollover ? 1 : progress.monthDay + 1;
    const expired = day > progress.active.end;
    let { active, next, lastExtremeEnd } = progress;
    let shortened = null;

    if (expired) {
      if (active.pattern === "extreme") lastExtremeEnd = active.end;
      active = { ...next, month };
    }
    if (manualMonth && active.pattern === "extreme") {
      if (!expired) {
        shortened = { ...active, end: day - 1 };
        lastExtremeEnd = shortened.end;
      }
      active = { ...makeBlock("seasonal", day, draw), month };
    }
    if (expired || manualMonth) next = queueBlock(active, lastExtremeEnd, draw);

    return {
      state: { day, month, monthDay, pendingMonth: null, active, next, lastExtremeEnd },
      shortened,
    };
  });
}
