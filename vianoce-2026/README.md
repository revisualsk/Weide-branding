# Vianočné prianie · ReVisual 2026

Statická microsite (HTML, CSS, JavaScript, bez knižníc, databázy, trackingu a formulárov). Klient otvorí zapečatenú obálku a dostane list od Rebeky.

## Spustenie

```
cd vianoce-2026
python3 -m http.server 8765
# http://localhost:8765/
```

## Zverejnenie

Naostro na https://www.revisual.sk/vianoce-2026/ (repozitár `revisualsk/revisual-web`, priečinok `public/vianoce-2026/`, `noindex`). Zmeny robte tu a skopírujte súbory `index.html`, `style.css`, `greeting.js` a `assets/` do webu.

## Súbory

- `index.html`: obsah a presné znenie textov
- `style.css`: vzhľad, stavy `sealed` → `opening` → `open`
- `greeting.js`: jedna časová os (requestAnimationFrame) pre pečať, chlopňu, obálku a list
- `assets/`: fonty Fraunces a Syne ako na revisual.sk (SIL OFL, `fonts-license.txt`), Pinyon Script na ozdobné slová, krémové logo ReVisual, zamat, pečať, fotografia stromčeka (vygenerovaná v Magnific)
- `email/`: sprievodný e-mail (HTML a text, predmet „Malý vianočný pozdrav od ReVisual“) s odkazom na https://www.revisual.sk/vianoce-2026/. Vizuál `vianocne-prianie.gif` (640 x 480, zobrazený na 600 x 450) je fotorealistická scéna z Magnific: otvorené dvierka 24, v nike stromček a obálka s pečaťou. Obálka sa sama otvorí a vysunie sa list (video z Magnific), potom bliká stromček; prvý snímok funguje aj samostatne. Statická verzia `vianocne-prianie.jpg` (1200 x 900), mobilný náhľad `nahlad-mobil.png`. Pod obrázkom je bordové textové tlačidlo, ktoré funguje aj bez obrázkov. Staršia scéna kalendára je v `email/advent/`.
- `ZADANIE.md`: pôvodné zadanie

## Vizuál

Typografia a tlačidlá podľa revisual.sk: titulky Fraunces Light s kurzívou v hnedom tóne, texty a ovládanie v Syne, krémové pilulkové tlačidlo so šípkou (ako `.btn--light`), odkaz s podčiarknutím (ako `.link-arrow`). Po načítaní fontov nadpis vyjde po riadkoch zospodu, obálka sa zaostrí a po tlačidle prejde jemný lesk.

List je karta na teplom papieri: celý text je písaný (Pinyon Script) a po vysunutí listu sa slovo po slove dopisuje na papier, bez pera či ruky (ťuknutím na list sa dopíše hneď). Fotografia stromčeka je v reliéfnej paspartu s bočnými popiskami, pod podpisom je ornament. Svetielka na stromčeku sú umiestnené na skutočné žiarovky z fotografie a po otvorení sa trblietajú a blikajú, hviezda žiari (pri `prefers-reduced-motion` svietia staticky).

## Réžia (≈ 3 s, potom ≈ 12 s písania)

1. 0 – 0,52 s: obálka sa vyrovná, pečať sa jemne zatlačí
2. 0,12 – 0,94 s: chlopňa sa odklopí okolo horného ohybu a celá pečať sa zdvihne s ňou (nepraská), ukáže sa podšívka
3. 0,9 – 2,25 s: ten istý list sa vyťahuje z vrecka obálky (list hore, obálka dole) a kým celý nevyjde, kryjú ho predné záhyby
4. 2,25 – 3 s: list sa priblíži do čitateľnej polohy, obálka odíde a zmizne; potom sa text dopisuje, rozsvieti sa hviezda a stromček sa trblieta

`prefers-reduced-motion`: list sa zobrazí hneď. Bez JavaScriptu sa zobrazí iba list. Po odhalení dostane fokus nadpis listu. Ak chýbajú obrázky, list zostane čistý a čitateľný.
