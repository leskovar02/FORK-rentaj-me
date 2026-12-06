# Specifikacija 002: Dolgoročna izposoja

- **Uporabniška zgodba:** US-12 (`docs/05-uporabniske-zgodbe.md`)
- **Funkcionalnost:** F8 – Dolgoročna izposoja za profesorje (`docs/02-funkcionalnosti-in-obseg.md`)
- **Stanje:** izvedeno

## Problem

Profesor potrebuje opremo za celoten semester, standardna izposoja pa je omejena na 7 dni.
Backend dolgoročno izposojo že podpira (polje `dolgorocna`, pravilo `maxDniDolgorocno`, 403 za
druge vloge, `GET /api/pravila/moje` vrne `dolgorocna` in `maxDniDolgorocno`), v obrazcu pa
možnosti ni, zato je profesor ne more uporabiti (`docs/07-pregled-projekta.md`, F8). Dolgoročne
rezervacije tudi niso nikjer označene.

## Uporabniki

Profesor (vloga `PROFESOR`) dolgoročno izposojo odda; tehnik jo vidi označeno na svojih
seznamih. Študent in asistent možnosti ne vidita.

## Zahteve

1. Profesor v obrazcu za rezervacijo vidi stikalo »Dolgoročna izposoja«; drugi ga ne vidijo.
2. Ob vklopljenem stikalu velja meja `maxDniDolgorocno`, sicer `maxDni`. Obrazec mejo prikaže,
   odloči pa API.
3. Za dolgoročno rezervacijo veljajo ista preverjanja kot za standardno: prekrivanje, omejitev
   kosov, odobritev tehnika.
4. Dolgoročna rezervacija je na *Moje izposoje* in na seznamih tehnika označena z oznako
   »Dolgoročna«.

## Sprejemni kriteriji

### API (`POST /api/rezervacije`, seznami rezervacij)

| # | Primer | Pričakovan odgovor |
|---|---|---|
| A1 | Študent ali asistent z `dolgorocna: true` | `403`, nič se ne shrani (že pokrito) |
| A2 | Profesor, dolgoročno, 180 dni | `201`, `dolgorocna: true` (že pokrito) |
| A3 | Profesor, dolgoročno, 181 dni | `400` »Najdaljši čas dolgoročne izposoje je 180 dni« (že pokrito) |
| A4 | Profesor, dolgoročno, kos zaseden v delu termina | `409` z navedenim kosom in terminom |
| A5 | Profesor, dolgoročno, aktivni + novi kosi > 20 | `400` z omejitvijo kosov |
| A6 | `GET /api/rezervacije/moje` in `GET /api/rezervacije?status=ODDANA` | rezervacija vsebuje `dolgorocna` |
| A7 | Dolgoročna rezervacija po oddaji | status `ODDANA` (čaka na odobritev tehnika) |

### Vmesnik

| # | Kriterij |
|---|---|
| V1 | Profesor v obrazcu vidi stikalo »Dolgoročna izposoja« (`role="switch"`), študent in asistent ne. |
| V2 | Izklopljeno: trajanje »(največ 7)«, namig »7 dni«. Vklopljeno: »(največ 180)« in brez opozorila o predolgem terminu za 30 dni. |
| V3 | Oddaja z vklopljenim stikalom pošlje `dolgorocna: true`; brez stikala telo zahtevka ostane `{ kosi, od, do, namen }`. |
| V4 | `400` iz API (npr. 181 dni) se prikaže nad gumbom. |
| V5 | *Moje izposoje*, *Nadzorna plošča* (oddane), *Odobrene*, *Izdano* in *Zamujene* pri rezervaciji z `dolgorocna: true` prikažejo značko »Dolgoročna«; pri standardni je ni. |

## Izven obsega

- Spremembe podatkovnega modela, migracij ali pravil (`maxDniDolgorocno` že obstaja).
- Urejanje pravil s strani administratorja (US-17).
- Daljši prikaz koledarja (več mesecev hkrati) za izbiro dolgega termina.
