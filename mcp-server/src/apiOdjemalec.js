// Odjemalec REST API Rentaj.me. Prijavi se prek obstoječe prijave (POST /auth/prijava) in
// hrani JWT iz piškotka »zeton« (ADR-0008). Ker strežnik ni brskalnik, piškotek pošilja ročno.
// Žeton po 8 urah poteče, zato ob 401 enkrat ponovi prijavo in zahtevo.

const IME_PISKOTKA = 'zeton';

// Napaka backenda s statusom in sporočilom ({ sporocilo }), ki ga agent lahko prikaže.
export class ApiNapaka extends Error {
  constructor(status, sporocilo) {
    super(sporocilo);
    this.name = 'ApiNapaka';
    this.status = status;
  }
}

async function preberiTelo(odgovor) {
  if (odgovor.status === 204) return null;
  const besedilo = await odgovor.text();
  try {
    return besedilo ? JSON.parse(besedilo) : null;
  } catch {
    return besedilo;
  }
}

function napakaIzOdgovora(odgovor, telo) {
  const sporocilo = telo?.sporocilo ?? `Backend je vrnil napako ${odgovor.status}.`;
  return new ApiNapaka(odgovor.status, sporocilo);
}

export function ustvariApiOdjemalca({ apiUrl, email, geslo, fetch = globalThis.fetch }) {
  let piskotek = null;

  async function prijava() {
    const odgovor = await fetch(`${apiUrl}/auth/prijava`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, geslo }),
    });
    const telo = await preberiTelo(odgovor);
    if (!odgovor.ok) {
      throw new ApiNapaka(
        odgovor.status,
        `Prijava agenta ni uspela: ${telo?.sporocilo ?? odgovor.status}`,
      );
    }
    const zeton = odgovor.headers
      .getSetCookie()
      .map((p) => p.split(';')[0])
      .find((p) => p.startsWith(`${IME_PISKOTKA}=`));
    if (!zeton) throw new ApiNapaka(500, 'Backend ob prijavi ni vrnil piškotka z žetonom.');
    piskotek = zeton;
  }

  async function poslji(metoda, pot, telo) {
    const glave = { Cookie: piskotek };
    if (telo !== undefined) glave['Content-Type'] = 'application/json';
    return fetch(`${apiUrl}${pot}`, {
      method: metoda,
      headers: glave,
      body: telo === undefined ? undefined : JSON.stringify(telo),
    });
  }

  // Vrne razčlenjeno telo odgovora ali vrže ApiNapaka.
  async function zahteva(metoda, pot, telo) {
    if (!piskotek) await prijava();
    let odgovor = await poslji(metoda, pot, telo);
    if (odgovor.status === 401) {
      await prijava();
      odgovor = await poslji(metoda, pot, telo);
    }
    const podatki = await preberiTelo(odgovor);
    if (!odgovor.ok) throw napakaIzOdgovora(odgovor, podatki);
    return podatki;
  }

  return {
    get: (pot) => zahteva('GET', pot),
    post: (pot, telo) => zahteva('POST', pot, telo),
    patch: (pot, telo) => zahteva('PATCH', pot, telo),
  };
}
