// Orodje preklici_rezervacijo (pisanje): prekliče agentovo oddano rezervacijo (US-13). Status in
// lastništvo preveri backend.
import { z } from 'zod';
import { idShema } from './skupno.js';

export const ime = 'preklici_rezervacijo';

export const nastavitve = {
  title: 'Prekliči rezervacijo',
  description:
    'Prekliče rezervacijo agentovega računa, ki jo tehnik še ni obdelal (status ODDANA); ' +
    'status postane PREKLICANA in kosi se takoj sprostijo. Odobrene, izdane ali že zaključene ' +
    'rezervacije ni mogoče preklicati (napaka 409). Preklica ni mogoče razveljaviti. ' +
    'Id rezervacije dobiš z moje_rezervacije.',
  inputSchema: z.object({
    rezervacijaId: idShema('Id rezervacije (iz moje_rezervacije ali oddaj_rezervacijo).'),
  }),
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
};

export async function izvedi(api, { rezervacijaId }) {
  const r = await api.patch(`/rezervacije/${rezervacijaId}/preklic`);
  return {
    sporocilo: 'Rezervacija je preklicana.',
    rezervacija: { id: r.id, status: r.status, od: r.od, do: r.do },
  };
}
