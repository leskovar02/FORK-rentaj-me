// Orodje poisci_opremo (branje): katalog opreme (US-02) s filtri; ob podanem obdobju vrne le
// kose, ki so takrat prosti za izposojo.
import { z } from 'zod';
import { datumShema, predstaviKos, preveriVrstniRed } from './skupno.js';

export const ime = 'poisci_opremo';

export const nastavitve = {
  title: 'Poišči opremo',
  description:
    'Poišče kose opreme v katalogu Rentaj.me. Brez argumentov vrne ves katalog (razen umaknjenih ' +
    'kosov). Filtrira po besedilu v nazivu, opisu ali inventarni številki in po nazivu kategorije ' +
    '(oboje brez razlikovanja velikih in malih črk). Če podaš obdobje od–do, vrne le kose s ' +
    'statusom NA_VOLJO, ki v tem obdobju niso rezervirani – te lahko rezerviraš z ' +
    'oddaj_rezervacijo. Vrnjen id kosa uporabi v drugih orodjih.',
  inputSchema: z
    .object({
      iskanje: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe('Besedilo, npr. "arduino" ali "INV-0003".'),
      kategorija: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe('Del naziva kategorije, npr. "merilni".'),
      od: datumShema.optional().describe('Prvi dan izposoje (LLLL-MM-DD). Podaj skupaj z "do".'),
      do: datumShema.optional().describe('Zadnji dan izposoje (LLLL-MM-DD), vključen.'),
    })
    .superRefine((o, ctx) => {
      if (Boolean(o.od) !== Boolean(o.do)) {
        ctx.addIssue({ code: 'custom', path: ['do'], message: 'Podaj oba datuma, od in do.' });
      }
      preveriVrstniRed(o, ctx);
    }),
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const vsebuje = (vrednost, iskano) => vrednost?.toLowerCase().includes(iskano.toLowerCase());

export async function izvedi(api, { iskanje, kategorija, od, do: doDne }) {
  let kosi = await api.get('/oprema');

  if (iskanje) {
    kosi = kosi.filter((k) =>
      [k.naziv, k.opis, k.inventarnaStevilka].some((polje) => vsebuje(polje, iskanje)),
    );
  }
  if (kategorija) {
    kosi = kosi.filter((k) => vsebuje(k.kategorija?.naziv, kategorija));
  }
  if (od) {
    // Zasedenost pozna le backend; kos je prost, če v obdobju nima nobene rezervacije.
    const prosti = await Promise.all(
      kosi
        .filter((k) => k.status === 'NA_VOLJO')
        .map(async (k) => {
          const zasedenost = await api.get(`/oprema/${k.id}/zasedenost?od=${od}&do=${doDne}`);
          return zasedenost.length === 0 ? k : null;
        }),
    );
    kosi = prosti.filter(Boolean);
  }

  return { steviloKosov: kosi.length, kosi: kosi.map(predstaviKos) };
}
