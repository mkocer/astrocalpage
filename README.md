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

## Licence

Kód je pod licencí [MIT](LICENSE), texty, grafika a data kalendáře pod
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.cs). Podrobnosti a převzatá díla jsou
v souboru [LICENCE.md](LICENCE.md). © Michal Kočer
