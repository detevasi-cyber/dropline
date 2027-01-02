// Names that stand on real bikes besides those the workshop sells: makers with their models, so that the reader (js/read.js) knows a word when it sees half of it. After each model its kind and rear travel in mm, 0 for a hardtail. In the app edition this list is empty: there it only says what it can spell out.
const L = `Yeti:SB165 fr 165,SB160 en 160,SB140 tr 140,SB135 tr 135,SB130 tr 130,SB150 en 150,SB120 tr 120,SB115 xc 115,SB100 xc 100,ASR xc 115,ARC xc 0
Norco:Aurum dh 200,Range en 170,Sight en 150,Optic tr 125,Fluid tr 130,Shore fr 180,Torrent en 0,Storm xc 0
Kona:Process en 153,Process X en 161,Operator dh 200,Hei Hei tr 120,Honzo tr 0
Pivot:Phoenix dh 200,Firebird en 165,Switchblade tr 142,Trail 429 tr 120,Mach 6 en 158,Mach 4 xc 100,Shuttle en 160
Ibis:HD6 en 165,Ripmo en 147,Ripley tr 130,Mojo tr 140,Exie xc 100,DV9 xc 0
Transition:TR11 dh 200,Spire en 170,Sentinel en 150,Patrol en 160,Smuggler tr 130,Spur xc 120,Scout tr 140,TransAM tr 0
Evil:Wreckoning en 166,Insurgent en 168,Offering tr 141,Following tr 120,Faction dj 0
Rocky Mountain:Maiden dh 200,Slayer fr 180,Altitude en 160,Instinct tr 140,Element tr 120,Growler tr 0
Devinci:Wilson dh 200,Chainsaw en 170,Spartan en 160,Troy tr 150,Django tr 120
Intense:M1 dh 200,M279 dh 200,Tracer en 170,Primer tr 140,Sniper xc 120,951 en 170
GT:Fury dh 200,Force en 150,Sensor tr 140,Zaskar tr 0,Avalanche xc 0,Aggressor xc 0
Cannondale:Jekyll en 165,Habit tr 130,Trigger tr 145,Moterra en 150,Scalpel xc 120,Trail xc 0
Nukeproof:Dissent dh 200,Giga en 170,Mega en 165,Reactor tr 130,Scout tr 0,Pulse dh 200
Vitus:Sommet en 162,Escarpe tr 140,Mythique tr 130,Rapide xc 100,Sentier tr 0,Nucleus xc 0
Whyte:Elyte en 170,S-150 tr 150,T-160 en 160,T-140 tr 140,905 tr 0
Orange:Stage 6 en 150,Switch 6 en 160,Five tr 140,Alpine en 160,Crush tr 0
Cube:Two15 dh 200,Stereo ONE77 en 170,Stereo ONE55 tr 150,Stereo en 150,AMS tr 120,Reaction xc 0,Analog xc 0,Attention xc 0,Aim xc 0,Flying Circus dj 0
Merida:One-Sixty en 171,One-Forty tr 143,Ninety-Six xc 120,Big Trail tr 0,Big Nine xc 0
Ghost:Riot en 160,SLAMR tr 130,Lector xc 0,Kato xc 0
Propain:Rage dh 215,Spindrift fr 180,Tyee en 160,Hugene tr 140,Ekano en 165,Trickshot dj 0
Radon:Swoop en 170,Jab en 160,Slide Trail tr 150,Skeen tr 120,Jealous xc 0,Cragger tr 0
Rose:Root Miller en 150,Ground Control tr 130,Pikes Peak en 160,Bonero tr 0
Focus:Sam en 170,Jam tr 150,Thron tr 130,Raven xc 0
Lapierre:Spicy en 170,Zesty tr 145,XR xc 110,Edge xc 0
BMC:Speedfox tr 130,Fourstroke xc 100,Twostroke xc 0
KTM:Prowler en 160,Scarp xc 120,Ultra xc 0,Chicago xc 0
Polygon:Collosus en 170,Siskiu tr 140,Xtrada xc 0,Mt Bromo en 162
Marin:Quake dh 200,Alpine Trail en 160,Rift Zone tr 125,Hawk Hill tr 120,San Quentin tr 0,Bobcat xc 0,El Roy tr 0
Rossignol:Heretic en 160,All Track tr 0
Raaw:Madonna en 160,Jibb tr 135,Yalla dh 200
Nicolai:Saturn en 160,Nucleon en 175,Argon tr 0
Last:Tarvo en 160,Glen en 145,Asco en 160
Liteville:301 en 160,303 tr 0
Alutech:Fanes en 170,Sennes dh 200,Teibun tr 130
Forbidden:Supernought dh 200,Dreadnought en 154,Druid tr 130
We Are One:Arrival en 152
Antidote:Darkmatter dh 203,Carbonjack en 170,Woodsprite tr 130
Deviate:Claymore en 165,Highlander en 145
Zerode:G2 dh 200,Katipo en 160,Taniwha en 160
Unno:Ever dh 200,Burn en 160,Dash tr 130,Mith en 160
Pole:Voima en 190,Vikkela en 180,Evolink en 150
Privateer:161 en 161,141 tr 141
Bird:Aeris en 160,Aether tr 130,Zero tr 0
Cotic:Rocket en 160,FlareMAX tr 125,Jeht tr 140,Soul tr 0,BFe tr 0
Starling:Murmur tr 140,Swoop en 160,Twist en 160
Banshee:Legend dh 200,Titan en 155,Rune en 160,Prime tr 135,Phantom tr 115,Paradox tr 0
Knolly:Chilcotin en 170,Warden en 168,Fugitive tr 138,Delirium fr 170
Revel:Rail en 165,Rascal tr 130,Ranger xc 115
Niner:RIP 9 tr 140,WFO 9 en 170,JET 9 xc 120,Air 9 xc 0
Saracen:Myst dh 200,Ariel en 165,Kili tr 130,Mantra tr 0
Dartmoor:Blackbird en 160,Bluebird tr 130,Primal tr 0,Hornet tr 0,Two6Player dj 0
NS Bikes:Fuzz dh 200,Define en 170,Snabb en 160,Eccentric tr 0,Movement dj 0,Zircus dj 0
Octane One:Prone en 160,Zircus dj 0,Void dj 0
DMR:Sled en 160,Trailstar tr 0,Sect dj 0,Rhythm dj 0
Ragley:Marley tr 0,Blue Pig tr 0,mmmBop tr 0,Big Wig tr 0
Calibre:Bossnut tr 130,Sentry en 150,Triple B tr 130
Salsa:Blackthorn tr 140,Horsethief tr 120,Spearfish xc 100,Timberjack tr 0
Haibike:Hardnine xc 0,AllMtn en 160
Bergamont:Encore en 160,Trailster tr 140,Contrail tr 120,Revox xc 0
Mongoose:Tyax xc 0,Salvo tr 120
Diamondback:Release tr 130,Mission en 160,Catch tr 130
Rockrider:Feel tr 130,XC 900 xc 120,ST 540 xc 0,AM 100 en 150
Drag:Shift tr 0,Trigger xc 0,Hardy xc 0,ZX xc 0,Grand Canyon xc 0
Cross:GRX xc 0,Fusion xc 0,Xtreme xc 0,Euphoria xc 0
Ram:HT xc 0,XC xc 0
Sprint:Apolon xc 0,Primus xc 0,Hunter xc 0
Bianchi:Methanol xc 0
Wilier:Urta xc 100
KROSS:Moon en 160,Soil tr 130,Earth xc 100,Level xc 0
Kellys:Theos en 150,Swag en 160,Slage tr 130,Gate xc 0
Rock Machine:Blizzard tr 140,Thunder xc 0
Superior:Team xc 0
Author:Instinct xc 0
Bulls:Wild tr 150,Copperhead xc 0
Stevens:Whaka tr 140,Colorado xc 0
Conway:WME en 160,RLC xc 0
Corratec:Revolution xc 0
Centurion:Numinis xc 120,No Pogo tr 150,Backfire xc 0
Head:X-Rubi xc 0
Husqvarna:Mountain Cross tr 150
GasGas:ECC en 170
Moustache:Samedi en 150,Game en 160
Thok:TK01 en 170,MIG tr 140
Fantic:XEF en 170
Trinx:Majestic xc 0
Twitter:Leopard xc 0`;
export const MAKERS = L.split('\n').map(l => { const [name, m] = l.split(':'); return { name, models: m.split(',').map(s => { const [, name, kind, mm] = /^(.*) (\w\w) (\d+)$/.exec(s); return { name, kind, mm: +mm }; }) }; });
export const RUBBER = { Maxxis: 'Assegai|Minion DHF|Minion DHR II|Dissector|Aggressor|High Roller II|High Roller|Shorty|Forekaster|Rekon|Ikon|Ardent|Aspen|Tomahawk|Crossmark', Schwalbe: 'Magic Mary|Hans Dampf|Nobby Nic|Big Betty|Tacky Chan|Albert|Shredda|Eddy Current|Rock Razor|Wicked Will|Racing Ralph|Racing Ray', Continental: 'Kryptotal|Argotal|Xynotal|Hydrotal|Der Kaiser|Der Baron|Trail King|Mountain King|Cross King|Race King', Michelin: 'Wild Enduro|Wild AM|Force AM|DH22|DH34|DH16|Jet XC', Specialized: 'Butcher|Eliminator|Hillbilly|Cannibal|Purgatory|Ground Control|Fast Trak', Vittoria: 'Mazza|Martello|Barzo|Mezcal|Agarro|Syerra|Mota', Kenda: 'Hellkat|Pinner|Nevegal|Regolith|Booster', Bontrager: 'SE5|SE6|SE4|XR5|XR4|XR3|G5|Brevard|Vallnord', Pirelli: 'Scorpion', Hutchinson: 'Griffus|Toro|Wyrm', Onza: 'Ibex|Porcupine|Aquila', Goodyear: 'Newton|Escape', WTB: 'Vigilante|Trail Boss|Verdict|Judge', Vee: 'Snap|Flow' };
export const HOUSE = { SPECIALIZED: 'Specialized', BONTRAGER: 'Trek' }; // makers who sell tyres put them on their own bikes
export const FORKS = 'Öhlins RXF|Öhlins DH38|Marzocchi Bomber Z1|Marzocchi Bomber 58|Marzocchi Bomber Z2|Marzocchi|Manitou Mezzer|Manitou Mattoc|Manitou Dorado|Manitou Markhor|Manitou|SR Suntour Durolux|SR Suntour Auron|SR Suntour Rux|SR Suntour XCM|SR Suntour XCR|SR Suntour|DVO Onyx|DVO Diamond|DVO|X-Fusion|Formula Selva|Formula Nero|Formula|Cane Creek Helm|EXT Era|Intend|BOS|Rock Shox'.split('|');
export const WORDS = { foxFork: ['Fox', 'Float', 'Factory', 'Performance', 'Rhythm'], rock: ['RockShox', 'Rock Shox'], coil: ['Coil', 'DHX', 'Van', 'Kage'], foxShock: ['Fox', 'Float', 'Factory', 'DHX', 'X2'], rockShock: ['RockShox', 'Super Deluxe', 'Deluxe', 'Vivid', 'SIDLuxe', 'Monarch'] }; // on forks and shocks
export const MORE = [{ brand: 'Commencal', name: 'Meta TR', text: 'Meta TR', shape: 'metatr', kind: 'tr', mm: 140 }, { brand: 'Yeti', name: 'SB5+', text: 'Yeti', shape: 'toms', kind: 'tr', mm: 127 }]; // sculpted, but not for sale in the workshop
export const ALSO = { Specialized: ['S-WORKS'] }; // what else stands on the bikes of a maker instead of its name
