// Orodje moje_rezervacije (branje): rezervacije agentovega računa (US-10) in pravila izposoje
// za njegovo vlogo, da agent ve, koliko kosov si še lahko izposodi.
import { z } from 'zod';

export const ime = 'moje_rezervacije';

// Statusi, ki še zasedajo opremo ali čakajo na tehnika.
const AKTIVNI_STATUSI = ['ODDANA', 'ODOBRENA', 'IZDANA'];

export const nastavitve = {
  title: 'Moje rezervacije',
  description:
    'Vrne rezervacije agentovega računa (od najnovejše) z izposojenimi kosi, statusom ' +
    '(ODDANA, ODOBRENA, IZDANA, VRNJENA, ZAVRNJENA, PREKLICANA) in zamudo ter pravila izposoje ' +
    'za njegovo vlogo: maxKosov, maxDni in aktivnihKosov (koliko kosov je že zasedenih). ' +
    'Id rezervacije uporabi v preklici_rezervacijo.',
  inputSchema: z.object({
    samoAktivne: z
      .boolean()
      .default(false)
      .describe('true: le rezervacije s statusom ODDANA, ODOBRENA ali IZDANA.'),
  }),
  annotations: { readOnlyHint: true, openWorldHint: false },
};

export async function izvedi(api, { samoAktivne }) {
  const [pravila, rezervacije] = await Promise.all([
    api.get('/pravila/moje'),
    api.get('/rezervacije/moje'),
  ]);
  const izbrane = samoAktivne
    ? rezervacije.filter((r) => AKTIVNI_STATUSI.includes(r.status))
    : rezervacije;

  return {
    pravila,
    rezervacije: izbrane.map((r) => ({
      id: r.id,
      status: r.status,
      od: r.od,
      do: r.do,
      namen: r.namen,
      zamujena: r.zamujena,
      dniZamude: r.dniZamude,
      kosi: r.kosi.map((k) => ({
        id: k.id,
        naziv: k.naziv,
        inventarnaStevilka: k.inventarnaStevilka,
      })),
    })),
  };
}
