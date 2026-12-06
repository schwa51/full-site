export const TEMPERATURES = [
  "Arctic cold", "Glacial cold", "Bitterly cold", "Freezing", "Cold",
  "Cool", "Warm", "Hot", "Scorching", "Searing",
];

export const PATTERNS = {
  seasonal: "Seasonal weather",
  warmer_drier: "Warmer and drier",
  cooler_wetter: "Cooler and wetter",
  warm_front: "Warm, wet front",
  unsettled: "Unsettled weather",
  windy: "Windy spell",
  extreme: "Seasonal extreme",
};

// The public summaries are original prose based on the monthly climate profiles
// in Ultraviolet Grasslands and the Black City, second edition, printed p. 224.
export const MONTHS = Object.fromEntries([
  ["newfirst", "Newfirst", 1, 0, "dry", "dry", "A glacial chill under dry skies.", "Arctic cold settles in."],
  ["lastmonth", "Lastmonth", 3, 1, "dry", "dry", "Dry air and temperatures at freezing.", "A deep, dry freeze after dark."],
  ["firstmonth", "Firstmonth", 4, 3, "snow", "wet", "Wet flakes fall in the cold air.", "The night is wet and near freezing."],
  ["greenmonth", "Greenmonth", 5, 4, "showers", "wet", "Cool air between passing showers.", "Cold, wet conditions hold through the night."],
  ["redmonth", "Redmonth", 6, 5, "storms", "damp", "Storms break up a warm day.", "The air turns cool and stays damp."],
  ["orangemonth", "Orangemonth", 7, 5, "dry", "dry", "Heat builds in dry air.", "Cool, dry air after sunset."],
  ["yellowmonth", "Yellowmonth", 9, 6, "dry", "dry", "A searing day with dry air.", "Warmth lingers in the dry night air."],
  ["oldsecond", "Oldsecond", 8, 6, "showers", "damp", "Showers interrupt the scorching heat.", "The dark brings warm, damp air."],
  ["unity", "Unity", 7, 5, "storms", "humid", "Storms pass through the hot air.", "Cool air stays humid after dark."],
  ["violetmonth", "Violetmonth", 5, 4, "rain", "wet", "Steady rain falls in cool air.", "The night stays cold and wet."],
  ["snowbringer", "Snowbringer", 4, 3, "snow", "dry", "Snow falls through cold air.", "The air drops to freezing."],
  ["deadwinter", "Deadwinter", 3, 1, "snow", "dry", "Snow falls at freezing temperatures.", "Glacial cold takes hold overnight."],
].map(([id, name, dayTemp, nightTemp, dayMoisture, nightMoisture, dayText, nightText]) =>
  [id, { name, dayTemp, nightTemp, dayMoisture, nightMoisture, dayText, nightText }]));

export const DEFAULT_MONTH = "orangemonth";

function extreme(label, tag, temperatures, moisture, wind, day, night, detail, approach) {
  return { label, tag, temperatures, moisture, wind, day, night, detail, approach };
}

export const EXTREMES = {
  newfirst: extreme("Galestorm", "ice-crystals", -1, ["dry", "dry"], ["strong", "strong"],
    "Bitter gusts sweep airborne ice through severe cold.", "The cutting wind lasts through the dark.",
    "Ice grains tick against the lee side of the wagons.", "The horizon pales as the wind strengthens sharply."),
  lastmonth: extreme("Thaw and mud", "thaw-refreeze", [4, 3], ["wet", "wet"], ["light", "light"],
    "A brief thaw softens exposed ground.", "Water starts to freeze on exposed surfaces after dark.",
    "Meltwater threads between patches of old ice.", "Ice drips and sheltered ground begins to soften."),
  firstmonth: extreme("Heavy rain", "heavy-rain", [5, 4], ["rain", "rain"], ["moderate", "moderate"],
    "Heavy rain falls steadily onto the wet ground.", "Cold rain and sleet pass in spells overnight.",
    "Water runs in dark threads down the canvas.", "Low clouds thicken as the air turns milder and wetter."),
  greenmonth: extreme("Heat wave", "heat-wave", 2, ["dry", "dry"], ["light", "light"],
    "The clouds break into an unusually warm, dry day.", "The night offers little relief from the warmth.",
    "Warm air collects behind the windbreak.", "Clearings open in the clouds and the wind turns warmer."),
  redmonth: extreme("Heat wave", "heat-wave", 2, ["dry", "dry"], ["light", "light"],
    "The air grows oppressively hot as the sky clears.", "The camp stays unusually warm and dry after dark.",
    "Stones exposed to the sun hold their warmth into dusk.", "The usual dampness lifts as the air grows hotter."),
  orangemonth: extreme("Hot, drying spell", "heat-wave", 2, ["dry", "dry"], ["moderate", "light"],
    "Dry wind stirs the grass under intense heat.", "Unusual warmth persists in the dry night air.",
    "Heat makes the far horizon shimmer.", "The wind eases and a shimmer spreads along the horizon."),
  yellowmonth: extreme("Hot, drying spell", "heat-wave", 2, ["dry", "dry"], ["strong", "moderate"],
    "A parching wind sweeps across the grasslands in relentless heat.", "Heat lingers well after sunset.",
    "Grass rattles in the hot gusts.", "Fine dust lifts in the strengthening hot wind."),
  oldsecond: extreme("Lightning storms", "lightning", 0, ["storms", "storms"], ["strong", "moderate"],
    "Repeated thunderstorms bring bursts of heavy rain.", "Lightning and scattered thunder linger under broken clouds.",
    "Successive thunderclaps come from different quarters.", "Clouds tower as distant thunder draws closer."),
  unity: extreme("Heavy rain", "heavy-rain", -1, ["rain", "rain"], ["moderate", "moderate"],
    "Steady heavy rain hides distant landmarks.", "Long spells of rain continue through the night.",
    "Close silhouettes stay sharp while the distance blurs.", "Banks of low cloud merge into a continuous dark cover."),
  violetmonth: extreme("Snowstorm", "snowstorm", [3, 2], ["snow", "snow"], ["strong", "strong"],
    "A sudden snowstorm and gusting wind cut visibility.", "Snow and freezing gusts keep coming after dark.",
    "The nearest grass tips disappear under the snow.", "Clouds thicken and the wind turns sharply colder."),
  snowbringer: extreme("Ice storm", "freezing-rain", [3, 3], ["rain", "wet"], ["moderate", "light"],
    "Freezing rain glazes exposed surfaces.", "Freezing drizzle leaves a sheen on ropes and branches.",
    "The ice catches the light along the wagon rails.", "Fine cold rain starts to cling to exposed objects."),
  deadwinter: extreme("Whiteout", "whiteout", -1, ["snow", "snow"], ["strong", "strong"],
    "Dense blowing snow erases the horizon.", "Snow driven by the wind obscures even nearby camp lights.",
    "The next wagon appears and disappears in the snow.", "Gusts lift loose snow and the horizon begins to fade."),
};

export const WIND = ["light", "moderate", "strong"];
export const MOISTURE = ["dry", "humid", "damp", "wet", "showers", "rain", "storms", "snow", "intermittent-snow"];

export const DAYS_PER_MONTH = 30;
const monthOrder = Object.keys(MONTHS);

export function nextMonth(month) {
  return monthOrder[(monthOrder.indexOf(month) + 1) % monthOrder.length];
}

// Original field observations inspired by the environmental and strange events
// on UVG 2E p. 224. A prompt can depend on terrain the GM has established.
export const FIELD_OBSERVATIONS = {
  newfirst: {
    hazard: "In shaded hollows, an almost invisible film of ice shines through the rime.",
    weird: "If there's a glacier in sight, its edge advances in a single lurch and goes still.",
  },
  lastmonth: {
    hazard: "On exposed ground, a burst of wind could turn the falling snow into a brief blizzard.",
    weird: "A point of starlight slips out of the sky and comes to rest beyond the horizon.",
  },
  firstmonth: {
    hazard: "If the route passes a steep bank, look for fresh streaks where saturated earth has begun to slip.",
    weird: "A crack widens across the ground. From one side, it appears deeper than the hill is tall.",
  },
  greenmonth: {
    hazard: "At a river crossing, look for water creeping into the grass beyond its usual banks.",
    weird: "A column of warm vapor rises straight up from a patch of ground, then cuts off.",
  },
  redmonth: {
    hazard: "In dry gullies, listen for a sudden rush of runoff from storms farther up the watershed.",
    weird: "A bare stretch of ground vanishes beneath a new layer of flowers before the wagons pass.",
  },
  orangemonth: {
    hazard: "A moving wall of dust may hide landmarks in the direction of the strongest gusts.",
    weird: "Water seeps out of a fresh crack and begins running uphill.",
  },
  yellowmonth: {
    hazard: "In dry grass country, scan the horizon for a low streak of smoke.",
    weird: "A long shadow crosses the plain. A moment later, a new cliff stands where the shadow fell.",
  },
  oldsecond: {
    hazard: "Beneath storm clouds, watch for a narrow column of dust turning in place.",
    weird: "If the route passes a lake, its shoreline draws inward, leaving wet rings on the stones.",
  },
  unity: {
    hazard: "Near streams, watch for floating grass or branches spilling into low ground.",
    weird: "A boulder sheds thin curls like bark, revealing fresh layers that crumble in the air.",
  },
  violetmonth: {
    hazard: "In hollows, fog may linger after the rain has passed and hide the ground ahead.",
    weird: "A ribbon of pale dust spreads just above the ground. The damp air leaves it untouched.",
  },
  snowbringer: {
    hazard: "At exposed ridges and gaps, passing gusts may be much stronger than the wind on the flats.",
    weird: "If mountains are in sight, the outline of a peak sinks into a shelf of silent cloud.",
  },
  deadwinter: {
    hazard: "On steep, loaded slopes, look for fresh cracks and loose snow collecting below the ridgeline.",
    weird: "A distant flash makes drifting snow hang motionless. A dull crack follows as the flakes drop together.",
  },
};
