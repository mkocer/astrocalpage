# astrocalpage

Webová podoba astronomického kalendáře **astrocal**: soumraky, noci, Měsíc, planety a jevy na obloze.
Web je statický (HTML, CSS, JavaScript) a běží na GitHub Pages.

## Rozdělení práce

- **astrocal** je hlavní projekt. Určuje výpočty, pravidla, formát dat a to, co se zobrazuje.
- **astrocalpage** (toto repo) řeší vzhled a ovládání webu.

Výpočty se tady neupravují. Změna pravidel nebo dat se udělá v projektu astrocal a sem se přenese.

## Spuštění na počítači

```
python3 -m http.server 8000
```

Stránka je pak na adrese <http://localhost:8000>.

## Testy

```
node --test tests/*.test.js
```

Testy porovnávají výpočet na webu s výsledky Skyfieldu z projektu astrocal (9 míst v Evropě, roky 2026 a 2027).
Potřebují Node.js 20 nebo novější, nic se neinstaluje.

## Struktura

| Složka | Obsah |
|---|---|
| `js/jadro` | výpočet poloh, průchodů a průběhu noci, místní čas, slovní shrnutí; bez závislosti na prohlížeči |
| `js/kresba` | kruhy, večerní pás a symboly jako SVG |
| `js/ui` | obrazovky a ovládání |
| `js/data.js` | načítání dat |
| `data` | data z projektu astrocal, ručně se neupravují |
| `tests` | testy a kontrolní výsledky |

## Vydání

Web funguje i bez připojení, soubory drží service worker `sw.js`. Při každé změně je potřeba zvýšit číslo verze
v `sw.js` i ve `version.js` a nový soubor zapsat do seznamu v `sw.js`. Úplnost seznamu a shodu čísel hlídají testy.

## Inspirace

Hlavní pohled je inspirovaný programem [Planetarium](https://www.aho.ch/pilotplanets/) pro PalmOS (Andreas Hofer).

## Licence

Kód je pod licencí [MIT](LICENSE), texty, grafika a data kalendáře pod
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Podrobnosti a převzatá díla jsou
v souboru [LICENCE.md](LICENCE.md). © Michal Kočer
