# Kompletné zadanie pre Claude Code · Vianočné prianie ReVisual 2026

Si senior dizajnér a frontend developer. Vytvor hotovú interaktívnu vianočnú microsite pre klientov slovenského kreatívneho štúdia ReVisual. Klienti dostanú jeden spoločný odkaz e-mailom. Zážitok začína zapečatenou obálkou a končí osobným listom od Rebeky. Rovnaký pozdrav funguje aj pre klientov, ktorí majú viac projektov alebo nemajú vlastné logo.

## Vstupy a spôsob práce

- Ak je v pracovnom priečinku HTML, CSS, JS a priečinok assets, najprv si ich prečítaj a spusti existujúcu verziu. Použi ich ako východisko a uprav ich priamo. Ak máš iba ZIP, najprv ho rozbaľ. Ak zdrojové súbory nemáš, vytvor samostatný statický projekt podľa tohto zadania.
- Aktuálny súkromný náhľad je https://revisual-vianoce-2026.mistyrat128.chatgpt.site/. Ak vyžaduje prihlásenie a nemáš prístup, vychádzaj zo súborov a zadania.
- Vizuálne referencie sú https://creative-snow-673274.framer.app/ a https://togetherwedding.framer.website/. Vezmi si z nich fyzický pocit z otvárania papierovej obálky, vrstvenie a premenu scény. Vytvor vlastnú kompozíciu, ilustráciu a načasovanie pre ReVisual.
- Ak je k dispozícii generovanie obrázkov, zvažuj ho iba na originálne textúry, pečať alebo rytinu. Existujúce obrázky, font Bodoni a jeho licenciu nájdeš v assets. Preferuj použiteľné existujúce podklady.

## Výtvarný smer

Vintage old money a moderná, precízna réžia v štýle prémiovej tlačoviny. Hlboká bordová, vínový zamat, patinované zlato v malých detailoch, krémový bavlnený papier, reliéf a teplé bočné svetlo. Veľká elegantná serifová typografia Bodoni. Cieľom je jedna sústredená scéna s výraznou obálkou a dostatkom priestoru. Použi najviac jednu jemnú svetelnú vrstvu počas čítania. Vynechaj konfety, blikajúce efekty, hudbu na automatické prehratie a marketingové prvky.

## Úvod a presné znenie

- Hlavný nadpis a titulok stránky „Vianočné prianie“ s identitou ReVisual v titulku prehliadača.
- Úvodná veta „Pred sviatkami som vám chcela napísať pár slov.“
- Viditeľné hlavné tlačidlo „Otvorte obálku“. Na obálku aj pečať sa dá kliknúť alebo ťuknúť. Použi jeden zrozumiteľný ovládací prvok prístupný aj klávesnicou. Na bežnom mobile sa výzva zobrazí na prvej obrazovke.
- V celom novom zážitku vrátane metadát nahraď starý názov „Posledná otvorená karta“.

## Réžia otvárania

1. Obálka leží na bordovom zamate. Patinovaná vosková pečať s monogramom R zachytáva svetlo. Na jemnom pohybe kurzora môže reagovať odlesk alebo náklon. Na mobile všetko funguje dotykom.
2. Po aktivácii pečať jemne povolí a praskne. Chlopňa sa odklopí okolo skutočného horného ohybu, mení sa tieň a ukáže sa podšívka.
3. List sa vysunie spoza prednej hrany obálky a v jednom plynulom pohybe sa usadí do čitateľnej polohy. Finálny list má pôsobiť ako ten istý kus papiera.
4. Po rytine stromčeka prejde krátky zlatý odlesk, jemne sa rozsvieti hviezda a pohyb utíchne. Otváranie trvá približne 2 až 3 sekundy. Pridaj „Prehrať znova“ a ošetri opakované stlačenie počas animácie.

## Presný text listu

**Zo srdca ďakujem.**

Veľa pre mňa znamená, že ste nám tento rok zverili kúsok toho, na čom vám záleží. Bola radosť tvoriť s vami.

Prajem vám pokojné Vianoce. Také, keď po večeri zostanete ešte chvíľu pri stole, lebo je vám spolu dobre.

Rebeka z ReVisual

## Implementácia a kontrola

- Použi HTML, CSS a JavaScript. Začni s CSS alebo Web Animations API. Pridaj GSAP iba vtedy, ak zjednoduší spoločný časový priebeh animácie. Nepoužívaj databázu, tracking ani formuláre.
- Použi Playwright alebo dostupný nástroj na ovládanie prehliadača. Skontroluj úvod aj otvorený list pri šírkach 320 px a 390 px a na desktope. Ak máš WebKit, otestuj v ňom mobilný priebeh. Over čitateľnosť, klik na pečať, tlačidlo, klávesnicu, opätovné prehratie a chýbajúce aktíva.
- Rešpektuj prefers-reduced-motion. Pri zapnutej preferencii zobraz list ihneď po aktivácii. Pri vypnutom JavaScripte sprístupni aspoň text priania. Po odhalení nasmeruj fokus na nadpis listu.
- Keď je náhľad pripravený, použi už pripojený hosting na samostatnú súkromnú HTTPS adresu, ktorá funguje z telefónu aj po vypnutí môjho počítača. Vráť presnú klikateľnú URL, uveď či vyžaduje prihlásenie a čo si skutočne overil. Ak hosting chýba, dokonči a otestuj súbory a presne pomenuj, čo treba pripojiť. Produkčný odkaz pre klientov má fungovať bez prihlásenia až po mojom schválení. E-mail zatiaľ iba priprav, neodosielaj ho.

## Text sprievodného e-mailu

**Predmet:** Jedno vianočné prianie od ReVisual

Dobrý deň,

pred sviatkami som vám chcela napísať pár slov. Nechávam vám ich v obálke.

**Otvoriť vianočné prianie**  
Tlačidlo prepoj s finálnou adresou pozdravu po jej schválení.

Krásne Vianoce,  
Rebeka z ReVisual
