"""Tiny helper to add clues/regions to knowledge/countries/*.md without hand-editing."""
import pathlib, re
DIR = pathlib.Path(__file__).resolve().parent.parent / "knowledge" / "countries"

def _locate(code):
    for f in sorted(DIR.glob("*.md")):
        s = f.read_text()
        m = re.search(rf"^## {code} .*$", s, re.M)
        if m:
            end = s.find("\n## ", m.end())
            return f, s, m.start(), (len(s) if end == -1 else end)
    raise SystemExit(f"no entry for {code}")

def add(code, section, line):
    f, s, a, b = _locate(code)
    block = s[a:b]
    if line in block:
        return
    hdr = f"### {section}"
    if hdr in block:
        i = block.index(hdr) + len(hdr)
        nxt = block.find("\n### ", i)
        cut = len(block.rstrip("\n")) if nxt == -1 else nxt
        block = block[:cut].rstrip("\n") + "\n" + line + block[cut:]
    else:
        conf = block.find("\n### Confusions")
        ins = f"\n{hdr}\n{line}"
        block = block[:conf] + ins + block[conf:] if conf != -1 else block.rstrip("\n") + ins + "\n"
    f.write_text(s[:a] + block + s[b:])

def region(code, name, text, meta=False): add(code, "Regions", f"- **{name}**{' [meta]' if meta else ''}: {text}")
def clue(code, cat, strength, text, meta=False): add(code, "Clues", f"- [{cat}|{strength}{'|meta' if meta else ''}] {text}")

if __name__ == "__main__":
    region("TH", "Amnat Charoen (northeast)", "Concrete fences with holes along the road.")
    region("ID", "Central Sulawesi", "Concrete bollards painted yellow, white and black.")
    region("ID", "Central Kalimantan", "Green pavement on bridges.")
    region("ID", "North Kalimantan", "Gen 4 coverage with a foggy blur on the camera.")
    region("MN", "Dalanzadgad", "The only Mongolian city with sunset coverage.")
    region("RU", "Ulyanovsk Oblast", "Red-and-white striped poles.")
    region("RU", "Samara Oblast", "Thick black-and-white striped poles.")
    region("RU", "Kaliningrad", "Autumn coverage with a long antenna.")
    region("RU", "Around Surgut", "Sandy roadsides.")
    region("RU", "Sakhalin", "Giant cabbage-like roadside plants (also in Hokkaido).")
    clue("FR", "car", "medium", "Long antenna with a small flag on it is France-only.")
    clue("EE", "car", "weak", "A slight green tint over the coverage.")
    region("RO", "Constanța county", "Black-and-white striped concrete poles.")
    region("ES", "Extremadura", "Bollards with a green top.")
    region("MK", "Kičevo southward (E65)", "A big green truck follows the antenna-less car.")
    region("KE", "A3 road", "Three smudges on the camera lens.")
    clue("SN", "car", "medium", "A red 'sky rift' (the 'red snake') appears on one western road.")
    region("BW", "North", "Sandy roadsides; palms around Nata.")
    region("SZ", "MR8", "A long ridge runs along the east side of the road.")
    region("NZ", "Wellington", "Road signs with a green rectangle.")
    region("NZ", "Blenheim / Marlborough", "Vineyards everywhere.")
    region("AU", "Western Australia", "Yellow sign posts; poles painted green at the bottom.")
    region("AU", "New South Wales", "Yellow plates are common; red 'no stopping' signs (white elsewhere).")
    region("AU", "Rural South Australia", "Small gaps in the edge line.")
    region("BR", "Acre", "Wooden houses on stilts; red-tile pavements.")
    region("BR", "Northeast (sertão)", "Very dry and hot, distinctive fences.")
    region("PE", "North", "Distinctive dry shrubs along the road.")
    region("AR", "Bariloche", "The only Gen 4 winter coverage in Argentina.")
    region("US", "Texas", "Very grainy pavement.")
    region("US", "Alaska", "Exposed oil pipeline; yellow plates (also NY, NJ).")
    region("US", "Wisconsin / Upper Peninsula", "White sticker with an orange top on nearly every pole.")
    region("US", "West Virginia", "A circle on road signs.")
    region("CA", "British Columbia", "Green-painted sign backs.")
    region("CA", "Manitoba", "Green-white-green sticker on stop signs.")
    region("CA", "Ontario", "Speed limit signs with a black bar at the bottom.")
    print("patched")
