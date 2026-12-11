<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Language strings for filter_testlab, language 'sr_lt'.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['check'] = 'Proveri na mutantima';
$string['cov_branches'] = 'Pokrivenost grana';
$string['cov_conditions'] = 'Pokrivenost uslova';
$string['cov_defuse'] = 'Parovi definicija-upotreba';
$string['cov_paths'] = 'Pokrivenost putanja';
$string['cov_statements'] = 'Pokrivenost naredbi';
$string['design_actual'] = 'Stvarni rezultat';
$string['design_addrow'] = 'Dodaj red';
$string['design_badexpr'] = 'izraz nije ispravan';
$string['design_bva_extra'] = '{name}: {extra} tvojih početaka klasa ne postoji.';
$string['design_bva_input'] = '{name}: pronađeno {found} od {classes} početaka klasa, testirano {used} od {points} graničnih vrednosti.';
$string['design_causes'] = 'Uzroci';
$string['design_cfg'] = 'Graf toka kontrole';
$string['design_check'] = 'Proveri moj dizajn';
$string['design_classes'] = 'Počeci klasa za';
$string['design_classeshelp'] = 'Upiši prvu vrednost svake klase ekvivalencije posle prve, odvojene zarezima. Zatim napiši test slučajeve sa graničnim vrednostima.';
$string['design_cov_result'] = '{criterion}: {covered} od {total} ({percent}%); za sve poene treba {needed}.';
$string['design_cov_summary'] = '{criterion}: {covered} od {total} ({percent}%)';
$string['design_effect_right'] = '{name}: tačno';
$string['design_effect_wrong'] = '{name}: nije tačno';
$string['design_effects'] = 'Posledice';
$string['design_end'] = 'kraj';
$string['design_equivalent'] = 'Izmena programa koje daju isti rezultat na svakom isprobanom ulazu (ekvivalentni mutanti): {count}. Nijedan test ne može da ih ubije, pa se ne računaju.';
$string['design_equivalent_item'] = 'Ekvivalentan: {change}';
$string['design_expected'] = 'Očekivani rezultat';
$string['design_graph'] = 'Uzročno-posledični graf';
$string['design_graphhelp'] = 'Svaku posledicu napiši kao izraz nad uzrocima sa and, or, not i zagradama, na primer c1 and not c2.';
$string['design_hidden'] = 'Program ne vidiš. Test slučajeve napravi na osnovu specifikacije.';
$string['design_killed'] = 'Ubijeno {killed} od {mutants} mutanata; za sve poene treba {needed}.';
$string['design_line_hit'] = 'pokriveno';
$string['design_line_miss'] = 'nije pokriveno';
$string['design_line_part'] = 'delimično pokriveno';
$string['design_maxrules'] = 'Računa se najviše {$a} pravila.';
$string['design_maxtests'] = 'Računa se najviše {$a} test slučajeva.';
$string['design_miss_branch_false'] = 'Red {line}: odluka nijednom nije netačna.';
$string['design_miss_branch_true'] = 'Red {line}: odluka nijednom nije tačna.';
$string['design_miss_condition_false'] = 'Red {line}: {text} nijednom nije netačno.';
$string['design_miss_condition_true'] = 'Red {line}: {text} nijednom nije tačno.';
$string['design_miss_defuse'] = 'Vrednost promenljive {name} postavljena u redu {def} ne koristi se u redu {use}.';
$string['design_miss_path'] = 'Putanja koja nije prođena (red i ishod svake odluke): {path}';
$string['design_miss_statement'] = 'Red {line}: naredba se nijednom ne izvrši.';
$string['design_missingpair'] = 'Nije pokriveno: {a} = {x} sa {b} = {y}';
$string['design_morecoverage'] = 'Još nepokrivenih stavki: {count}.';
$string['design_morepairs'] = 'Nije pokriveno još {count} parova.';
$string['design_morerows'] = 'Redovi preko ograničenja od {max} se ne računaju.';
$string['design_mutant_constant'] = 'red {line}: {from} zamenjeno sa {to}';
$string['design_mutant_delete'] = 'red {line}: naredba uklonjena';
$string['design_mutant_killed'] = 'Mutant {n}: ubijen';
$string['design_mutant_negate'] = 'red {line}: uslov negiran';
$string['design_mutant_operator'] = 'red {line}: {from} zamenjeno sa {to}';
$string['design_mutant_survived'] = 'Mutant {n}: preživeo';
$string['design_mutation_score'] = 'Mutacioni rezultat: {score}%.';
$string['design_no'] = 'N';
$string['design_pairs'] = 'Pokriveno {covered} od {total} parova.';
$string['design_remove'] = 'Ukloni';
$string['design_score'] = 'Rezultat: {score}%';
$string['design_start'] = 'početak';
$string['design_status_extra'] = 'preko ograničenja';
$string['design_status_invalid'] = 'neispravan ulaz';
$string['design_status_ok'] = 'prolazi';
$string['design_status_wrong'] = 'razlikuje se';
$string['design_table_missing'] = 'Nijedno pravilo ne odlučuje o kombinaciji {row}.';
$string['design_table_right'] = 'Ispravno je odlučeno {right} od {total} kombinacija.';
$string['design_table_wrong'] = 'Pogrešne akcije za kombinaciju {row}.';
$string['design_tests'] = 'Test slučajevi';
$string['design_wrongcase'] = 'Test slučaj {n}: rezultat programa je {actual}.';
$string['design_wrongtests'] = '{count} test slučajeva se ne računa: očekivani rezultat se razlikuje, ulaz nije ispravan ili su preko ograničenja.';
$string['design_yes'] = 'D';
$string['error_config'] = 'Ova TestLab vežba ne može da se pročita ({$a}).';
$string['files'] = 'Datoteke';
$string['filtername'] = 'TestLab';
$string['label_killatleast'] = 'Najmanje ubijenih mutanata';
$string['label_maxtests'] = 'Najviše test slučajeva';
$string['label_mutants'] = 'Mutanti';
$string['load_busy'] = 'Zauzete niti';
$string['load_bysecond'] = 'Tabela po sekundi';
$string['load_chartlatency'] = '95. percentil po sekundi';
$string['load_chartrate'] = 'Uspešni odgovori po sekundi';
$string['load_code'] = 'Plan kao kod testa:';
$string['load_duration'] = 'Trajanje (s)';
$string['load_endpoint'] = 'Adresa';
$string['load_endpoints'] = 'Rezultati po adresi';
$string['load_errors'] = 'Greške';
$string['load_hint'] = 'Virtuelni korisnici šalju korake jedan za drugim modelu servera; vreme je virtuelno, pa je pokretanje brzo i uvek daje iste brojeve. Korisnici kreću ravnomerno tokom postepenog uključivanja. Odbijanje (503) je greška, ali njegovo vreme nije među vremenima odziva.';
$string['load_max'] = 'Najsporije';
$string['load_mean'] = 'Prosek';
$string['load_p50'] = 'Medijana';
$string['load_p90'] = '90. percentil';
$string['load_p95'] = '95. percentil';
$string['load_p99'] = '99. percentil';
$string['load_queue'] = 'Najduži red';
$string['load_rampup'] = 'Postepeno uključivanje (s)';
$string['load_requests'] = 'Zahtevi';
$string['load_run'] = 'Pokreni test opterećenja';
$string['load_second'] = 'Sekunda';
$string['load_steps'] = 'Koraci (jedna adresa u redu, ponavlja ih svaki korisnik)';
$string['load_think'] = 'Vreme razmišljanja (ms)';
$string['load_throughput'] = 'Propusnost';
$string['load_title'] = 'Pokreni test opterećenja';
$string['load_users'] = 'Virtuelni korisnici';
$string['load_workers'] = 'Zauzete niti (prosek)';
$string['module_api'] = 'Testiranje veb servisa';
$string['module_coverage'] = 'Pokrivenost koda';
$string['module_design'] = 'Dizajn testova';
$string['module_document'] = 'Dokumentacija testiranja';
$string['module_jest'] = 'Jedinično testiranje JavaScripta';
$string['module_load'] = 'Testiranje opterećenja';
$string['module_web'] = 'Testiranje veb aplikacija';
$string['notyet'] = 'Interaktivna vežba stiže u verziji {$a}.';
$string['pluginname'] = 'TestLab';
$string['preset_api_auth'] = 'Beleške: prijava, uloge i ograničenje broja zahteva';
$string['preset_api_books'] = 'Biblioteka: API za knjige';
$string['preset_api_contract'] = 'Prodavnica: ugovor odgovora';
$string['preset_coverage_branches'] = 'Školska ocena: pokrivenost grana';
$string['preset_coverage_branches_spec'] = 'Izaberi najviše 4 test slučaja kojima svaka odluka programa bar jednom bude i tačna i netačna.';
$string['preset_coverage_conditions'] = 'Kredit: pokrivenost uslova';
$string['preset_coverage_conditions_spec'] = 'Izaberi najviše 4 test slučaja u kojima je svaki prost uslov i tačan i netačan. Uslov koji se ne izračunava se ne računa.';
$string['preset_coverage_defuse'] = 'Štednja: tok podataka';
$string['preset_coverage_defuse_spec'] = 'Izaberi najviše 4 test slučaja tako da se svaka postavljena vrednost upotrebi svuda gde je to moguće.';
$string['preset_coverage_paths'] = 'Cena sa dostavom: pokrivenost putanja';
$string['preset_coverage_paths_spec'] = 'Izaberi najviše 4 test slučaja koji prolaze svaku putanju kroz program.';
$string['preset_design_bva'] = 'Cena karte po uzrastu';
$string['preset_design_bva_spec'] = 'Karta je besplatna za decu mlađu od 7 godina, 150 za uzrast od 7 do 18, 300 od 19 do 64, a 200 od 65 godina. Uzrast je od 0 do 120. Pronađi klase ekvivalencije i testiraj njihove granice.';
$string['preset_design_discount'] = 'Popust na račun';
$string['preset_design_discount_spec'] = 'Mlađi od 18 godina plaćaju 90% računa. Ostali plaćaju 85% računa od 1000 i više, a ispod toga ceo račun. Iznosi su celi brojevi. Napiši test slučajeve koji program razlikuju od njegovih pokvarenih verzija.';
$string['preset_design_find'] = 'Pronađi grešku: cena dostave';
$string['preset_design_find_spec'] = 'Dostava je besplatna za porudžbine od 3000 i više do 10 km. Inače košta 200, a svaki kilometar preko 5 dodaje 30. Skriveno je nekoliko pokvarenih verzija programa: tvoji test slučajevi treba da ih otkriju.';
$string['preset_design_graph'] = 'Prijava: uzročno-posledični graf';
$string['preset_design_graph_spec'] = 'Korisnik sa zaključanim nalogom vidi poruku o zaključanom nalogu. Korisnik čiji nalog nije zaključan prijavljuje se kada je korisničko ime poznato i lozinka tačna, a inače vidi poruku o pogrešnim podacima.';
$string['preset_design_pairwise'] = 'Parovi podešavanja veb prodavnice';
$string['preset_design_pairwise_spec'] = 'Veb prodavnica mora da radi sa svakim uređajem, vezom, jezikom i načinom plaćanja. Testiranje svih 36 kombinacija je previše: izaberi najviše 10 test slučajeva koji koriste svaki par vrednosti.';
$string['preset_design_table'] = 'Popusti u prodavnici: tabela odlučivanja';
$string['preset_design_table_spec'] = 'Član kluba ili kupac sa kuponom dobija 10% popusta. Porudžbina od 5000 i više dostavlja se besplatno. Član kluba sa porudžbinom od 5000 i više dobija i poklon. Napiši pravila; crtica znači da uslov nije bitan.';
$string['preset_jest_cart'] = 'Korpa za kupovinu';
$string['preset_jest_mock'] = 'Podsetnik uz zamenjen server pošte';
$string['preset_load_db'] = 'Katalog: baza, indeks i konekcije';
$string['preset_load_lock'] = 'Karte: keš i zaključavanje koje ograničava kupovinu';
$string['preset_load_shop'] = 'Prodavnica: niti, red i granica gužve';
$string['preset_web_login'] = 'Portal: obrazac za prijavu i zaštićena stranica';
$string['preset_web_todo'] = 'Zadaci: lista, brojač i filter';
$string['preset_web_wait'] = 'Profil: čekanje na sporo čuvanje';
$string['privacy:metadata'] = 'TestLab filter ne čuva lične podatke.';
$string['readonlyfile'] = '(samo za čitanje)';
$string['reason_coverage'] = 'Bez bodova: testovi ne pokrivaju dovoljno grana koda.';
$string['reason_equivalent'] = 'Bez bodova: neki test pada na drugoj ispravnoj implementaciji. Testiraj šta kod radi, a ne kako je napisan.';
$string['reason_error'] = 'Bez bodova: neka datoteka nije mogla da se pokrene.';
$string['reason_failing'] = 'Bez bodova: svaki test mora da prođe na ispravnom kodu.';
$string['reason_noassert'] = 'Bez bodova: svaki test mora nešto da proveri pomoću expect().';
$string['reason_notests'] = 'Bez bodova: nema nijednog testa.';
$string['reason_only'] = 'Bez bodova: test.only i describe.only nisu dozvoljeni.';
$string['reason_setup'] = 'Zadatak nije ispravno podešen: javi nastavniku.';
$string['reason_skip'] = 'Bez bodova: preskočeni testovi nisu dozvoljeni.';
$string['reason_timeout'] = 'Bez bodova: testovi se na ispravnom kodu nisu završili na vreme.';
$string['reset'] = 'Vrati na početak';
$string['result_coverage'] = 'Pokrivenost koda';
$string['result_coverage_branches'] = 'Grane';
$string['result_coverage_file'] = 'Datoteka';
$string['result_coverage_lines'] = 'Nepokriveni redovi';
$string['result_coverage_statements'] = 'Naredbe';
$string['result_errors'] = 'Datoteke koje nisu mogle da se pokrenu';
$string['result_expected'] = 'Očekivano';
$string['result_failed'] = 'pao';
$string['result_killed'] = 'Ubijeno mutanata: {killed} od {mutants}; za pun broj bodova potrebno je {needed}.';
$string['result_logs'] = 'Konzola';
$string['result_mutant_killed'] = 'Mutant {n}: ubijen';
$string['result_mutant_survived'] = 'Mutant {n}: preživeo';
$string['result_noassertion'] = '(ništa ne proverava)';
$string['result_passed'] = 'prošao';
$string['result_received'] = 'Dobijeno';
$string['result_skipped'] = 'preskočen';
$string['result_summary'] = 'Prošlo: {passed}, palo: {failed}, preskočeno: {skipped}';
$string['result_timeout'] = 'Testovi se nisu završili na vreme. Postoji li beskonačna petlja?';
$string['run'] = 'Pokreni testove';
$string['section_inputs'] = 'Ulazi';
$string['section_program'] = 'Program koji se testira';
$string['section_task'] = 'Zadatak';
$string['try_body'] = 'Telo (JSON)';
$string['try_clear'] = 'Nova sesija';
$string['try_headers'] = 'Zaglavlja (jedno po redu, Ime: vrednost)';
$string['try_hint'] = 'Zahtevi sesije šalju se redom novom servisu, kao što bi ih poslao test. Token iz odgovora na prijavu se pamti i može se koristiti u zaglavljima kao {$a}.';
$string['try_method'] = 'Metod';
$string['try_send'] = 'Pošalji';
$string['try_title'] = 'Isprobaj zahtev';
$string['try_url'] = 'Adresa';
$string['watch'] = 'Pokreni ponovo posle svake izmene';
$string['web_act_check'] = 'označi';
$string['web_act_click'] = 'klik';
$string['web_act_fill'] = 'upiši';
$string['web_act_goto'] = 'idi na adresu';
$string['web_act_press'] = 'pritisni taster';
$string['web_act_select'] = 'izaberi stavku';
$string['web_act_uncheck'] = 'skini oznaku';
$string['web_action'] = 'Radnja';
$string['web_add'] = 'Uradi korak';
$string['web_code'] = 'Koraci kao test:';
$string['web_hint'] = 'Radi korake ručno: svaki se izvodi na novoj stranici, redom, kao što bi ga uradio test, a posle njega se prikazuje stranica. Koraci se zapisuju i kao test koji možeš da kopiraš. Za ulogu napiši uloga: naziv, na primer button: Log in.';
$string['web_kind'] = 'Vrsta lokatora';
$string['web_kind_css'] = 'CSS selektor';
$string['web_kind_label'] = 'labela';
$string['web_kind_placeholder'] = 'tekst u polju';
$string['web_kind_role'] = 'uloga';
$string['web_kind_testid'] = 'test id';
$string['web_kind_text'] = 'tekst';
$string['web_locator'] = 'Lokator';
$string['web_start'] = 'Stranica na početku';
$string['web_title'] = 'Vodi stranicu';
$string['web_undo'] = 'Poništi poslednji korak';
$string['web_value'] = 'Vrednost';
