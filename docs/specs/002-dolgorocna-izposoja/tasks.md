# Naloge 002: Dolgoročna izposoja

Načrt: [plan.md](plan.md). Testi se napišejo pred kodo in morajo najprej pasti iz pravega razloga.

## Backend

- [x] **T1 – Testi API.** V `backend/tests/pravila.test.js` primeri A4–A7 iz spec.md.
  *Končano:* testi so zeleni brez sprememb kode – backend je US-12 že izpolnjeval (A1–A3 so
  bili pokriti že prej); testi zdaj to dokazujejo.

## Frontend (skill `nova-stran`)

- [x] **T2 – Testi.** `frontend/tests/dolgorocna.test.jsx` s primeri V1–V5.
  *Končano:* 9 od 12 testov pade, ker stikala in značke ni (testa, da študent in asistent
  stikala ne vidita, in test brez stikala sta zelena že prej).
- [x] **T3 – Značka.** `ZnackaDolgorocna` v `StatusnaZnacka.jsx`, ikona `koledar` v `Ikona.jsx`.
- [x] **T4 – Obrazec.** Stikalo (`role="switch"`) v `ObrazecRezervacije.jsx`, meja dni in namig
  po stikalu, `dolgorocna: true` v telesu le ob vklopu.
- [x] **T5 – Seznami.** Značka v `MojeIzposoje.jsx`, `PodatkiRezervacije.jsx` (oddane,
  odobrene) in skupnem `stolpecRoka` (`TehnikIzdane.jsx`, `TehnikZamujene.jsx`).
  *Končano (T3–T5):* vsi testi v `tests/dolgorocna.test.jsx` zeleni.

## Zaključek

- [x] **T6 – Dokumentacija.** F8 in US-04/5 v `docs/07-pregled-projekta.md`; komentarji na vrhu
  spremenjenih datotek; stanje v spec.md »izvedeno«.
- [x] **T7 – Preverjanje.** V `backend/` in `frontend/` zeleni `npm run lint`, `npm test`
  (celoten nabor) in Prettier za vse sledene datoteke.
- [ ] **T8 – Ročni preizkus.** Prijava kot profesor, stikalo, oddaja dolgoročne rezervacije,
  značka pri tehniku. *Izpuščeno:* Playwright MCP potrebuje Google Chrome, ki na razvojnem
  računalniku ni nameščen (kot pri 001). Vedenje pokrivajo testi V1–V5.
