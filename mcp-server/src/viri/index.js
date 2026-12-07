// Viri MCP: kontekst, ki ga agent prebere, preden uporabi orodja.
//  - rentaj://podatkovni-model: entitete, statusi in pravila izposoje iz docs/03 (en vir resnice,
//    zato se dokument bere ob vsakem branju vira in ni podvojen v kodi);
//  - rentaj://pravila-in-kategorije: sprotna pravila za agentovo vlogo in kategorije iz API.
import { readFile } from 'node:fs/promises';

const POT_MODELA = new URL('../../../docs/03-podatkovni-model.md', import.meta.url);

export const URI_MODELA = 'rentaj://podatkovni-model';
export const URI_PRAVIL = 'rentaj://pravila-in-kategorije';

export function registrirajVire(streznik, api, { potModela = POT_MODELA } = {}) {
  streznik.registerResource(
    'podatkovni-model',
    URI_MODELA,
    {
      title: 'Podatkovni model Rentaj.me',
      description:
        'Entitete (Uporabnik, Kategorija, KosOpreme, Rezervacija, PostavkaRezervacije, ' +
        'ZapisPoskodbe, PraviloIzposoje), naštevni tipi, življenjski cikel rezervacije, termini ' +
        '(celi dnevi) in ključna pravila izposoje. Preberi, preden rezerviraš ali razlagaš statuse.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        { uri: uri.href, mimeType: 'text/markdown', text: await readFile(potModela, 'utf8') },
      ],
    }),
  );

  streznik.registerResource(
    'pravila-in-kategorije',
    URI_PRAVIL,
    {
      title: 'Pravila izposoje in kategorije',
      description:
        'Sprotna pravila izposoje za agentov račun (maxKosov, maxDni, aktivnihKosov) in seznam ' +
        'kategorij opreme, ki jih lahko uporabiš v poisci_opremo.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const [pravila, kategorije] = await Promise.all([
        api.get('/pravila/moje'),
        api.get('/kategorije'),
      ]);
      const vsebina = {
        pravila,
        kategorije: kategorije.map(({ naziv, opis }) => ({ naziv, opis })),
      };
      return {
        contents: [
          { uri: uri.href, mimeType: 'application/json', text: JSON.stringify(vsebina, null, 2) },
        ],
      };
    },
  );
}
