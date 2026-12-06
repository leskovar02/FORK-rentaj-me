# Načrt 002: Dolgoročna izposoja

Specifikacija: [spec.md](spec.md). Backend je že izveden, dodani so le testi za A4–A7.
Frontend sledi skillu `nova-stran` (sprememba obrazca in seznamov).

## Pregled

| Plast | Datoteka | Sprememba |
|---|---|---|
| Testi backend | `backend/tests/pravila.test.js` | A4–A7 v `describe('… dolgoročna izposoja')` |
| Značka | `frontend/src/components/StatusnaZnacka.jsx`, `Ikona.jsx` | `ZnackaDolgorocna`, ikona `koledar` |
| Obrazec | `frontend/src/components/ObrazecRezervacije.jsx` | stikalo, meja dni po stikalu, `dolgorocna` v telesu |
| Seznami | `MojeIzposoje.jsx`, `PodatkiRezervacije.jsx`, `stolpciRezervacij.jsx`, `TehnikIzdane.jsx`, `TehnikZamujene.jsx` | značka »Dolgoročna« |
| Testi frontend | `rezervacija.test.jsx`, `mojeIzposoje.test.jsx`, `tehnikOddane.test.jsx`, `izdaja.test.jsx`, `zamujene.test.jsx` | V1–V5 |
| Dokumentacija | `docs/07-pregled-projekta.md` | F8 izvedena |

Brez sprememb sheme, migracij, odvisnosti in konfiguracije.

## Odločitve

- **Stikalo vidi, kdor ga sme uporabiti.** Obrazec ga prikaže po `pravila.dolgorocna` iz
  `GET /api/pravila/moje`, ne po vlogi na frontendu – katere vloge imajo dolgoročno izposojo,
  odloča backend (`DOLGOROCNA_VLOGE`, ADR-0002).
- **`dolgorocna` le, ko je vklopljeno.** Telo zahtevka drugih vlog se ne spremeni; backend ima
  privzeto `false`.
- **Značka je ločena od statusa.** Dolgoročnost ni status, zato je samostojna značka
  (`ton="info"`, ikona `koledar`) poleg statusne.
- **Ena komponenta za seznam tehnika.** Na karticah (oddane, odobrene) je značka v
  `PodatkiRezervacije` ob terminu; v tabelah (izdano, zamujene) je v skupnem stolpcu
  `stolpecRoka`, ki nadomesti dva enaka lokalna stolpca.
