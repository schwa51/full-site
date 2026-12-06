export const TEMPERATURES = [
  "Arctic cold", "Glacial cold", "Bitterly cold", "Freezing", "Cold",
  "Cool", "Warm", "Hot", "Scorching", "Searing",
];

export const PATTERNS = {
  seasonal: "Seasonal weather",
  warmer_drier: "Warmer and drier",
  cooler_wetter: "Cooler and wetter",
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
