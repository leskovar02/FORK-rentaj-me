// Orodje preveri_zasedenost (branje): obdobja, ko je kos zaseden (US-02). Backend namenoma ne
// vrne, kdo ima kos rezerviran.
import { z } from 'zod';
import { datumShema, idShema, predstaviKos, preveriVrstniRed } from './skupno.js';

export const ime = 'preveri_zasedenost';

// Enaka meja kot v backendu (GET /oprema/:id/zasedenost).
const NAJVEC_DNI = 366;
const DAN_MS = 24 * 60 * 60 * 1000;

export const nastavitve = {
  title: 'Preveri zasedenost kosa',
  description:
    'Za en kos opreme vrne obdobja (od–do, oba dneva vključena), ko je v izbranem obdobju ' +
    'rezerviran ali izposojen, in ali je v celem obdobju prost. Obdobje je lahko dolgo največ ' +
    `${NAJVEC_DNI} dni. Uporabi pred oddaj_rezervacijo, ko poznaš id kosa.`,
  inputSchema: z
    .object({
      kosId: idShema('Id kosa opreme (iz poisci_opremo).'),
      od: datumShema.describe('Začetek obdobja (LLLL-MM-DD).'),
      do: datumShema.describe('Konec obdobja (LLLL-MM-DD), vključen.'),
    })
    .superRefine((o, ctx) => {
      preveriVrstniRed(o, ctx);
      const dni = (Date.parse(o.do) - Date.parse(o.od)) / DAN_MS + 1;
      if (dni > NAJVEC_DNI) {
        ctx.addIssue({
          code: 'custom',
          path: ['do'],
          message: `Obdobje je lahko dolgo največ ${NAJVEC_DNI} dni.`,
        });
      }
    }),
  annotations: { readOnlyHint: true, openWorldHint: false },
};

export async function izvedi(api, { kosId, od, do: doDne }) {
  const [kos, zasedenaObdobja] = await Promise.all([
    api.get(`/oprema/${kosId}`),
    api.get(`/oprema/${kosId}/zasedenost?od=${od}&do=${doDne}`),
  ]);
  return {
    kos: predstaviKos(kos),
    obdobje: { od, do: doDne },
    prost: kos.status === 'NA_VOLJO' && zasedenaObdobja.length === 0,
    zasedenaObdobja,
  };
}
