// Skupne sheme in pomočniki za orodja. Orodja preverjajo le obliko vhoda; poslovna pravila
// (največ kosov in dni, prekrivanje terminov, začetek v preteklosti) preveri backend (ADR-0002).
import { z } from 'zod';
import { ApiNapaka } from '../apiOdjemalec.js';

// Termini so celi dnevi v obliki YYYY-MM-DD (ADR-0013).
export const datumShema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum mora biti v obliki LLLL-MM-DD.')
  .refine((d) => {
    const datum = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(datum.getTime()) && datum.toISOString().startsWith(d);
  }, 'Datum ne obstaja.');

export const idShema = (opis) => z.number().int().positive().describe(opis);

// Preveri, da »do« ni pred »od«; uporabi v superRefine sheme, ki ima obe polji.
export function preveriVrstniRed(o, ctx) {
  if (o.od && o.do && o.do < o.od) {
    ctx.addIssue({ code: 'custom', path: ['do'], message: 'Datum »do« ne sme biti pred »od«.' });
  }
}

// Uspešen rezultat orodja: JSON, ki ga agent prebere.
export function rezultat(podatki) {
  return { content: [{ type: 'text', text: JSON.stringify(podatki, null, 2) }] };
}

// Napako backenda vrne agentu kot rezultat z isError, da vidi sporočilo in lahko ukrepa
// (npr. izbere drug kos). Druge napake (backend nedosegljiv) vrže naprej.
export function obravnavajNapako(napaka) {
  if (napaka instanceof ApiNapaka) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Napaka ${napaka.status}: ${napaka.message}` }],
    };
  }
  throw napaka;
}

// Kos opreme v obliki za agenta – brez časovnih žigov in notranjih id-jev kategorije.
export function predstaviKos(kos) {
  return {
    id: kos.id,
    inventarnaStevilka: kos.inventarnaStevilka,
    naziv: kos.naziv,
    opis: kos.opis,
    kategorija: kos.kategorija?.naziv,
    status: kos.status,
    trenutnoStanje: kos.trenutnoStanje,
  };
}
