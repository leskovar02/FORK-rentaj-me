// Branje poverilnic iz okoljskih spremenljivk.
import { describe, expect, it } from 'vitest';
import { preberiNastavitve } from '../src/nastavitve.js';

const veljavno = {
  RENTAJ_API_URL: 'http://localhost:3000/api/',
  RENTAJ_AGENT_EMAIL: 'agent@rentaj.test',
  RENTAJ_AGENT_GESLO: 'skrivno',
};

describe('preberiNastavitve', () => {
  it('vrne nastavitve in URL brez končne poševnice', () => {
    expect(preberiNastavitve(veljavno)).toEqual({
      apiUrl: 'http://localhost:3000/api',
      email: 'agent@rentaj.test',
      geslo: 'skrivno',
    });
  });

  it('ob manjkajočem geslu javi, katera spremenljivka manjka', () => {
    const brezGesla = { ...veljavno, RENTAJ_AGENT_GESLO: undefined };
    expect(() => preberiNastavitve(brezGesla)).toThrow('RENTAJ_AGENT_GESLO ni nastavljeno.');
  });

  it('zavrne e-pošto, ki ni e-poštni naslov', () => {
    expect(() => preberiNastavitve({ ...veljavno, RENTAJ_AGENT_EMAIL: 'agent123' })).toThrow(
      'RENTAJ_AGENT_EMAIL mora biti e-poštni naslov',
    );
  });
});
