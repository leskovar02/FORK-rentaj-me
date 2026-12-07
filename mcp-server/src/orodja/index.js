// Registracija orodij MCP. Vsak modul izvozi ime, nastavitve (opis, zod shema vhoda, oznake)
// in izvedi(api, argumenti); SDK vhod preveri s shemo, preden pokliče izvedi.
import * as poisciOpremo from './poisciOpremo.js';
import * as preveriZasedenost from './preveriZasedenost.js';
import * as mojeRezervacije from './mojeRezervacije.js';
import * as oddajRezervacijo from './oddajRezervacijo.js';
import * as prekliciRezervacijo from './prekliciRezervacijo.js';
import { obravnavajNapako, rezultat } from './skupno.js';

export const orodja = [
  poisciOpremo,
  preveriZasedenost,
  mojeRezervacije,
  oddajRezervacijo,
  prekliciRezervacijo,
];

export function registrirajOrodja(streznik, api) {
  for (const { ime, nastavitve, izvedi } of orodja) {
    streznik.registerTool(ime, nastavitve, async (argumenti) => {
      try {
        return rezultat(await izvedi(api, argumenti));
      } catch (napaka) {
        return obravnavajNapako(napaka);
      }
    });
  }
}
