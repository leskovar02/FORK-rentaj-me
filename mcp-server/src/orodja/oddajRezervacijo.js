// Orodje oddaj_rezervacijo (pisanje): odda rezervacijo enega ali več kosov (US-03). Pravila
// izposoje in prekrivanje terminov preveri backend v transakciji (ADR-0006).
import { z } from 'zod';
import { datumShema, idShema, preveriVrstniRed } from './skupno.js';

export const ime = 'oddaj_rezervacijo';

export const nastavitve = {
  title: 'Oddaj rezervacijo',
  description:
    'Odda novo rezervacijo opreme v imenu agentovega računa. Rezervacija dobi status ODDANA in ' +
    'čaka na odobritev tehnika. Backend zavrne rezervacijo, če je kos v obdobju zaseden ali ni ' +
    'na voljo, če je začetek v preteklosti ali če bi presegla pravila vloge (največ kosov in ' +
    'dni – glej moje_rezervacije); sporočilo napake pove razlog. Pred oddajo preveri ' +
    'razpoložljivost s poisci_opremo ali preveri_zasedenost.',
  inputSchema: z
    .object({
      kosi: z
        .array(idShema('Id kosa opreme.'))
        .min(1, 'Izberi vsaj en kos.')
        .describe('Id-ji kosov, ki jih rezerviraš (iz poisci_opremo).'),
      od: datumShema.describe('Prvi dan izposoje (LLLL-MM-DD), ne v preteklosti.'),
      do: datumShema.describe('Zadnji dan izposoje (LLLL-MM-DD), vključen.'),
      namen: z
        .string()
        .trim()
        .min(1, 'Vnesi namen izposoje.')
        .max(500)
        .describe('Kratek namen izposoje, npr. "Laboratorijske vaje iz elektronike".'),
    })
    .superRefine(preveriVrstniRed),
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
};

export async function izvedi(api, { kosi, od, do: doDne, namen }) {
  const r = await api.post('/rezervacije', { kosi, od, do: doDne, namen });
  return {
    sporocilo: 'Rezervacija je oddana in čaka na odobritev tehnika.',
    rezervacija: {
      id: r.id,
      status: r.status,
      od: r.od,
      do: r.do,
      namen: r.namen,
      kosi: r.kosi.map((k) => ({
        id: k.id,
        naziv: k.naziv,
        inventarnaStevilka: k.inventarnaStevilka,
      })),
    },
  };
}
