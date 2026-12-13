"""Source of knowledge/seeds.json. Edit here, then run: python3 scripts/seeds_src.py"""
import json, pathlib

S = []
def seed(id, cc, title, lat, lng, difficulty, tags, headline, notes, look=None):
    S.append(dict(id=id, country=cc, title=title, lat=lat, lng=lng, difficulty=difficulty, tags=tags,
                  headline=headline, notes=notes, **({"lookFor": look} if look else {})))

# ---- Car metas -------------------------------------------------------------------
seed("kg-issyk-kul", "KG", "Issyk-Kul south shore", 42.165, 77.62, 1, ["car-meta", "mountains", "cyrillic"],
     "Look down: the car with roof bars plus snowy peaks is Kyrgyzstan.",
     ["Kyrgyzstan was covered in late 2015 and the Google car's roof bars and left mirror are often in frame.",
      "Dry valleys under huge snowy ranges; Issyk-Kul lake fills the east.",
      "Plates have a red strip on the left (the only other place with this is Albania).",
      "Kyrgyz Cyrillic adds ң, ө and ү to Russian letters."],
     ["Roof bars at the bottom of the frame", "Red strip on plates", "ө / ү in signs"])
seed("gh-kumasi-road", "GH", "Accra–Kumasi road", 6.55, -0.77, 1, ["car-meta", "west-africa"],
     "Black tape on the roof rack, right-hand traffic and English signs: Ghana.",
     ["Gen 3 Ghana coverage shows roof bars with a piece of black tape.",
      "Ghana drives on the right and uses English, unlike its French-speaking neighbours.",
      "Taxis have yellow or orange fenders on a different-coloured body.",
      "Around Kumasi the land is green and hilly; near Accra it is drier."],
     ["Black tape on the rack", "Two-tone taxis", "Yellow commercial plates"])
seed("ke-naivasha", "KE", "Nairobi–Naivasha highway", -0.72, 36.43, 1, ["car-meta", "east-africa", "left-driving"],
     "Snorkel on the truck, left-hand traffic and yellow rear plates: Kenya.",
     ["Pre-2023 Kenyan coverage shows a snorkel at the front edge of the Google truck.",
      "Kenya drives on the left; Rwanda next door drives on the right.",
      "Rear plates are yellow, front plates white.",
      "Green Safaricom and M-Pesa signs are everywhere."],
     ["Snorkel", "Yellow rear plates", "Safaricom green"])
seed("ng-abuja", "NG", "Abuja outskirts", 9.03, 7.42, 1, ["car-meta", "west-africa"],
     "A police escort car follows the Google car: Nigeria.",
     ["Nigerian coverage often shows a police or escort vehicle following the car.",
      "Sectioned concrete poles look Brazilian, which can confuse you.",
      "Right-hand traffic and English signs."],
     ["Escort car behind", "Brazil-like poles"])
seed("tn-kairouan", "TN", "Central Tunisia", 35.68, 10.10, 2, ["car-meta", "north-africa"],
     "A follow car, black plates and French-style road furniture: Tunisia.",
     ["Tunisia's coverage has a follow car (Toyota around Tunis, a Mazda further south).",
      "Plates are black, sometimes with a red section.",
      "Long French-style outer road dashes and flimsy metal poles with a lat-pull-down top."],
     ["Follow car", "Black plates", "Olive groves"])
seed("mn-ulaanbaatar-steppe", "MN", "Steppe east of Ulaanbaatar", 47.86, 107.25, 1, ["car-meta", "steppe"],
     "Open steppe with no fences and white gers: Mongolia.",
     ["Mongolia's steppe is treeless and unfenced for huge distances.",
      "White felt gers with fenced yards sit near towns.",
      "Several cars covered it: colourful side mirrors, roof bags or a snorkel.",
      "Mongolian Cyrillic uses ө and ү often."],
     ["Gers", "Unfenced steppe", "ө in text"])
seed("rs-cacak", "RS", "Čačak, Serbia", 43.89, 20.35, 2, ["car-meta", "balkans", "cyrillic"],
     "No antenna on the Gen 3 car and flat guardrails: Serbia.",
     ["Serbia's Gen 3 car almost never has an antenna; North Macedonia's never does either.",
      "Serbian guardrails are flat (B-type); North Macedonian ones are rounded.",
      "Serbian Cyrillic uses ђ, ћ, џ, љ, њ.",
      "Čačak is the only big Serbian city covered in autumn."],
     ["Missing antenna", "Flat guardrails", "Offset bollard reflector"])
seed("mk-veles", "MK", "Veles, North Macedonia", 41.72, 21.78, 2, ["car-meta", "balkans", "cyrillic"],
     "No antenna, rounded guardrails and Macedonian Cyrillic: North Macedonia.",
     ["Gen 3 car without antenna, like Serbia.",
      "Guardrails are rounded W-beams (Serbia: flat).",
      "Macedonian Cyrillic has ѓ, ќ, ѕ, ј and signs carry a Latin transliteration.",
      "Sign backs are often black."],
     ["Rounded guardrails", "ќ / ѓ letters"])
seed("al-vlore", "AL", "Vlorë coast road", 40.45, 19.49, 2, ["car-meta", "balkans"],
     "Tears in the sky and Albanian ë: Albania.",
     ["About half of Albanian Gen 3 images have 'sky rifts', stitching tears in the sky (shared with Montenegro).",
      "Albanian uses ë and ç constantly; 'Rruga' means street.",
      "Italian-style black-tipped bollards, flat roofs with water tanks and concrete bunkers."],
     ["Sky rift", "ë in text", "Bunkers"])
seed("ua-kyiv-region", "UA", "Kyiv region", 50.40, 30.30, 2, ["car-meta", "cyrillic"],
     "Red Google car and Ukrainian і/ї: Ukraine.",
     ["The Ukrainian Gen 3 car is red and often visible.",
      "Ukrainian letters і, ї, є and ґ never appear in Russian.",
      "Wide flat fields and rough roads."],
     ["Red car", "ї / є"])

# ---- Europe ---------------------------------------------------------------------
seed("dk-jutland", "DK", "Central Jutland", 56.17, 9.55, 1, ["europe", "road-lines"],
     "Square dashes on the road edge: Denmark.",
     ["Denmark's short square edge dashes are unique in Europe.",
      "Plates are white with a red border.",
      "Flat farmland with wind turbines; signs in metal frames, sometimes low to the ground."],
     ["Square edge dashes", "Red-bordered plates"])
seed("es-castilla", "ES", "Castilla-La Mancha", 39.86, -3.25, 1, ["europe", "bollards"],
     "The 'shark' bollard with its two fins: Spain.",
     ["Spain's bollard has two fins on top and a yellow reflector.",
      "White EU plates with 'E'; yellow reflectors on guardrails.",
      "Dry plateau with olive groves and vineyards."],
     ["Shark bollard", "Yellow guardrail reflectors"])
seed("fr-loire", "FR", "Loire valley", 47.30, 1.40, 1, ["europe", "bollards", "plates"],
     "Slanted dark band on the bollard and two blue plate strips: France.",
     ["French bollards are slim with a dark slanted band holding the reflector.",
      "Plates have blue strips on both ends; the right one shows the department.",
      "Small blue stickers on poles are very consistent in France."],
     ["French bollard", "Right-hand department strip"])
seed("de-brandenburg", "DE", "Brandenburg pines", 52.35, 13.75, 1, ["europe", "bollards"],
     "German bollard and orange-trunked pines: Brandenburg, Germany.",
     ["German bollards have a triangular black top and two pins on the reflector.",
      "Yellow town signs and 'Straße'.",
      "Scots pines with orange trunks point to Brandenburg around Berlin."],
     ["Two-pin reflector", "Yellow town sign"])
seed("it-tuscany", "IT", "Tuscan hills", 43.35, 11.25, 1, ["europe", "bollards"],
     "Black-tipped bollards, shutters and short plates: Italy.",
     ["Italian bollards have a black tip with the red reflector inside it.",
      "Minor roads often have white edge lines and no centre line.",
      "Shutters on almost every house; cypress and olives in Tuscany."],
     ["Black-tip bollard", "Shutters"])
seed("pl-mazovia", "PL", "Mazovian plain", 52.10, 20.60, 2, ["europe", "poles"],
     "Holy poles whose holes stop above the ground: Poland.",
     ["Polish concrete poles have holes in the middle only, never near the base.",
      "Bollards are only red and white.",
      "Polish ł, ż, ś and 'ul.' for street."],
     ["Hole pattern on poles", "Red-white bollards"])
seed("hu-great-plain", "HU", "Great Hungarian Plain", 46.90, 19.70, 2, ["europe", "poles"],
     "Holy poles with holes to the ground and Hungarian ő/ű: Hungary.",
     ["Hungarian holy poles have holes all the way down; A-frame versions are Hungary-only.",
      "Tall bollard with a dark blood-red reflector.",
      "Hungarian is full of ő, ű, 'utca' and 'út'."],
     ["Holes reaching the ground", "ő / ű"])
seed("ro-sibiu", "RO", "Transylvania near Sibiu", 45.80, 24.10, 2, ["europe", "poles"],
     "Holy poles painted white at the bottom: Romania.",
     ["Romanian holy poles are thick and painted white at the base.",
      "Romanian ș, ț, ă, î.",
      "Horse carts and metal roofs in rural areas."],
     ["White-painted pole bases", "ș / ț"])
seed("is-south-coast", "IS", "Iceland's south coast", 63.94, -20.99, 1, ["europe", "bollards"],
     "Yellow bollards on black volcanic ground: Iceland.",
     ["Iceland's bollards are thin and pure yellow.",
      "Treeless lava fields covered in moss.",
      "Icelandic þ and ð."],
     ["Yellow bollards", "Lava fields"])
seed("ee-countryside", "EE", "Estonian countryside", 58.90, 25.40, 2, ["europe", "baltics", "bollards"],
     "Round bollards and õ: Estonia.",
     ["Baltic bollards: Estonia round, Latvia flat, Lithuania triangular.",
      "õ is Estonian-only; 'tee' means road.",
      "Coarse salt-and-pepper asphalt and short edge dashes."],
     ["Round bollard", "õ"])
seed("lv-vidzeme", "LV", "Vidzeme, Latvia", 57.20, 25.20, 2, ["europe", "baltics", "poles"],
     "Flat bollards and alternating hooks on poles: Latvia.",
     ["Latvia's bollards are flat plastic.",
      "Wooden poles have hooks alternating left and right.",
      "Latvian uses macrons (ā, ē, ī, ū) and 'iela'."],
     ["Flat bollard", "Alternating hooks"])
seed("lt-kaunas", "LT", "Near Kaunas", 54.95, 23.95, 2, ["europe", "baltics"],
     "'g.' on street signs and red-bordered chevrons: Lithuania.",
     ["Lithuanian street names end in 'g.'.",
      "Single chevron signs have a red border, unique worldwide.",
      "Triangular-top bollards with orange reflectors."],
     ["'g.' street names", "Red-bordered chevrons"])
seed("gr-peloponnese", "GR", "Peloponnese", 37.55, 22.75, 1, ["europe", "script"],
     "Greek script and very tall wooden poles: Greece.",
     ["The Greek alphabet settles it; signs often add a Latin transliteration.",
      "Greek wooden poles are noticeably taller than elsewhere in Europe.",
      "Little roadside shrines and olive groves."],
     ["Greek letters", "Tall wooden poles"])
seed("pt-coimbra", "PT", "Near Coimbra", 40.20, -8.42, 2, ["europe", "plates"],
     "Yellow strip on plates and eucalyptus: Portugal.",
     ["Older Portuguese plates have a yellow strip on the right.",
      "Tiny bollards without a red reflector.",
      "Portuguese ã, õ; eucalyptus and hydrangeas."],
     ["Yellow plate strip", "ã / õ"])
seed("no-gudbrandsdal", "NO", "Gudbrandsdalen", 61.40, 9.80, 1, ["europe", "road-lines"],
     "Yellow centre line in Europe: Norway.",
     ["Norway has a yellow dashed centre line with long white edge dashes.",
      "Green plates on business vans.",
      "Red and white wooden houses in steep valleys."],
     ["Yellow centre line", "Green van plates"])
seed("se-bergslagen", "SE", "Central Sweden", 59.40, 15.20, 2, ["europe", "road-lines"],
     "Very short edge dashes and reddish asphalt: Sweden.",
     ["Swedish edge dashes are very short.",
      "Asphalt often has a red tint.",
      "Falu-red wooden houses, birch and spruce."],
     ["Short edge dashes", "Red asphalt"])
seed("fi-tampere", "FI", "Around Tampere", 61.55, 23.65, 2, ["europe", "script"],
     "Double letters in place names and the snow-pole band near the top: Finland.",
     ["Finnish has long words with double vowels and consonants; 'tie' is road.",
      "Snow poles have the white band high up (Sweden/Norway: lower).",
      "Finland is the only European country with low-quality 'crap cam'."],
     ["Double letters", "Snow poles"])
seed("cz-bohemia", "CZ", "Central Bohemia", 49.85, 15.10, 2, ["europe", "bollards"],
     "Two orange reflector sections and ř: Czechia.",
     ["Czechia and Slovakia share a bollard with two orange sections.",
      "ř and ů are Czech-only; Slovak uses ä, ľ, ô instead.",
      "Rolling farmland, orange-and-black chevrons on poles."],
     ["ř / ů", "Orange-sectioned bollard"])
seed("at-tyrol", "AT", "Inn valley, Tyrol", 47.30, 11.55, 1, ["europe", "bollards", "alps"],
     "Black-capped bollard with a very dark red reflector in the Alps: Austria.",
     ["Austria, Slovenia and Montenegro share a black-cap bollard; Austria's reflector is the darkest.",
      "Plates have thin red edges top and bottom.",
      "German with ß; onion-domed churches."],
     ["Dark red reflector", "Red-edged plates"])
seed("si-ljubljana", "SI", "Near Ljubljana", 46.10, 14.60, 2, ["europe", "bollards", "alps"],
     "Black-cap bollard with a bright red reflector and no German: Slovenia.",
     ["Same bollard as Austria but with a brighter red reflector.",
      "Concrete blocks at the base of poles.",
      "Dense forest; č, š, ž but no ć or đ."],
     ["Bright red reflector", "Concrete pole bases"])
seed("hr-slavonia", "HR", "Slavonia", 45.50, 18.40, 2, ["europe", "plates"],
     "Checkerboard shield on plates: Croatia.",
     ["Croatian plates show the red-and-white checkerboard shield.",
      "Bollard with a short white top above the red reflector (Hungary's is taller).",
      "Flat guardrails, unfinished brick houses inland."],
     ["Checkerboard", "Short bollard top"])
seed("bg-thrace", "BG", "Upper Thracian Plain", 42.15, 24.95, 2, ["europe", "cyrillic"],
     "Cyrillic with Latin on blue signs and EU plates: Bulgaria.",
     ["Bulgaria is the only EU country using Cyrillic.",
      "Blue direction signs repeat names in Latin letters.",
      "Pale asphalt with black tar patches and loosely tiled roofs."],
     ["Blue signs", "ъ in words"])
seed("gb-cotswolds", "GB", "Cotswolds", 51.85, -1.85, 1, ["europe", "left-driving", "plates"],
     "Left traffic, white front and yellow rear plates: United Kingdom.",
     ["UK plates are white at the front and yellow at the back.",
      "Cat's eyes in the centre line; long centre dashes.",
      "Wooden poles with flat tops (Ireland's are cut at an angle)."],
     ["Yellow rear plates", "Cat's eyes"])
seed("ie-galway", "IE", "County Galway", 53.35, -8.90, 1, ["europe", "left-driving", "road-lines"],
     "Left traffic with yellow dashed edge lines: Ireland.",
     ["Irish roads have yellow (often dashed) edge lines.",
      "Bilingual Irish/English signs; yellow diamond warning signs.",
      "White plates at both ends, unlike the UK."],
     ["Yellow edge lines", "Bilingual signs"])
seed("ru-golden-ring", "RU", "Golden Ring", 56.30, 38.60, 2, ["europe", "cyrillic"],
     "Russian Cyrillic and long white plates without an EU strip: Russia.",
     ["Russian uses ы and э (Ukrainian and Bulgarian don't).",
      "Plates are long and white with a small flag on the right.",
      "Sign posts painted white with a black base; tall trees around Moscow."],
     ["ы / э", "No EU strip"])

# ---- Americas -------------------------------------------------------------------
seed("br-sao-carlos", "BR", "São Paulo interior", -22.02, -47.89, 1, ["americas", "poles", "soil"],
     "Red soil, sugar cane and sectioned poles: São Paulo state, Brazil.",
     ["Brazilian concrete poles are sectioned with holes to the top.",
      "Red soil with sugar cane points to São Paulo state.",
      "Portuguese text with ã and ç."],
     ["Sectioned poles", "Red soil"])
seed("ar-la-pampa", "AR", "La Pampa grid", -36.62, -64.30, 2, ["americas", "plates", "road-lines"],
     "Yellow centre lines, black-dot plates and a north-south grid: La Pampa, Argentina.",
     ["Older Argentine plates are short and black, reading as a black dot through the blur.",
      "Yellow centre lines with white edges (Chile: all white).",
      "Roads in La Pampa run exactly north-south or east-west."],
     ["Black-dot plates", "Grid roads"])
seed("cl-central-valley", "CL", "Chile's central valley", -34.60, -71.00, 2, ["americas", "road-lines"],
     "All-white road lines in South America: Chile.",
     ["Chile is the South American country with white centre lines.",
      "Squared concrete poles hollow at the bottom.",
      "Andes to the east; vineyards in the central valley."],
     ["White centre line", "Hollow poles"])
seed("pe-chincha", "PE", "Peruvian coastal desert", -13.42, -76.13, 2, ["americas", "bollards", "poles"],
     "Yellow bollards and same-direction pole hangers: Peru.",
     ["Peruvian bollards are white with yellow.",
      "Poles with three hangers all pointing one way are Peru-only.",
      "Coastal desert with sand-coloured towns."],
     ["Yellow bollards", "Pole hangers"])
seed("co-pereira", "CO", "Coffee region", 4.81, -75.69, 1, ["americas", "plates"],
     "Yellow plates on every car: Colombia.",
     ["All Colombian plates are yellow.",
      "Sign backs painted white with a cross frame ('Colombian cross').",
      "Green mountains; black-and-yellow striped poles."],
     ["Yellow plates", "Colombian cross"])
seed("mx-guanajuato", "MX", "Bajío, Mexico", 20.95, -101.40, 1, ["americas", "poles"],
     "Octagonal concrete poles and ALTO signs: Mexico.",
     ["Mexican concrete poles are octagonal.",
      "Stop signs say ALTO (South America uses PARE).",
      "Red brick towns in west-central Mexico; topes (speed bumps) everywhere."],
     ["Octagonal poles", "ALTO"])
seed("us-iowa", "US", "Rural Iowa", 41.70, -93.40, 1, ["americas", "road-lines"],
     "Yellow centre lines and SPEED LIMIT signs in mph: United States.",
     ["US roads have yellow centre lines and white edges.",
      "Speed signs read SPEED LIMIT in mph (Canada: MAXIMUM, km/h).",
      "The Iowa bollard looks like a letter 'i': a round reflector over a white strip."],
     ["SPEED LIMIT", "Iowa bollard"])
seed("ca-saskatchewan", "CA", "Saskatchewan prairie", 50.45, -104.40, 2, ["americas", "signs"],
     "MAXIMUM speed signs on the prairie: Canada.",
     ["Canadian speed signs say MAXIMUM in km/h.",
      "Township road numbers count roughly miles north of the US border.",
      "Flat grid of gravel roads and grain elevators."],
     ["MAXIMUM", "Township road signs"])
seed("uy-interior", "UY", "Uruguayan interior", -34.40, -56.00, 2, ["americas", "poles"],
     "Trident pole tops on flat pasture: Uruguay.",
     ["Uruguayan poles often have a trident: two insulators low, one high.",
      "Double yellow centre lines with a dashed white between.",
      "White Mercosur plates; flat green pasture."],
     ["Trident poles"])
seed("gt-antigua", "GT", "Antigua Guatemala", 14.56, -90.73, 2, ["americas", "car-meta"],
     "Roof rack in frame and volcanoes: Guatemala.",
     ["Guatemala's Gen 3 car shows its roof rack in almost every frame.",
      "Colourful chicken buses and volcanic highlands.",
      "ALTO stop signs."],
     ["Roof rack", "Volcanoes"])
seed("ec-quito", "EC", "Quito outskirts", -0.20, -78.45, 2, ["americas", "plates"],
     "White plates with a coloured top band on the equator: Ecuador.",
     ["Ecuadorian plates are white with an orange or yellow band on top.",
      "Bollards with two red sections.",
      "The sun sits almost overhead at midday."],
     ["Plate band", "Overhead sun"])

# ---- Asia & Middle East ---------------------------------------------------------
seed("jp-nagano", "JP", "Nagano countryside", 36.20, 138.15, 1, ["asia", "left-driving", "poles"],
     "Left traffic, kana and striped pole guards: Japan.",
     ["Japanese poles have yellow-and-black vertical stripes near the base.",
      "Kana (ひらがな, カタカナ) mixed with kanji.",
      "Convex mirrors at junctions; small white or yellow kei plates."],
     ["Pole stripes", "Kana"])
seed("th-central", "TH", "Central Thailand", 14.30, 100.60, 1, ["asia", "left-driving", "poles"],
     "Square poles dotted all the way up and Thai script: Thailand.",
     ["Thai concrete poles are square with holes running the full height.",
      "Thai script has loops on most letters.",
      "Left traffic; Laos and Cambodia next door drive on the right."],
     ["Dotted square poles", "Thai script"])
seed("kh-siem-reap", "KH", "Siem Reap province", 13.40, 103.90, 2, ["asia", "script"],
     "Khmer script, right-hand traffic and sugar palms: Cambodia.",
     ["Khmer script is spikier than Thai.",
      "Cambodia drives on the right, unlike Thailand.",
      "Lone sugar palms in rice fields, stilt houses, red dirt."],
     ["Khmer script", "Sugar palms"])
seed("la-vang-vieng", "LA", "Vang Vieng", 18.93, 102.45, 2, ["asia", "plates", "car-meta"],
     "Yellow plates, right traffic and karst towers: Laos.",
     ["Laos uses yellow plates on private cars (Cambodia white).",
      "Lao script is rounder than Thai.",
      "Big karst towers around Vang Vieng; the car with bars shows outside Vientiane."],
     ["Yellow plates", "Karst"])
seed("my-melaka", "MY", "Melaka countryside", 2.25, 102.30, 1, ["asia", "left-driving", "poles"],
     "Black sticker on concrete poles and black plates: peninsular Malaysia.",
     ["Peninsular Malaysian poles carry a black sticker with white numbers.",
      "Plates are black with white letters.",
      "Oil-palm plantations; Malay words like 'Jalan' and 'Awas'."],
     ["Black pole sticker", "Oil palms"])
seed("id-bali", "ID", "Bali", -8.50, 115.26, 1, ["asia", "left-driving"],
     "Hindu temple gates, scooters and left traffic: Bali, Indonesia.",
     ["Bali's ornate stone gates and temples are unique in mostly Muslim Indonesia.",
      "Indonesian plates are black (older) or white; three sections.",
      "Southern hemisphere: the sun is to the north."],
     ["Temple gates", "Scooters"])
seed("ph-luzon", "PH", "Central Luzon", 15.15, 120.60, 1, ["asia", "vehicles"],
     "Jeepneys and tricycles with English signs: Philippines.",
     ["Jeepneys and motorbike tricycles are everywhere.",
      "Right traffic, English plus Filipino ('Barangay').",
      "Concrete slab roads; basketball hoops by the road."],
     ["Jeepneys", "Tricycles"])
seed("tw-taichung", "TW", "Taichung", 24.15, 120.67, 1, ["asia", "poles"],
     "Diagonal orange-and-black pole stripes to the ground: Taiwan.",
     ["Taiwanese poles have diagonal orange-black stripes reaching the ground.",
      "Traditional Chinese characters; right traffic.",
      "Scooters everywhere."],
     ["Pole stripes", "Traditional Chinese"])
seed("lk-kandy", "LK", "Kandy hills", 7.29, 80.63, 2, ["asia", "left-driving", "script"],
     "Round Sinhala script and dotted poles: Sri Lanka.",
     ["Sinhala is round and bubbly with no top line.",
      "Square poles with dots only near the top.",
      "Tuk-tuks and yellow plates."],
     ["Sinhala", "Dots near the top only"])
seed("bd-dhaka", "BD", "Dhaka outskirts", 23.88, 90.40, 2, ["asia", "left-driving", "script"],
     "Bengali script, green CNGs and flat wet land: Bangladesh.",
     ["Bengali letters hang from a top bar with triangular shapes.",
      "Green CNG auto-rickshaws.",
      "Raised roads above rice paddies."],
     ["Bengali", "CNGs"])
seed("in-delhi", "IN", "Delhi NCR", 28.55, 77.20, 2, ["asia", "left-driving"],
     "Devanagari, auto-rickshaws and left traffic: India.",
     ["Hindi in Devanagari plus English on signs.",
      "Yellow-green auto-rickshaws.",
      "Black-and-yellow kerbs; crowded streets."],
     ["Devanagari", "Auto-rickshaws"])
seed("kz-almaty", "KZ", "Almaty region", 43.30, 77.10, 2, ["asia", "cyrillic", "car-meta"],
     "White truck and Kazakh letters: Kazakhstan.",
     ["Kazakhstan was covered by a white truck.",
      "Kazakh adds ә, ғ, қ, ң, ө, ұ, ү, һ to Cyrillic.",
      "Mountains near Almaty, endless steppe elsewhere."],
     ["White truck", "қ / ә"])
seed("tr-izmir", "TR", "Aegean Turkey", 38.45, 27.25, 1, ["asia", "script"],
     "Turkish ğ and ı, metal poles and minarets: Turkey.",
     ["Turkish uses ğ, ı, ş, ç; streets are 'Sokak' and 'Caddesi'.",
      "Lots of metal poles, including flat lattice 'A' poles.",
      "DUR stop signs."],
     ["ğ / ı", "Metal poles"])
seed("il-negev", "IL", "Northern Negev", 31.25, 34.79, 1, ["asia", "plates", "script"],
     "Hebrew and yellow plates: Israel.",
     ["Israeli plates are yellow front and back with a blue strip.",
      "Hebrew next to Arabic and English.",
      "Yellow edge lines and painted kerbs."],
     ["Yellow plates", "Hebrew"])
seed("jo-amman", "JO", "Amman", 31.95, 35.91, 2, ["asia", "car-meta"],
     "Black Google car and limestone cube houses: Jordan.",
     ["Jordan's car coverage was shot by a black car.",
      "Cream limestone houses with flat roofs.",
      "Thin metal poles; yellow edge lines with a white centre."],
     ["Black car", "Limestone"])

# ---- Africa & Oceania -----------------------------------------------------------
seed("za-western-cape", "ZA", "Western Cape winelands", -33.75, 18.95, 1, ["africa", "left-driving", "road-lines"],
     "Yellow edge lines with a white centre and left traffic: South Africa.",
     ["Southern Africa paints its road edges yellow and the centre white.",
      "Walls with electric fencing everywhere.",
      "Western Cape has metal 'A' pole tops, mountains and vineyards."],
     ["Yellow edges", "Electric fences"])
seed("ls-maseru", "LS", "Lesotho lowlands", -29.40, 27.65, 2, ["africa", "left-driving", "terrain"],
     "Treeless table mountains and blue plates: Lesotho.",
     ["Lesotho's mountains are flat-topped and almost bare.",
      "Plates are blue.",
      "People in wool blankets; round stone houses."],
     ["Table mountains", "Blue plates"])
seed("bw-gaborone", "BW", "Southern Botswana", -24.55, 25.85, 2, ["africa", "left-driving"],
     "Flat dry bush and tall dark wooden poles: Botswana.",
     ["Botswana is very flat and dry.",
      "Tall dark wooden poles, often A-frames.",
      "Yellow edge lines like South Africa."],
     ["Flat bush", "Dark poles"])
seed("sn-thies", "SN", "Thiès region", 14.75, -16.90, 2, ["africa", "plates"],
     "Fully blue plates and French road furniture: Senegal.",
     ["Senegalese plates are entirely blue.",
      "French-style bollards, signs and long edge dashes.",
      "White kilometre markers with red tops."],
     ["Blue plates", "French bollards"])
seed("ug-kampala", "UG", "Kampala outskirts", 0.35, 32.65, 2, ["africa", "left-driving", "soil"],
     "Very red dirt roads, boda-bodas and left traffic: Uganda.",
     ["Uganda's roads are red and mostly unpaved.",
      "Coverage by a white truck without a roof rack.",
      "Motorbike taxis (boda-bodas) everywhere."],
     ["Red dirt", "Boda-bodas"])
seed("rw-kigali", "RW", "Kigali hills", -1.95, 30.10, 2, ["africa"],
     "Moto-taxi riders in vests and right-hand traffic: Rwanda.",
     ["Rwanda drives on the right, unlike its East African neighbours.",
      "Moto-taxi riders wear coloured vests and helmets.",
      "Endless terraced green hills."],
     ["Moto vests", "Right traffic"])
seed("au-adelaide", "AU", "Adelaide suburbs", -34.92, 138.62, 1, ["oceania", "left-driving", "poles"],
     "Stobie poles: South Australia.",
     ["Adelaide's poles are Stobie poles: two steel rails with concrete between.",
      "Australian bollard: red rectangle on the left, white on the right.",
      "White road lines and eucalyptus."],
     ["Stobie poles", "Australian bollard"])
seed("au-tasmania", "AU", "Tasmania", -42.10, 147.10, 2, ["oceania", "left-driving", "poles"],
     "Olive-green possum guards: Tasmania.",
     ["Olive-green bands around poles are possum guards, Tasmania-only within Australia.",
      "Green, hilly and cooler than mainland Australia."],
     ["Possum guards"])
seed("nz-waikato", "NZ", "Waikato", -37.80, 175.40, 1, ["oceania", "left-driving", "bollards"],
     "Bollard with red wrapping around the edge: New Zealand.",
     ["New Zealand's bollard has red wrapping round the edge with a white reflector inside.",
      "Hollow concrete poles in the North Island with metal possum guards.",
      "Rolling green pasture and fence posts along the road."],
     ["NZ bollard", "Fence posts"])

out = pathlib.Path(__file__).resolve().parent.parent / "knowledge" / "seeds.json"
ids = [s["id"] for s in S]
assert len(ids) == len(set(ids)), "duplicate seed id"
out.write_text(json.dumps(S, indent=1, ensure_ascii=False) + "\n")
print(f"wrote {len(S)} seeds to {out}")
