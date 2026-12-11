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
- `email/`: sprievodný e-mail (HTML a text) s odkazom na https://www.revisual.sk/vianoce-2026/
- `ZADANIE.md`: pôvodné zadanie

## Vizuál

Typografia a tlačidlá podľa revisual.sk: titulky Fraunces Light s kurzívou v hnedom tóne, texty a ovládanie v Syne, krémové pilulkové tlačidlo so šípkou (ako `.btn--light`), odkaz s podčiarknutím (ako `.link-arrow`). Po načítaní fontov nadpis vyjde po riadkoch zospodu, obálka sa zaostrí a po tlačidle prejde jemný lesk.

List je redakčná karta na teplom papieri: verzálky Fraunces s písaným slovom (Pinyon Script), fotografia stromčeka v reliéfnej paspartu s bočnými popiskami, text v Syne a podpis s ornamentom. Svetielka na stromčeku sú umiestnené na skutočné žiarovky z fotografie a po otvorení sa trblietajú a blikajú, hviezda žiari (pri `prefers-reduced-motion` svietia staticky).

## Réžia (≈ 2,75 s)

1. 0 – 0,56 s: obálka sa vyrovná, pečať povolí a praskne pozdĺž odtlačku
2. 0,28 – 1,08 s: chlopňa sa odklopí okolo horného ohybu, mení sa svetlo, ukáže sa podšívka
3. 1,0 – 2,75 s: ten istý list sa vysúva spoza prednej hrany (orezáva ho geometria záhybov aj premietnutej chlopne) a jedným pohybom sa usadí do čitateľnej polohy, obálka klesne a zmizne
4. potom sa rozsvieti hviezda a stromček sa začne trblietať

`prefers-reduced-motion`: list sa zobrazí hneď. Bez JavaScriptu sa zobrazí iba list. Po odhalení dostane fokus nadpis listu. Ak chýbajú obrázky, list zostane čistý a čitateľný.
