# Astro Nocta

Webová aplikace pro pozorování oblohy: kde je právě planeta, hvězda, hvězdokupa nebo kometa, jak je vysoko a jak
dlouho bude tma. Běží na **[astro.nocta.cz](https://astro.nocta.cz)**, funguje v telefonu i v počítači a dá se přidat
na plochu jako aplikace.

<p>
  <img src="snimky/kompas.png" width="260" alt="Pohled Kompas: kolo azimutu a půlkruh výšky s Jupiterem, pod nimi večerní pás s viditelností planet">
  <img src="snimky/noc.png" width="260" alt="Pohled Noc: časy soumraků, tabulka východů a západů těles a shrnutí noci">
  <img src="snimky/cervena.png" width="260" alt="Pohled Kompas v nočním červeném režimu">
</p>

*Kompas, Noc a noční červený režim; České Budějovice 10. 1. 2027 ve 21:00, na displeji 390 × 844 bodů.*

<p>
  <img src="snimky/skyview.png" width="260" alt="Pohled Skyview: mapa celé oblohy se souhvězdími, Mléčnou dráhou a vybraným Jupiterem na východě">
  <img src="snimky/zblizka.png" width="260" alt="Okénko Zblízka: Saturn s prstenci skloněnými o 6,6° a pod ním pruh s Titanem, Rheou, Dione a Tethys">
</p>

*Skyview a Saturn zblízka; České Budějovice 10. 1. 2027 ve 21:00.*

- **Kompas:** kolo azimutu ukazuje, kterým směrem těleso hledat, půlkruh výšky, jak vysoko je. Uvnitř je Měsíc
  s mapou povrchu ve skutečné fázi a údaje tělesa, pod nimi večerní pás od poledne do poledne s barvami soumraků a s dobou, kdy jsou planety
  vidět. Tahem po pásu se mění čas.
- **Skyview:** mapa celé oblohy, nebo výřez s obzorem dole, který se posouvá prstem a přibližuje až na hvězdy
  do 7,5 mag pro triedr (od 15° jako v okuláru, podržením prstu bez popisků); méně z předměstí, z města a při svitu Měsíce. Čáry, hranice a názvy souhvězdí, Mléčná dráha, objekty, Měsíc a planety včetně Uranu a Neptunu, kruhy zorného pole triedru (předvolby nebo vlastní pole), na telefonu natáčení podle toho, kam telefon míří, a šipka
  k vybranému tělesu.
- **Zblízka:** dvojím klepnutím na Venuši, Mars, Jupiter, Saturn nebo Měsíc se těleso otevře jako v dalekohledu:
  kotouč ve fázi, pásy Jupiteru, prstence Saturnu ve skutečném sklonu, Galileovy měsíce a pět měsíců Saturnu,
  Měsíc s mapou povrchu, librací, popelavým svitem, názvy moří a kráterů a místy přistání,
  obraz jak na obloze nebo převrácený jako v hvězdářském dalekohledu.
- **Noc:** časy soumraků a tabulka východů, nejvyšších poloh a západů, pod nimi shrnutí noci několika větami
  včetně aktivních meteorických rojů a zatmění viditelných z místa (u Slunce s místním průběhem).
- **Co hledat:** Slunce, Měsíc a planety (i Uran a Neptun), jasné hvězdy, souhvězdí, deep-sky objekty pro triedr (za tmy nahoře šest doporučených podle jasnosti, velikosti, výšky a Měsíce), komety, meteorické roje
  a družice, podle toho, jestli jsou nad obzorem; radianty aktivních rojů jsou i ve Skyview.
- **Družice:** ISS, Tchien-kung a asi 160 jasných družic ve Skyview, přelety vybrané družice a kdy je vidět.
- **Místo** v Česku i v Evropě podle názvu, GPS, mapy nebo souřadnic; noční červený režim; provoz bez připojení.

Web je statický (HTML, CSS, JavaScript) bez sestavování, z cizích knihoven má jen výpočet drah družic SGP4
ze satellite.js. Nic neposílá, jen na klepnutí stáhne dráhy komet z Minor Planet Center a družic z CelesTraku.

## Ovládání

- Klepnutí na symbol vybere těleso, dvě rychlá klepnutí dají dopředu půlkruh výšky nebo kolo azimutu.
- Klepnutí na J zapne orientační střelky podle čidel telefonu (jih naplocho, vodorovná a náklon o výšku tělesa nastojato), klepnutí na kotouček
  Měsíce v kole otevře Měsíc zblízka; přiblížený obraz jde posouvat tahem.
- Tah po pásu mění čas, tlačítka −10 a +10 pod ním o 10 minut, podržení prstu na kraji pásu přejede do vedlejšího dne, klepnutí na datum otevře kalendář,
  **Teď** se vrátí k současnosti.
- Jméno tělesa otevře seznam **Co hledat**, název místa nahoře výběr místa, půlené kolečko zapne červený režim.
- Ve Skyview tlačítko se šoupátky otevře nastavení mapy: vrstvy, velikost popisků, jas červeného režimu,
  tmavost oblohy, kruhy triedru a zobrazení Slunce, Měsíce a planet. Tlačítko s Velkým vozem rychle přepíná
  čáry, hranice a názvy souhvězdí.
- U Měsíce je i jeho stáří a nejbližší nov, čtvrti a úplněk, u Slunce soumraky, u obou příští zatmění viditelné z místa.
- Podrobná nápověda je v aplikaci pod otazníkem.

## Přidání na plochu

- **iPhone, Safari:** Sdílet (čtverec se šipkou, v novějším iOS pod třemi tečkami) → **Přidat na plochu**.
- **iPhone, Chrome:** Sdílet v adresním řádku → **Přidat na plochu**.
- **Android, Chrome:** tři tečky vpravo nahoře → **Přidat na plochu** nebo **Nainstalovat aplikaci**.

Po prvním otevření aplikace funguje i bez připojení. Když je připravená nová verze, nabídne ji lištou s tlačítkem
**Načíst**.

## Přesnost a omezení

- Do Slunce se nikdy nedívejte triedrem ani dalekohledem bez certifikovaného slunečního filtru před objektivem.
  Aplikace na to jednou upozorní, když ve dne vyberete Slunce nebo cíl blízko něj.
- Polohy Slunce, Měsíce a planet se od Skyfieldu liší do 0,6″ (planety do 1° od Slunce do 2″), časy průchodů mezními
  výškami do 0,5 s, hvězdy, deep-sky objekty a komety do 1′.
- Zobrazené výšky nezahrnují lom světla v ovzduší, časy východu a západu ano.
- Jasnost komet je jen odhad z dráhy a může se lišit o několik magnitud. Dráhy stárnou, před pozorováním je stáhněte
  znovu. Komety slabší než 6 mag nebo s neznámou jasností jsou v seznamu ztlumené.
- Družice se od Skyfieldu liší do 0,02°, časy přeletů o pár sekund. Dráhy nízkých družic ale stárnou rychle a ISS
  občas zvedá dráhu, proto se družice ukazují jen 2 dny od epochy dráhy a komety 90 dní od stažení; mimo tato okna
  se neukazují vůbec. Jasnost družic je odhad jen u stanic.
- Místní průběh zatmění Slunce se od Skyfieldu liší do 5 s v časech kontaktů a do 0,001 ve velikosti a zakrytí.
- Měsíce Jupiteru a Saturnu se od JPL Horizons liší do 2″ (model platí pro roky 2025–2035), průměr, fáze a natočení
  planet do 0,5°. Pásy Jupiteru a Saturnu jsou jen stylizace bez
  zdroje měření a Velká rudá skvrna se nekreslí; Mars má mapu povrchu z mozaiky sond Viking (USGS), Měsíc z kamery LROC (NASA SVS).
  Librace Měsíce se od Meeusova vzorce liší do 0,15°.

## Soukromí

Aplikace nemá účty, vlastní server ani měření návštěvnosti, výpočty dělá prohlížeč. Zvolené místo, stažené dráhy
komet a družic, nastavení mapy a zapnutý červený režim zůstávají jen v zařízení. Poloha z GPS se zjišťuje jen na klepnutí a nikam se
neposílá. Stránku hostí GitHub Pages, dráhy komet se stahují z Minor Planet Center a družic z CelesTraku; všichni
uvidí jen IP adresu.

## Inspirace

Hlavní pohled je inspirovaný programem [Planetarium](https://www.aho.ch/pilotplanets/) pro PalmOS (Andreas Hofer).

Podobný cíl měl už středověký pražský orloj, jeho simulátor je na [orloj.org](https://orloj.org/).

## Licence

Kód je pod licencí [MIT](LICENSE), texty, grafika a data kalendáře pod
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Podrobnosti a převzatá díla jsou
v souboru [LICENCE.md](LICENCE.md). © Michal Kočer
