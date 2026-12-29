# TestLab: šta je sledeće

Plan po fazama je u `DOCS/PLAN-00-testlab.md` (van repozitorijuma).

- [x] Faza 0 (0.1.0): kostur tri plugina, celi brojevi i `xorshift32` (JS i PHP), format `testlab-v1`, proba mini Jesta,
      prikaz preseta samo za čitanje.
- [x] Faza A (0.2.0): mini Jest, `jest_impl` i `jest_suite` sa ručno zadatim mutantima i ekvivalentnim varijantama.
      Posle faze A, po potrebi: čuvanje rada učenika u vežbi (van kviza), vizuelni uređivač pitanja.
- [x] Faza B (0.3.0): TL, generator mutanata, dizajn testova (klase i granice, tabela, graf, parovi, mutanti).
      Posle faze B, po potrebi: vizuelno crtanje grafa (sada se piše izraz, graf se crta iz njega), vizuelni uređivač
      pitanja, prevod naziva uslova i parametara u presetima.
- [x] Faza C (0.4.0): graf toka kontrole, pokrivenost, mutaciono testiranje, pokrivenost JavaScripta.
      Posle faze C, po potrebi: generator mutanata za JavaScript, pokrivenost jednog testa po jednog.
- [x] Faza D (0.5.0): veb servisi, model servisa i API klijent, `api_test`.
      Posle faze D, po potrebi: zbirke zahteva sa izdvajanjem iz odgovora kao poseban prikaz, generator mutanata za model
      servisa, HEAD i OPTIONS.
- [x] Faza E (0.6.0): veb aplikacije, model aplikacije i objekat stranice, lokatori, radnje, provere koje čekaju u
      virtuelnom vremenu, `web_test`, panel za ručno vođenje stranice i zapis testa.
      Posle faze E, po potrebi: `hover`, prevlačenje, više stranica, stvarna WebLab stranica kao aplikacija pod testom
      (pitanje 2 iz plana), crtanje stranice iz modela u okviru, generator mutanata za model aplikacije.
- [x] Faza F (0.7.0): opterećenje i performanse, model servera i simulator, `testlab/load`, `load_find`, panel za pokretanje
      plana, tri vežbe (`load-shop`, `load-db`, `load-lock`).
      Posle faze F, po potrebi: slušaoci i izvoz izveštaja, korelacija odgovora, više mašina, mreža između korisnika i
      servera, baza sa sopstvenim tabelama i zaključavanjem, generator mutanata za model servera.
- [x] Faza G (0.8.0): modul `document` (test slučaj i plan, izveštaj o grešci, piramida testiranja, kartice pojmova),
      `doc-*` vežbe, `jest-flawed` i `jest-goal`, `bug_report`, `test_plan`, `pyramid` i `cards` u qtype-u.
      Posle faze G, po potrebi: izvoz izveštaja o izvršenim testovima, polja sa listom redova, prevod naslova i opcija u
      presetima, emitovanje nastavnika i prikaz rezultata razreda (`classlive.js`), tema i paleta.
- [x] Faza H: biblioteka preseta (28 vežbi), demo kursevi, vodič za nastavnika, 1.0.0.
- [ ] Dalja unapređenja: videti `docs/moodle-testlab/PLAN-01-testlab-unapredjenje.md`.
