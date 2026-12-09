# Licence

| Co | Licence | Uvádějte |
|---|---|---|
| **Zdrojový kód** (HTML, CSS, JavaScript) | [MIT](LICENSE) | © Michal Kočer |
| **Texty, grafika a vypočtená data kalendáře** | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs) | © Michal Kočer, astrocal (privátní projekt) |

Texty, grafiku a data smíte volně sdílet, upravovat i použít ve výuce, pokud uvedete autora a licenci.

## Převzatá díla a data

Web nepoužívá cizí knihovny, písma ani obrázky. Data ve složkách `data/` a `tests/data/` připravil privátní
projekt astrocal z těchto zdrojů:

- **Efemerida JPL DE440s** (NASA/JPL) přes knihovnu [Skyfield](https://rhodesmill.org/skyfield/) (MIT).
  Samotná efemerida ani knihovna tu nejsou.
- **Meteorické roje**: údaje o aktivitě, frekvenci a radiantech z kalendáře
  [IMO](https://www.imo.net/) (Working List of Visual Meteor Showers).
- **Hvězdy, deep-sky objekty a souhvězdí** (`data/objekty.json`): polohy hvězd a objektů z
  [Wikidat](https://www.wikidata.org/) (CC0), středy a plochy souhvězdí vypočítané z hranic IAU v knihovně Skyfield,
  texty astrocal. Výběr objektů je inspirovaný programy Binocular Messier a Deep Sky Binocular
  ([Astronomical League](https://www.astroleague.org/)), texty ani tabulky z nich převzaté nejsou.
- **Dráhy komet** nejsou součástí webu ani tohoto repozitáře. Na pokyn uživatele je jeho zařízení stáhne přímo
  z [Minor Planet Center](https://www.minorplanetcenter.net/iau/Ephemerides/Soft00.html), které je dává k osobnímu použití
  a nedovoluje je dál šířit. Komety v `tests/data/kontrola-komety.json` jsou vymyšlené.
- **Obce ČR** (`data/mista-cr.json`): © ČÚZK,
  [otevřená data](https://cuzk.gov.cz/Uvod/Produkty-a-sluzby/Otevrena-data/Otevrena-data-zakladni-informace.aspx)
  RÚIAN a DMR 5G, stav k 30. 11. 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs).
  Upraveno: výběr údajů, převod souřadnic, pořadí podle významu.
- **Města Evropy** (`data/mista-evropa.json`): [GeoNames](https://www.geonames.org/), staženo 7. 12. 2026,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Upraveno: jen Evropa mimo ČR a Rusko,
  bez městských čtvrtí, české názvy a ruční opravy.

Cokoli dalšího převzatého se sem zapíše dřív, než se to na webu objeví, a to s autorem, verzí, licencí
a odkazem.
