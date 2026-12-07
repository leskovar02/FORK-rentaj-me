# MCP strežnik Rentaj.me

MCP strežnik, prek katerega kodirni agent (npr. Claude Code) uporablja aplikacijo Rentaj.me:
išče opremo, preverja zasedenost, oddaja in prekliče rezervacije ter bere podatkovni model.
Napisan je z uradnim [TypeScript/JavaScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
(`@modelcontextprotocol/sdk`) in teče lokalno prek **stdio**.

Strežnik ne dostopa do baze. Vse gre prek obstoječega REST API backenda, zato veljajo ista pravila
izposoje, preverjanja vlog in transakcije kot v spletni aplikaciji (ADR-0002, ADR-0006).

```
Claude Code ──stdio (MCP)──▶ mcp-server ──HTTP + piškotek »zeton«──▶ backend /api ──▶ PostgreSQL
```

## Poverilnice: ločen račun za agenta

Strežnik se prijavi prek obstoječe prijave (`POST /api/auth/prijava`) z **ločenim uporabniškim
računom z vlogo ASISTENT**. Ta vloga sme rezervirati, ne more pa spreminjati opreme, odobravati
rezervacij ali upravljati uporabnikov. JWT iz piškotka hrani v pomnilniku. Ko žeton poteče
(odgovor 401), se samodejno znova prijavi.

Računa in gesla **ni v repozitoriju** (tudi ne v `seed.js`). Za vsako okolje ga ustvari administrator:

1. Prijavi se kot administrator (lokalno `admin@rentaj.test` / `admin123`) in na strani
   **Uporabniki** dodaj uporabnika `MCP Agent`, e-pošta `agent@rentaj.test`, vloga **Asistent**,
   z močnim geslom.
2. Poverilnice shrani v uporabniške okoljske spremenljivke (Windows, PowerShell):

   ```powershell
   [Environment]::SetEnvironmentVariable('RENTAJ_API_URL', 'http://localhost:3000/api', 'User')
   [Environment]::SetEnvironmentVariable('RENTAJ_AGENT_EMAIL', 'agent@rentaj.test', 'User')
   [Environment]::SetEnvironmentVariable('RENTAJ_AGENT_GESLO', '<geslo>', 'User')
   ```

   Na Linuxu ali macOS jih izvozi v profilu lupine (`export RENTAJ_AGENT_GESLO=...`).
3. Znova zaženi VS Code oziroma terminal, da se spremenljivke naložijo.

| Spremenljivka | Obvezna | Opis |
|---|---|---|
| `RENTAJ_API_URL` | da* | Naslov API, npr. `http://localhost:3000/api` ali produkcijski URL. *V `.mcp.json` je privzeta vrednost lokalni backend. |
| `RENTAJ_AGENT_EMAIL` | da | E-pošta agentovega računa |
| `RENTAJ_AGENT_GESLO` | da | Geslo agentovega računa |

Če kakšna manjka ali je napačna, se strežnik ne zažene in na stderr izpiše, katera spremenljivka
je problematična (gesla nikoli ne izpiše).

## Zagon

Pogoj: Node 24 in delujoč backend (`docker compose up -d` v korenu projekta).

```bash
cd mcp-server
npm install
npm start          # strežnik čaka na sporočila MCP na stdin; to običajno naredi agent sam
```

### Ročni preizkus z MCP Inspector

[MCP Inspector](https://github.com/modelcontextprotocol/inspector) je grafični odjemalec v
brskalniku. Strežnik zažene sam in omogoča ročno klicanje orodij in branje virov. Strežniku ne
posreduje tvojih okoljskih spremenljivk, ampak le osnovne (npr. `PATH`), zato jih podaj z `-e`.
V novejših različicah (v2) je seja s strežnikom iz ukazne vrstice »Read-only session« in
spremenljivk v vmesniku ni mogoče vpisati.

Ukaz zaženi v mapi `mcp-server/`. Zapis spremenljivk je odvisen od terminala:

**PowerShell**

```powershell
npx @modelcontextprotocol/inspector -e "RENTAJ_API_URL=$env:RENTAJ_API_URL" -e "RENTAJ_AGENT_EMAIL=$env:RENTAJ_AGENT_EMAIL" -e "RENTAJ_AGENT_GESLO=$env:RENTAJ_AGENT_GESLO" node src/index.js
```

**Command Prompt (cmd)**

```cmd
npx @modelcontextprotocol/inspector -e RENTAJ_API_URL=%RENTAJ_API_URL% -e RENTAJ_AGENT_EMAIL=%RENTAJ_AGENT_EMAIL% -e RENTAJ_AGENT_GESLO=%RENTAJ_AGENT_GESLO% node src/index.js
```

**Git Bash, Linux, macOS**

```bash
npx @modelcontextprotocol/inspector -e RENTAJ_API_URL="$RENTAJ_API_URL" -e RENTAJ_AGENT_EMAIL="$RENTAJ_AGENT_EMAIL" -e RENTAJ_AGENT_GESLO="$RENTAJ_AGENT_GESLO" node src/index.js
```

Inspector izpiše naslov `http://127.0.0.1:6274?MCP_INSPECTOR_API_TOKEN=…` in odpre brskalnik.
Strežnik mora biti v stanju **Connected**, v **Server Console** pa se izpiše »MCP strežnik
Rentaj.me teče (stdio).«. Orodja kličeš pod **Tools**, vire bereš pod **Resources**.
`oddaj_rezervacijo` in `preklici_rezervacijo` zares spremenita bazo.

Pogoste težave:

| Napaka | Vzrok in rešitev |
|---|---|
| `Manjkajoče ali napačne okoljske spremenljivke` in pod njo `RENTAJ_API_URL mora biti URL` | Spremenljivke niso podane z `-e` ali pa so prazne. Če je bil terminal odprt, preden si jih nastavila, odpri novega. Če ukaz zapis `$env:…` posreduje dobesedno, si v cmd ali Git Bash, ne v PowerShell; uporabi ukaz za svoj terminal. |
| `Cannot find module 'C:\Users\…\src\index.js'` | Ukaz ni zagnan v mapi `mcp-server/`. Najprej `cd` vanjo ali podaj absolutno pot do `src/index.js`. |
| `PORT IS IN USE at http://127.0.0.1:6274` | Prejšnji Inspector še teče. V njegovem terminalu pritisni `Ctrl+C`. |
| `Prijava agenta ni uspela` (ob prvem klicu orodja ali vira) | Strežnik se v backend prijavi šele ob prvi zahtevi. Geslo je napačno, račun ne obstaja ali je deaktiviran; preveri ga na strani Uporabniki. Če piše `fetch failed`, backend ne teče (`docker compose up -d`). |

V cmd lahko geslo s posebnimi znaki (`&`, `^`, `%`, `!`) pokvari ukaz; takrat uporabi PowerShell.
Pri `-e` je geslo med delovanjem Inspectorja vidno v seznamu procesov tvojega računalnika.

### Konfiguracija agenta

Strežnik je registriran v korenskem [`.mcp.json`](../.mcp.json). Geslo ni zapisano v datoteki, ampak
se nanj sklicuje okoljska spremenljivka:

```json
"rentaj": {
  "type": "stdio",
  "command": "node",
  "args": ["mcp-server/src/index.js"],
  "env": {
    "RENTAJ_API_URL": "${RENTAJ_API_URL:-http://localhost:3000/api}",
    "RENTAJ_AGENT_EMAIL": "${RENTAJ_AGENT_EMAIL}",
    "RENTAJ_AGENT_GESLO": "${RENTAJ_AGENT_GESLO}"
  }
}
```

Ob prvem zagonu Claude Code v korenu projekta vpraša, ali zaupa novemu strežniku `rentaj`. Odobri
ga, nato z ukazom `/mcp` preveri, da je strežnik **connected**.

## Orodja

Vsako orodje ima opis za agenta, zod shemo argumentov (SDK iz nje naredi JSON Schema in vhod
preveri, preden pokliče backend) in MCP oznake (`readOnlyHint`, `destructiveHint`). Orodja
preverjajo le obliko vhoda. Poslovna pravila preveri backend, njegovo sporočilo (npr. »Kos je
zaseden od 14. 12. do 16. 12.«) pa agent dobi kot rezultat z `isError`.

| Orodje | Vrsta | Argumenti | Kaj naredi | Backend |
|---|---|---|---|---|
| `poisci_opremo` | branje | `iskanje?`, `kategorija?`, `od?`, `do?` | Katalog s filtri po besedilu in kategoriji. Z obdobjem vrne le kose, ki so `NA_VOLJO` in v obdobju niso rezervirani. | `GET /oprema`, `GET /oprema/:id/zasedenost` |
| `preveri_zasedenost` | branje | `kosId`, `od`, `do` | Zasedena obdobja kosa in ali je prost (največ 366 dni). | `GET /oprema/:id`, `GET /oprema/:id/zasedenost` |
| `moje_rezervacije` | branje | `samoAktivne?` | Agentove rezervacije in pravila vloge (`maxKosov`, `maxDni`, `aktivnihKosov`). | `GET /rezervacije/moje`, `GET /pravila/moje` |
| `oddaj_rezervacijo` | **pisanje** | `kosi[]`, `od`, `do`, `namen` | Odda rezervacijo (status ODDANA, čaka na tehnika). | `POST /rezervacije` |
| `preklici_rezervacijo` | **pisanje** | `rezervacijaId` | Prekliče oddano rezervacijo (ODDANA → PREKLICANA). | `PATCH /rezervacije/:id/preklic` |

Validacija vhoda (primeri, ki jih strežnik zavrne brez klica backenda):

- datum, ki ni v obliki `LLLL-MM-DD` ali ne obstaja (`2026-02-30`),
- `do` pred `od` ali le eden od datumov pri `poisci_opremo`,
- prazen seznam kosov, id, ki ni pozitivno celo število, in prazen namen.

## Viri

| URI | Vrsta | Vsebina |
|---|---|---|
| `rentaj://podatkovni-model` | `text/markdown` | Celoten [`docs/03-podatkovni-model.md`](../docs/03-podatkovni-model.md): entitete, naštevni tipi, življenjski cikel rezervacije, termini in ključna pravila. Dokument se prebere ob vsakem branju vira, zato v kodi ni kopije. |
| `rentaj://pravila-in-kategorije` | `application/json` | Sprotna pravila izposoje za agentov račun in seznam kategorij iz API. |

## Primer uporabe z agentom

Naloga, dana Claude Code v korenu projekta (strežnik `rentaj` je povezan):

> Prek MCP strežnika `rentaj` poišči prost osciloskop ali multimeter za 14.–16. 12. 2026,
> ga rezerviraj z namenom »Laboratorijske vaje« in mi pokaži moje aktivne rezervacije.

Agent je nalogo opravil z enim branjem vira in tremi klici orodij:

1. **Vir `rentaj://pravila-in-kategorije`**: pravila ASISTENT (`maxKosov: 20`, `maxDni: 7`,
   `aktivnihKosov: 0`) in kategorija »Merilni instrumenti«, kamor sodijo osciloskopi in multimetri.
2. **`poisci_opremo`** `{ "kategorija": "merilni", "od": "2026-12-14", "do": "2026-12-16" }`:

   ```json
   { "steviloKosov": 2, "kosi": [
       { "id": 5, "inventarnaStevilka": "INV-0005", "naziv": "Digitalni multimeter Fluke 117", "status": "NA_VOLJO" },
       { "id": 6, "inventarnaStevilka": "INV-0006", "naziv": "Osciloskop Rigol DS1054Z", "status": "NA_VOLJO" } ] }
   ```

3. **`oddaj_rezervacijo`** `{ "kosi": [6], "od": "2026-12-14", "do": "2026-12-16", "namen": "Laboratorijske vaje" }`:

   ```json
   { "sporocilo": "Rezervacija je oddana in čaka na odobritev tehnika.",
     "rezervacija": { "id": 3, "status": "ODDANA", "od": "2026-12-14", "do": "2026-12-16",
                      "kosi": [{ "id": 6, "naziv": "Osciloskop Rigol DS1054Z" }] } }
   ```

4. **`moje_rezervacije`** `{ "samoAktivne": true }` je vrnil rezervacijo #3 (ODDANA) in
   `aktivnihKosov: 1`.

Če agent isti kos poskusi rezervirati še enkrat, backend to zavrne, agent pa dobi razlog:

```
Napaka 409: Osciloskop Rigol DS1054Z (INV-0006) je zaseden od 14. 12. do 16. 12.
```

Rezervacija se v aplikaciji prikaže tehniku med oddanimi rezervacijami, kjer jo lahko odobri ali
zavrne kot vsako drugo.

## Razvoj

| Namen | Ukaz |
|---|---|
| Lint | `npm run lint` |
| Preverjanje oblike | `npm run format:check` |
| Testi | `npm test` |

Testi (Vitest) backenda ne potrebujejo. Odjemalca API preverjajo z mockanim `fetch`, orodja in vire
pa prek pravega protokola MCP (`InMemoryTransport` + `Client`) z mockanim odjemalcem API. Tako je
preverjena tudi validacija vhoda, ki jo izvede SDK.

```
src/
  index.js          # zagon (stdio); diagnostika samo na stderr, ker stdout pripada protokolu
  streznik.js       # sestavi McpServer z orodji in viri
  nastavitve.js     # branje in preverjanje okoljskih spremenljivk
  apiOdjemalec.js   # prijava, piškotek, ponovna prijava ob 401, napake backenda
  orodja/           # en modul na orodje (ime, nastavitve, izvedi) + skupno.js
  viri/index.js     # vira
tests/
```

Novo orodje dodaš kot modul v `src/orodja/` (izvozi `ime`, `nastavitve`, `izvedi`), ga vpišeš v
`src/orodja/index.js` in dodaš test v `tests/orodja.test.js`.
