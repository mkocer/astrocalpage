# Astro Nocta

Webová aplikace pro pozorování oblohy: kde je právě planeta, hvězda, hvězdokupa nebo kometa, jak je vysoko a jak
dlouho bude tma. Běží na **[astro.nocta.cz](https://astro.nocta.cz)**, funguje v telefonu i v počítači a dá se přidat
na plochu jako aplikace. Data jí připravuje astronomický kalendář **astrocal**.

<p>
  <img src="snimky/kompas.png" width="260" alt="Pohled Kompas: kolo azimutu a půlkruh výšky s Jupiterem, pod nimi večerní pás s viditelností planet">
  <img src="snimky/noc.png" width="260" alt="Pohled Noc: shrnutí noci, časy soumraků a tabulka východů a západů těles">
  <img src="snimky/cervena.png" width="260" alt="Pohled Kompas v nočním červeném režimu">
</p>

*Kompas, Noc a noční červený režim; České Budějovice 10. 1. 2027 ve 21:00, na displeji 390 × 844 bodů.*

- **Kompas:** kolo azimutu ukazuje, kterým směrem těleso hledat, půlkruh výšky, jak vysoko je. Uvnitř je fáze
  Měsíce a údaje tělesa, pod nimi večerní pás od poledne do poledne s barvami soumraků a s dobou, kdy jsou planety
  vidět. Tahem po pásu se mění čas.
- **Noc:** shrnutí noci několika větami, časy soumraků a tabulka východů, nejvyšších poloh a západů.
- **Co hledat:** Slunce, Měsíc a planety, jasné hvězdy, souhvězdí, deep-sky objekty pro triedr a komety, podle toho,
  jestli jsou nad obzorem.
- **Místo** v Česku i v Evropě podle názvu, GPS, mapy nebo souřadnic; noční červený režim; provoz bez připojení.

Web je statický (HTML, CSS, JavaScript) bez sestavování a cizích knihoven. Nic neposílá, jen na klepnutí stáhne dráhy
komet z Minor Planet Center.

## Ovládání

- Klepnutí na symbol vybere těleso, dvě rychlá klepnutí dají dopředu půlkruh výšky nebo kolo azimutu.
- Tah po pásu mění čas, podržení prstu na kraji pásu přejede do vedlejšího dne, klepnutí na datum otevře kalendář,
  **Teď** se vrátí k současnosti.
- Jméno tělesa otevře seznam **Co hledat**, název místa nahoře výběr místa, půlené kolečko zapne červený režim.
- U Měsíce je i jeho stáří a nejbližší nov a úplněk.
- Podrobná nápověda je v aplikaci pod otazníkem.

## Přidání na plochu

- **iPhone, Safari:** Sdílet (čtverec se šipkou, v novějším iOS pod třemi tečkami) → **Přidat na plochu**.
- **iPhone, Chrome:** Sdílet v adresním řádku → **Přidat na plochu**.
- **Android, Chrome:** tři tečky vpravo nahoře → **Přidat na plochu** nebo **Nainstalovat aplikaci**.

Po prvním otevření aplikace funguje i bez připojení. Když je připravená nová verze, nabídne ji lištou s tlačítkem
**Načíst**.

## Přesnost a omezení

- Polohy Slunce, Měsíce a planet se od Skyfieldu liší do 0,6″ (planety do 1° od Slunce do 2″), časy průchodů mezními
  výškami do 0,5 s, hvězdy, deep-sky objekty a komety do 1′.
- Zobrazené výšky nezahrnují lom světla v ovzduší, časy východu a západu ano.
- Jasnost komet je jen odhad z dráhy a může se lišit o několik magnitud. Dráhy stárnou, před pozorováním je stáhněte
  znovu. Komety slabší než 6 mag nebo s neznámou jasností jsou v seznamu ztlumené.

## Soukromí

Aplikace nemá účty, vlastní server ani měření návštěvnosti, výpočty dělá prohlížeč. Zvolené místo, stažené dráhy
komet a zapnutý červený režim zůstávají jen v zařízení. Poloha z GPS se zjišťuje jen na klepnutí a nikam se neposílá.
Stránku hostí GitHub Pages, dráhy komet se stahují z Minor Planet Center; oba uvidí jen IP adresu.

## Rozdělení práce

- **astrocal** je hlavní projekt. Připravuje polohy těles, pravidla viditelnosti, objekty, místa a kontrolní výsledky.
- **astrocalpage** (toto repo, aplikace Astro Nocta) z nich v prohlížeči počítá výšky, azimuty a časy pro zvolené místo a řeší vzhled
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
| `snimky` | snímky obrazovky pro tento popis, aplikace je nepoužívá |
| `zkousky` | zkušební stránka tisku plakátu, aplikace ji nepoužívá |
| `tests` | testy a kontrolní výsledky |

## Vydání

Web funguje i bez připojení, soubory drží service worker `sw.js`. Při každé změně je potřeba zvýšit číslo verze
v `sw.js` i ve `version.js` a nový soubor zapsat do seznamu v `sw.js`. Úplnost seznamu a shodu čísel hlídají testy.
Push do větve `main` web rovnou nasadí na GitHub Pages (vlastní doména je v souboru `CNAME`). Vydání má značku podle čísla verze, třeba `v1.0.0`.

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
