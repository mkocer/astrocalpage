# astrocalpage

Webová aplikace pro pozorování oblohy: kde je právě planeta, hvězda, hvězdokupa nebo kometa, jak je vysoko a jak
dlouho bude tma. Vychází z astronomického kalendáře **astrocal** a běží na <https://mkocer.github.io/astrocalpage/>.

- **Kompas:** kolo azimutu a půlkruh výšky, fáze Měsíce, hvězdný čas a večerní pás, na kterém se posouvá čas.
- **Noc:** soumraky, shrnutí noci, východy a západy.
- **Co hledat:** Slunce, Měsíc a planety, hvězdy, souhvězdí, deep-sky objekty a komety.
- Místo v Česku i v Evropě podle názvu, GPS nebo souřadnic, noční červený režim, provoz bez připojení.

Web je statický (HTML, CSS, JavaScript) bez sestavování a cizích knihoven. Nic neposílá, jen na klepnutí stáhne dráhy
komet z Minor Planet Center.

## Ovládání

- Klepnutí na symbol vybere těleso, dvě rychlá klepnutí dají dopředu půlkruh výšky nebo kolo azimutu.
- Tah po pásu mění čas, podržení prstu na kraji pásu přejede do vedlejšího dne, klepnutí na datum otevře kalendář, **Teď** se vrátí k současnosti.
- Jméno tělesa otevře seznam **Co hledat**, název místa nahoře výběr místa, půlené kolečko zapne červený režim.
- Podrobný popis obrazovky je v aplikaci pod otazníkem.

## Přesnost a omezení

- Polohy Slunce, Měsíce a planet se od Skyfieldu liší do 0,6″ (planety do 1° od Slunce do 2″), časy průchodů mezními
  výškami do 0,5 s, hvězdy, deep-sky objekty a komety do 1′.
- Zobrazené výšky nezahrnují lom světla v ovzduší, časy východu a západu ano.
- Jasnost komet je jen odhad z dráhy a může se lišit o několik magnitud. Dráhy stárnou, před pozorováním je stáhněte
  znovu. Komety slabší než 6 mag nebo s neznámou jasností jsou v seznamu ztlumené.

## Soukromí

Aplikace nemá účty ani měření návštěvnosti. Zvolené místo, stažené dráhy komet a zapnutý červený režim zůstávají jen
v zařízení. Poloha z GPS se zjišťuje jen na klepnutí a nikam se neposílá.

## Rozdělení práce

- **astrocal** je hlavní projekt. Připravuje polohy těles, pravidla viditelnosti, objekty, místa a kontrolní výsledky.
- **astrocalpage** (toto repo) z nich v prohlížeči počítá výšky, azimuty a časy pro zvolené místo a řeší vzhled
  a ovládání.

Data a pravidla se tady neupravují. Jejich změna se udělá v projektu astrocal a sem se přenese.

## Spuštění na počítači

```
python3 -m http.server 8000
```

Stránka je pak na adrese <http://localhost:8000>.

## Testy

```
node --test tests/*.test.js
```

Testy porovnávají výpočet na webu s výsledky Skyfieldu z projektu astrocal (9 míst v Evropě, roky 2026, 2027 a 2035,
hvězdy a objekty, vymyšlené komety).
Potřebují Node.js 20 nebo novější, nic se neinstaluje.

## Struktura

| Složka | Obsah |
|---|---|
| `js/jadro` | výpočet poloh, průchodů a průběhu noci, místní čas, slovní shrnutí; bez závislosti na prohlížeči |
| `js/kresba` | ciferník, Měsíc, večerní pás a symboly jako SVG |
| `js/ui` | obrazovky a ovládání |
| `js/data.js` | načítání dat, úložiště v zařízení a stažení komet |
| `data` | data z projektu astrocal, ručně se neupravují |
| `ikony` | ikona aplikace a favicona, vlastní kresba |
| `zkousky` | zkušební stránka tisku plakátu, aplikace ji nepoužívá |
| `tests` | testy a kontrolní výsledky |

## Vydání

Web funguje i bez připojení, soubory drží service worker `sw.js`. Při každé změně je potřeba zvýšit číslo verze
v `sw.js` i ve `version.js` a nový soubor zapsat do seznamu v `sw.js`. Úplnost seznamu a shodu čísel hlídají testy.
Push do větve `main` web rovnou nasadí na GitHub Pages. Vydání má značku podle čísla verze, třeba `v1.0.0`.

Data jsou připravená pro roky 2025 až 2035. Letošní a příští rok si zařízení stáhne vždy, ostatní až při otevření,
pak zůstanou i bez připojení. Další rok se vytvoří v projektu astrocal (`make web` se všemi roky ve `WEB_ROKY`, protože
`objekty.json` má polohy pro každý z nich), zkopíruje do `data` a doplní do `ROKY` v `js/data.js` a do seznamu v `sw.js`.
Test hlídá, že `ROKY` odpovídají rokům v datech.

## Inspirace

Hlavní pohled je inspirovaný programem [Planetarium](https://www.aho.ch/pilotplanets/) pro PalmOS (Andreas Hofer).

## Licence

Kód je pod licencí [MIT](LICENSE), texty, grafika a data kalendáře pod
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Podrobnosti a převzatá díla jsou
v souboru [LICENCE.md](LICENCE.md). © Michal Kočer
