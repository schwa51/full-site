import { VOYAGERS } from "./uvg-setting-voyagers.js";

// Original entries for the table types on UVG 2E, printed pp. 220–227.
function table(id, title, sides, columns, content, { groups = [columns.map((_, index) => index)], ranges } = {}) {
  const entries = typeof content === "string" ? content.split("\n").map((line) => line.split("|")) : content;
  const rows = entries.map((values, index) => {
    const [first, last] = ranges?.[index] ?? [index + 1, index + 1];
    return { first, last, roll: first === last ? String(first) : `${first}–${last}`, values };
  });
  return { id, title, sides, columns, groups, rows };
}

const voyagers = table("voyagers", "Other Voyagers", 100, ["Role", "Given name", "Byname", "Story hook", "Tone"], VOYAGERS);

const gateNames = table("gate-names", "Gate Names", 10, ["Name"], `The Seventh Threshold
The Far-Side Turnstile
The Rainward Door
The Lantern Seam
The Orchard Lock
The Oblique Arch
The Salt Embassy
The Narrow Afternoon
The Double Landing
The Hollow Clock`);

const gateRumors = table("gate-rumors", "Gate Rumors", 6,
  ["Location", "Construction", "Builder", "What happened", "Destination"], `Beneath a derelict toll station|Rings of fired white clay joined with copper staples|A league of river surveyors|High water buried the stair|An old canal depot
In a field of standing reeds|A frame stretched with lacquered canvas|A guild of traveling stagehands|A troupe missed its final departure|An empty theater
Inside a windbreak on the ridge|Bolted plates of green glass|A family of hill engineers|A lightning strike changed its alignment|A weather station above the clouds
Under a lattice of orchard branches|Paired trunks joined by a hinge of dark wood|An itinerant grafting school|The orchard's keeper vanished after pruning|A seed vault
At the center of a dry wash|A polished slab hung in a bronze harness|A colony of salt workers|The springs shifted several miles east|A high reservoir
Beyond a line of abandoned cargo sleds|A door made from stacked freight labels|The members of a dissolved postal cooperative|A courier stamped the wrong address|A sorting room crowded with undelivered parcels`);

const gateCondition = table("gate-condition", "Gate Condition", 6, ["Condition"], `The housing has sagged. The opening may work if the marks on its frame line up again.
The mechanism turns freely until it touches daylight.
A missing piece has been replaced with something that fits only halfway.
The gate runs when the wind stops, then closes at the first gust.
The moving parts look newly serviced. The access stair has collapsed.
The gate is stable, but has been left facing the wrong approach.`);

const gateFunction = table("gate-function", "Gate Function", 10, ["Actual function"], `A freight bypass. An object set on its sill is delivered to a pad marked with its weight.
A rehearsal chamber. Each opening stages an old inspection of the building.
A local switchback. The gate rejoins the same road above or below the approach.
A climate lock. The space beyond can hold one day's weather while the exterior changes.
An echo exchange. Two rooms trade their audible sounds for the duration of a conversation.
A night crossing. The passage opens to the far bank only when the river is in shadow.
A quarantine porch. An inner door keeps returning cargo until someone reads its tag aloud.
A shared storeroom. Multiple gates open to the same shelves at different hours.
A survey instrument. The window shows a different sightline as each panel turns.
A retired emergency exit. The frame can open onto the nearest safe landing it remembers.`);

const gateSickness = table("gate-sickness", "Gate Sickness", 20, ["Traveler response"], `The traveler hears an echo of their next sentence and struggles to speak over it.
The traveler loses their sense of near and far. An escort or a quiet rest may help.
Smells take the place of colors for a while. Bright fabrics are overwhelming.
The traveler feels as if the floor tilts on each step. It eases after sitting still.
A brief chill passes through the hands.
The crossing leaves the traveler clear-headed and unusually alert.`, {
  ranges: [[1, 2], [3, 5], [6, 9], [10, 14], [15, 19], [20, 20]],
});

const scenery = table("scenery", "Geography & Scenery", 12,
  ["Hills", "Plains", "Valleys", "Water", "Ground", "Air", "Flora", "Fauna"], `Twin ridges with a saddle|A tiled expanse of dry clay|A wide basin with a narrow entrance|A shallow pool with a silver rim|Packed ash|Cold and faintly metallic|Creeping silver leaves|Small mammals that share one burrow
Evenly spaced low domes|A plain pitted with shallow bowls|A low trench ending abruptly|A spring that ventures only a few paces|Loose slate chips|Dry gusts close to the ground|Reeds with copper-colored tips|Burrowing crabs in the grass
A staircase of exposed shelves|A field of upright black stones|A steep-sided cleft full of scree|A seep beneath a stone shelf|Pale grit fine as flour|Warm below knee height|Seed heads that rattle in pairs|Patient birds on widely spaced stones
An isolated rise with a hollow top|A rolling plain with parallel furrows|A winding valley with blind bends|Stagnant pools in old wheel ruts|Spongy grey moss|Still and heavy with leaf scent|Stunted trees with striped bark|No animals visible, fresh prints everywhere
Several sharp peaks in a line|A slight slope toward the horizon|A hanging valley above a dry fall|A stream hidden under grass tussocks|Layered bands of orange sand|Cooling air descending in pulses|A wall of thorn vines|Grazers with unusually long necks
Rubble terraces around a bluff|A shallow bowl of sun-bleached grass|A short valley opening onto a marsh|A cloudy pool the color of brick|Black mud beneath a thin crust|Humid and close|Blue fronds floating on the water|Winged insects that fly in tight rings
Rounded hills divided by gullies|An open plain striped by old floods|A deep cleft widening into woodland|Water dripping through a seam of rock|Rounded white gravel|Clear, with a smell of wet stone|Low clumps of pale ferns|Small deer stopping in identical poses
Capped hills worn narrow at the base|A broad salt flat with raised edges|A valley whose floor is all dunes|A line of little pools divided by sand|Salt flakes crackling underfoot|Hot updrafts in short bursts|Finger-length succulent shoots|Lizards that shelter in cast-off shells
A serrated spine of dark rock|A bare flat crossed by low earthen banks|A valley crowded with toppled pillars|A narrow stream with a wide silt bed|Crusted red dust|A resin smell on every gust|Tall stalks with amber sap|Spotted insects pulsing across the ground
A flat-topped rise with one steep face|A wide stretch of chest-high yellow grass|A gently sloping valley cut by side gullies|Runoff glinting in long shallow furrows|Tight wiry turf|Dry air that smells of cut hay|White puffballs under the grass|A flock that keeps pace from a distance
Soft hills crowded around a hollow|A plain of low mounds with sheltered hollows|A narrow ravine with an open floor|Sluggish water under a skin of algae|Slick clay and exposed roots|Cool in pockets, warm elsewhere|Flat lilies in separate clusters|Pale fish visible only at the surface
Wind-cut bluffs above scattered boulders|A patchwork of sparse scrub and exposed rock|A broad valley crossed by a shelf of stone|A ribbon of water disappearing into a fissure|Hard rust-colored pebbles|A light haze hugging the ground|Dusty bushes with waxy leaves|An empty nest lined with glass threads`, {
  groups: Array.from({ length: 8 }, (_, index) => [index]),
});

const discoveries = table("discoveries", "New Discoveries", 20,
  ["Distance", "Reward guidance", "Shape", "Appearance", "Original function", "Creator", "Discoverer", "Current use"], `Across an unstable passage|A major lead with a cost to investigate|Lopsided ring|The surface looks freshly polished|Splitting freight by destination|An isolated freight guild|A driver who took the wrong exit|A sheltered encampment
Three days beyond the last well|A salvage opportunity|A rambling block|Cornerstones shimmer at dusk|Storing uncut glass|A generation of glass traders|A honey seller|A place to dry herbs
Two days over rough ground|A new route worth mapping|Hollow prism|Reeds grow through seamless stone|Sorting runoff|A river cooperative|A flood inspector|A communal water source
One long day's walk|A reusable advantage for future travel|A low stepped dais|Warm in the shade|Recording caravans by their weight|A road authority|A farmer's apprentice|A rest stop
Half a day across the grass|A modest payment from a nearby village|A buried spiral|Its joints catch blue light|Monitoring erosion|A coalition of cliff towns|A grass cutter|A nesting colony
Three hours up the ridge|A new contact or favor|Four tall needles|The tips slowly turn|Relaying messages to valley camps|A retired signal corps|A kite flyer|A storm lookout
Two hours along a disused route|A clue to a larger find|A shallow dome|The inside appears larger at sunset|Preserving passage maps|A league of road surveyors|A traveling bookbinder|An unofficial waystation
An hour past a visible landmark|A small piece of tradeable salvage|A compact maze|Panels rattle at different pitches|Hiding livestock from migratory swarms|A herding community|A crook carver|A store for old harness
Under the current campsite|A useful fact about this stretch of road|A flat octagon|The surface repeats nearby footfalls|Tuning a field of buried bells|A festival committee|A caravan cook|A quiet place for private meetings
A day's walk by the dry wash|A bargain with someone who wants access|A split tower|Vegetation mirrors its symmetry|Keeping rival storehouses in balance|Two feuding warehouse owners|A debt collector|A boundary marker
Two days by a difficult crossing|A valuable find with divided claims|A crater with a raised floor|Dust floats just above the ground|Separating heavy ores|An itinerant foundry|A rope maker|A source of unusual clay
At the bottom of the nearest basin|A local reputation boost|A line of low arches|Ribbons of shadow pass underneath|Training couriers in low light|A postal cooperative|A parcel runner|A shortcut for night travel
A half-day by a cold stream|Supplies or a favor from a work crew|A row of nested cylinders|Faint steam rises on contact|Holding tools at a steady temperature|A traveling repair shop|A bridge inspector|A bathhouse
Within sight of the evening camp|A small reward and a new rumor|A sphere balanced on a plinth|Its outline buckles from one side|Setting an agreed market time|A confederation of market towns|A cloth measurer|A place for impromptu auctions
Five hours across uneven salt|A significant cartographer's fee|A sunken triangle|A thin crust grows back when disturbed|Catching airborne grit before harvest|A dust-farming syndicate|A salt broker|A meeting place during high winds
One day by a known landmark|An unusual trade good|Three aligned terraces|Stripes move along the face at noon|Drying painted freight covers|A school of canopy workers|A dyer|A source of pigment
Beyond a gate that opens intermittently|A dedicated expedition and a major find|Offset galleries|Only indirect light reaches the interior|Comparing seasons at different elevations|A council of weather observers|A rain collector|Storage for seed stock
A short climb off the main route|A reward tied to another party's claim|A broad skewed pyramid|Small changes in direction make it look transparent|Test fitting enormous roof panels|A defunct builders' lodge|A roof tiler|A refuge for pilgrims
At the far edge of a reed bed|An unusual source of information|A ladder of floating discs|Each disc casts a different shadow|Staging the yearly river survey|A family of ferry pilots|A reed harvester|A venue for crossing contracts
Directly beneath a crowded market|A major civic discovery with competing interests|Two interlocked basins|Fresh tool marks appear after rain|Measuring the city's lost water supply|A merger of neighborhood works|A water accountant|A covert exchange of salvage`, {
  groups: [[0, 1], [2], [3], [4], [5], [6], [7]],
});

const styles = table("styles", "Historic Periods & Styles", 20,
  ["Material", "Detail", "Adjective", "Style", "Culture", "Period"], `Chalk limestone|Joint marks in green slip|Understated|Sunbeam Lattice|The Basin Accountants|The Dry Census
Black-fired brick|Rounded yellow corners|Practical|Terrace Modern|The Flood Wardens|The Years of the Low River
Painted canvas|Beads in the seams|Processional|Suspended Stripes|The Walking Markets|The First Great Detour
Inlaid tin|Bright edges around panels|Ceremonial|Compass Panels|The Long Mile Council|The Surveying Century
Copper wire|Tiny glass clips|Luminous|Deferred Reflections|The Window Menders|The Closing of the City Gates
Layered slate|Numbers cut into hidden faces|Reserved|Inward Masonry|The House of Levels|The Measured Interval
Braided rushes|Bands of polished shell|Domestic|Linked Porches|The Shallowwater Households|The Years of the Reed Banks
Weathered larch|Pegs blackened by smoke|Public|Raised Rafters|The Ridge Assemblies|The Thirteen Winters
Thin porcelain|Finger grooves on the underside|Intimate|Cup-and-Shadow|The Fireside Institutes|The Kitchen Republics
Unfired earth|Threads woven into each course|Experimental|Dry Course|The Settlement Tutors|The Short Foundation
Layered copper|Junctions left unpolished|Deliberate|Open Sockets|The Linewrights of the Plain|The Age of Borrowed Tools
Milky glass|Alternating hard and soft edges|Formal|Many Sightlines|The High Perch Syndicate|The Era of the Filled Reservoirs
Carved bone|Repeated mark of a wedge|Memorial|Close Inlay|The Keepers of Camps|The Years Before the Road Lamps
Hardened cloth|Wrinkles captured in resin|Fanciful|Fixed Folds|The Canopy Schools|The Long Festival
Blotched plaster|Unpainted marks for vanished doors|Provisional|Lost Apertures|The Quarter Architects|The Hundred Revisions
Tarnished bronze|Polished rings around empty slots|Commemorative|Rings in Relief|The Turnstile Committees|The Opening Season
Dark gritstone|Water channels hidden at the joints|Restrained|Blind Flow|The Uphill Canal Trust|The Disputed Survey
White resin|Sharp shifts in thickness|Ornate|Split Horizons|The Makers of the Twin Courts|The Summer of Two Capitals
Glazed clay|Footprints pressed into the glaze|Playful|Walking Inscription|The Pilgrim Potters|The Open Borders
Smoky quartz|Grooves filled with paper|Severe|Inscribed Planes|The Glass Boundary League|The Last Common Measure`);

const forgotten = table("forgotten-times", "Forgotten Times", 12, ["Account"], `The first roads were lines scratched into fresh clay. Early settlements formed where the marks crossed.
The moon once spent each winter beneath a mountain, where its light thawed an underground river.
Builders made a small sun to ripen the harvest. When the work was done, nobody could bear to put it out.
The oldest language had verbs for stationary things. Mountains stopped changing when those verbs disappeared.
Every inhabited hill once stood on wheels. The deepest ruts now carry whole rivers.
No two places shared a season until a migrating herd pulled summer behind it.
A network of wells took spoken messages before people learned to write.
The first cities could fold into their own shadows. A few are said to close at noon even now.
There was a time when one person could see the whole horizon without turning. The first towers were made to recover this sight.
The original plains were tended by patient machines. People moved in only after somebody taught the machines to take leave.
The stars were once visible from deep underground. The thing blocking the view is said to be slowly wearing away.
Night was a communal resource, delivered from one district to the next. The old delivery stations are still too dark.`);

const strife = table("remembered-strife", "Dimly Remembered Strife", 12, ["Account"], `One account blames a succession dispute. The four heirs laid claim to four different versions of the same capital.
Two allies argued over who owned an unfinished road. Their descendants fought every time the work resumed.
The supposed battle was a long retreat from a migrating cliff line. Its survivors later gave the cliffs the names of generals.
Neither army struck first. A relay station changed a truce into an order to advance.
The fighting started when communities inherited incompatible measures of distance. Each side thought the other had crossed the border.
Some witnesses insist the war was a series of public games. What counted as winning was quietly rewritten afterward.
The great cities sat out the fighting. It was the freight associations that raised armies and closed the passes.
A group of engineers refused to drain a reservoir. Every later faction claimed that the decision had saved them.
The decisive general was a committee of road clerks. They ended the war by mailing every regiment home.
Each side stopped fighting when it learned that its declared enemy had been gone for several winters.
The accounts describe rival flags. An old catalog identifies them as uniforms for night and day crews.
The fighting happened in scattered camps, one brief clash at a time. A later poet made those clashes into a single battle.`);

const fabled = table("fabled-stories", "Fabled Stories", 12, ["Account"], `A cart driver guided an empty royal wagon back from a lost city. The court pretended the monarch had returned in it.
An innkeeper becomes a saint after teaching guests how to sleep safely in buildings that turn around at night.
A street sweeper marries into a dynasty after sweeping the rightful heir out of a crack in a courtyard.
The ruler of a drought-struck city buys a day of rain. The seller comes back years later to collect a day of sunshine.
A dynasty of bell makers loses its throne when the smallest bell rolls out of the court and rings by itself.
A guild owns every bridge in the basin until a child teaches travelers to follow the shadows across.
A retired pilgrim draws a map of every place their rivals have overlooked. Rival pilgrims spend the rest of the age adding roads.
Two rival artists are commissioned to make a monument from the same stone. The approach determines which of them the monument honors.
A wandering cook ends a famine by opening a kitchen in a ruined counting house. The doors still recognize hungry visitors.
A king commands every traveler to carry a royal message. Generations later the roads are crowded with letters too old to deliver.
A shoemaker finds matching footprints on opposite sides of a closed gate and follows them home.
A city refuses to make statues of its heroes. Instead it keeps their empty chairs on view in the station.`);

const revolution = table("oral-histories", "Oral Histories of the Revolution", 12, ["Account"], `The food market reopened because stallholders decided to accept last year's bad notes at face value.
A clearance crew removed a set of locked meeting doors. Anyone could attend after that, and arguments carried into the street.
Transport cooperatives kept the towns connected while patrols argued over who controlled the roads.
The old assembly fell when it tried to ban the songs used to keep time on factory shifts.
Envoys tell of a peace conference that succeeded only after the delegates traded their assigned seats.
A public accounting dispute ended in a call to return every municipal well to the neighborhood that dug it.
The new districts borrowed colors from existing ferry routes so ordinary travelers could find their offices.
A night crew kept the lighthouses on while the city's leaders fought over whether to shut the coast.
Two regional parties claim to have opened the same grain store, and each can lead historians to the door.
Early meeting notes list chairs and ink alongside troop strengths. The winner was the first faction that could hold a quorum.
A promised settlement collapsed on the day the last hired guard received a refund.
Some elders date the change from the first public letter sent without a family seal.`);

export const SETTING_TOOLS = [
  { id: "voyagers", title: "Other Voyagers", pages: "pp. 220–221", intro: "Meet someone on the road.", rollLabel: "Roll voyager", tables: [voyagers] },
  { id: "gates", title: "Other Gates", pages: "pp. 222–223", intro: "Find a gate and learn what travelers say about it.", rollLabel: "Roll gate", tables: [gateNames, gateRumors, gateCondition, gateFunction, gateSickness] },
  { id: "scenery", title: "Geography & Scenery", pages: "p. 224", intro: "Describe the land around the caravan.", rollLabel: "Roll scene", tables: [scenery] },
  { id: "discoveries", title: "New Discoveries", pages: "p. 225", intro: "Give an unexpected find a past and a present use.", rollLabel: "Roll discovery", tables: [discoveries] },
  { id: "styles", title: "Historic Periods & Styles", pages: "p. 225", intro: "Place an artifact or ruin in the setting’s past.", rollLabel: "Roll style", tables: [styles] },
  { id: "histories", title: "Histories", pages: "pp. 226–227", intro: "Generate an account someone might tell about the past.", rollLabel: "Roll history", tables: [forgotten, strife, fabled, revolution] },
];

export function settingResult(table, face) {
  const row = table.rows.find(({ first, last }) => face >= first && face <= last);
  if (!row || !Number.isInteger(face)) throw new RangeError(`Roll an integer from 1 to ${table.sides}.`);
  return row.values;
}
