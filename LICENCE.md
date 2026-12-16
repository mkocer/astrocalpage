# Licence

| Co | Licence | Uvádějte |
|---|---|---|
| **Zdrojový kód** (HTML, CSS, JavaScript) | [MIT](LICENSE) | © Michal Kočer |
| **Texty, grafika a vypočtená data kalendáře** | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs) | © Michal Kočer, astrocal (privátní projekt) |

Texty, grafiku a data smíte volně sdílet, upravovat i použít ve výuce, pokud uvedete autora a licenci.

## Převzatá díla a data

Web nepoužívá cizí písma, z cizích obrázků jen mapy povrchu Marsu a Měsíce (viz níže) a jedinou cizí knihovnu:

- **satellite.js** 7.2.0 (`js/vendor/sgp4/`), výpočet drah družic modelem SGP4,
  © 2013 Shashwat Kandadai, UCSC Jack Baskin School of Engineering, a přispěvatelé, licence
  [MIT](js/vendor/sgp4/LICENSE.md), jejíž text je u převzatých souborů. Převzaté jsou jen soubory pro načtení TLE
  a SGP4, beze změn. Knihovna vychází z [python-sgp4](https://github.com/brandon-rhodes/python-sgp4)
  © Brandon Rhodes (MIT) a ta z referenčního kódu SGP4 D. A. Vallada a kol. (Revisiting Spacetrack Report #3, 2006).

Data ve složkách `data/` a `tests/data/` připravil privátní projekt astrocal z těchto zdrojů:

- **Efemerida JPL DE440s** (NASA/JPL) přes knihovnu [Skyfield](https://rhodesmill.org/skyfield/) (MIT).
  Samotná efemerida ani knihovna tu nejsou.
- **Meteorické roje**: údaje o aktivitě, frekvenci a radiantech z kalendáře
  [IMO](https://www.imo.net/) (Working List of Visual Meteor Showers).
- **Hvězdy, deep-sky objekty a souhvězdí** (`data/objekty.json`): polohy hvězd a objektů z
  [Wikidat](https://www.wikidata.org/) (CC0), středy a plochy souhvězdí vypočítané z hranic IAU v knihovně Skyfield,
  texty astrocal. Výběr objektů je inspirovaný programy Binocular Messier a Deep Sky Binocular
  ([Astronomical League](https://www.astroleague.org/)), texty ani tabulky z nich převzaté nejsou.
- **Katalog hvězd do 7,5 mag** (`data/hvezdy-6.json`, `data/hvezdy-7.json`): polohy, vlastní pohyby a jasnosti
  z [Wikidat](https://www.wikidata.org/) (CC0). Výběr, sloučení a odhad chybějících jasností astrocal; katalogy
  Hipparcos a Bright Star Catalogue posloužily jen ke kontrole úplnosti, nic se z nich nepřebírá.
- **Čáry souhvězdí** (`data/souhvezdi-cary.json`): [ConstellationLines](https://github.com/MarcvdSluys/ConstellationLines)
  verze 1.4, © 2005–2026 Marc van der Sluys ([hemel.waarnemen.com](http://hemel.waarnemen.com)), pod licencí
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), DOI [10.5281/zenodo.23210182](https://doi.org/10.5281/zenodo.23210182).
  Upraveno: čísla hvězd nahrazená polohami z katalogu výše.
- **Hranice souhvězdí** (`data/souhvezdi-hranice.json`): definice IAU (E. Delporte 1930) podle tabulky N. G. Roman 1987
  (katalog CDS VI/42), která je součástí knihovny [Skyfield](https://rhodesmill.org/skyfield/) (MIT). Převod na lomené
  čáry připravil privátní projekt astrocal.
- **Mléčná dráha** (`data/mlecna-draha.json`): obrys vypočítal privátní projekt astrocal z počtů hvězd katalogu UCAC4
  (N. Zacharias a kol. 2013, AJ 145, 44, U.S. Naval Observatory; VizieR I/322A) přes službu TAP [GAVO](https://dc.g-vo.org/).
  Katalog je dílo vlády USA; přebírají se jen souhrnné počty hvězd, ne katalog.
- **Magnetická deklinace** (`data/deklinace.json`): model [World Magnetic Model WMM2025](https://www.ncei.noaa.gov/products/world-magnetic-model),
  NOAA NCEI a British Geological Survey, DOI [10.25921/aqfd-sd83](https://doi.org/10.25921/aqfd-sd83), volné dílo.
  Mřížku pro Evropu vypočítal privátní projekt astrocal.
- **Dráhy komet** nejsou součástí webu ani tohoto repozitáře. Na pokyn uživatele je jeho zařízení stáhne přímo
  z [Minor Planet Center](https://www.minorplanetcenter.net/iau/Ephemerides/Soft00.html), které je dává k osobnímu použití
  a nedovoluje je dál šířit. Komety v `tests/data/kontrola-komety.json` jsou vymyšlené.
- **Dráhy družic** také nejsou součástí webu ani tohoto repozitáře. Na pokyn uživatele je jeho zařízení stáhne
  přímo z [CelesTraku](https://celestrak.org/) (T. S. Kelso), který je přebírá od amerických vesmírných sil
  (Space-Track) a jejich další šíření nedovoluje. Dráhy v `tests/data/kontrola-satelity.json` jsou vymyšlené,
  jen podobné ISS a Tchien-kungu; polohy a přelety k nim vypočetla knihovna Skyfield.
- **Měsíce Jupiteru a Saturnu** (`js/jadro/mesice.js`): koeficienty modelu jsou proložené efemeridami
  [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) (NASA/JPL-Caltech) na roky 2025–2035. Kontrolní hodnoty
  v `tests/data/kontrola-mesice-planet.json` (polohy měsíců, průměr, fáze a natočení planet) jsou z téže služby.
  Póly a rotace planet podle zprávy IAU WGCCRE (Archinal a kol. 2011, 2018).
- **Mapa povrchu Marsu** (`textury/mars.jpg`): Mars Viking MDIM 2.1 Colorized Global Mosaic,
  [USGS Astrogeology Science Center](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m)
  (NASA/JPL/USGS), volné dílo. Převzatý náhled 1024 × 512 bodů, jen znovu uložený.
- **Mapa povrchu Měsíce** (`textury/mesic.jpg`): LROC color map z [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/),
  NASA Scientific Visualization Studio, z mozaiky kamery LROC WAC sondy Lunar Reconnaissance Orbiter, volné dílo.
  Upraveno: z verze 2048 × 1024 bodů výřez přivrácené strany (východní délka −112,5° až +112,5°), vyšší kontrast
  a slabší barvy.
- **Prstence Saturnu** (`js/ui/zblizka.js`): hranice prstenců C, B (oblasti B1–B5), A, Cassiniho dělení a Enckeho mezery
  podle [PDS Ring-Moon Systems Node](https://pds-rings.seti.org/saturn/saturn_tables.html) (NASA). Barvy jsou stylizace.
- **Moře a krátery na Měsíci** (`js/ui/zblizka.js`): středy podle [Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/)
  (IAU Working Group for Planetary System Nomenclature, USGS Astrogeology), volné dílo; české názvy astrocalpage.
- **Místa přistání na Měsíci** (`js/ui/zblizka.js`): Apollo podle tabulky
  [NASA NSSDCA](https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_sites.html) (Wagner a kol., Icarus 283, 2017),
  ostatní mise podle [List of artificial objects on the Moon](https://en.wikipedia.org/wiki/List_of_artificial_objects_on_the_Moon)
  (Wikipedie, CC BY-SA 4.0; převzaté jsou jen souřadnice, které jako fakta autorskému právu nepodléhají).
- Pól a rotace Měsíce (`js/jadro/planety.js`) podle zprávy IAU WGCCRE (Archinal a kol. 2011), hodnoty shodné
  s jádrem [NAIF pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) (NASA/JPL).
- **Obce ČR** (`data/mista-cr.json`): © ČÚZK,
  [otevřená data](https://cuzk.gov.cz/Uvod/Produkty-a-sluzby/Otevrena-data/Otevrena-data-zakladni-informace.aspx)
  RÚIAN a DMR 5G, stav k 30. 11. 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs).
  Upraveno: výběr údajů, převod souřadnic, pořadí podle významu.
- **Města Evropy** (`data/mista-evropa.json`): [GeoNames](https://www.geonames.org/), staženo 7. 12. 2026,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Upraveno: jen Evropa mimo ČR a Rusko,
  bez městských čtvrtí, české názvy a ruční opravy.

Cokoli dalšího převzatého se sem zapíše dřív, než se to na webu objeví, a to s autorem, verzí, licencí
a odkazem.
