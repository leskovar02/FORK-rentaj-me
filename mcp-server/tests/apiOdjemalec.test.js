// Odjemalec API: prijava s piškotkom, ponovna prijava ob 401 in prevod napak backenda.
import { describe, expect, it, vi } from 'vitest';
import { ApiNapaka, ustvariApiOdjemalca } from '../src/apiOdjemalec.js';

function odgovor(status, telo, glave = {}) {
  return new Response(telo === undefined ? null : JSON.stringify(telo), {
    status,
    headers: { 'Content-Type': 'application/json', ...glave },
  });
}

const uspesnaPrijava = (zeton = 'abc') =>
  odgovor(200, { id: 1 }, { 'Set-Cookie': `zeton=${zeton}; Path=/; HttpOnly` });

function odjemalec(fetch) {
  return ustvariApiOdjemalca({
    apiUrl: 'http://api.test/api',
    email: 'agent@rentaj.test',
    geslo: 'skrivno',
    fetch,
  });
}

describe('apiOdjemalec', () => {
  it('se pred prvo zahtevo prijavi in pošlje piškotek z žetonom', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(uspesnaPrijava())
      .mockResolvedValueOnce(odgovor(200, [{ id: 7 }]));

    const podatki = await odjemalec(fetch).get('/oprema');

    expect(podatki).toEqual([{ id: 7 }]);
    expect(fetch.mock.calls[0][0]).toBe('http://api.test/api/auth/prijava');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      email: 'agent@rentaj.test',
      geslo: 'skrivno',
    });
    expect(fetch.mock.calls[1][0]).toBe('http://api.test/api/oprema');
    expect(fetch.mock.calls[1][1].headers.Cookie).toBe('zeton=abc');
  });

  it('pri naslednjih zahtevah ne ponavlja prijave', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(uspesnaPrijava())
      .mockImplementation(async () => odgovor(200, []));
    const api = odjemalec(fetch);

    await api.get('/oprema');
    await api.get('/kategorije');

    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('ob poteklem žetonu (401) se znova prijavi in ponovi zahtevo', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(uspesnaPrijava('star'))
      .mockResolvedValueOnce(odgovor(401, { sporocilo: 'Seja je potekla.' }))
      .mockResolvedValueOnce(uspesnaPrijava('nov'))
      .mockResolvedValueOnce(odgovor(201, { id: 3 }));

    const podatki = await odjemalec(fetch).post('/rezervacije', { a: 1 });

    expect(podatki).toEqual({ id: 3 });
    expect(fetch.mock.calls[3][1].headers.Cookie).toBe('zeton=nov');
    expect(fetch.mock.calls[3][1].body).toBe('{"a":1}');
  });

  it('napako backenda vrže kot ApiNapaka s sporočilom in statusom', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(uspesnaPrijava())
      .mockResolvedValueOnce(odgovor(409, { sporocilo: 'Kos je v tem terminu zaseden.' }));

    const napaka = await odjemalec(fetch)
      .post('/rezervacije', {})
      .catch((n) => n);

    expect(napaka).toBeInstanceOf(ApiNapaka);
    expect(napaka.status).toBe(409);
    expect(napaka.message).toBe('Kos je v tem terminu zaseden.');
  });

  it('ob napačnih poverilnicah javi, da prijava agenta ni uspela', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(odgovor(401, { sporocilo: 'Napačen e-poštni naslov ali geslo' }));

    await expect(odjemalec(fetch).get('/oprema')).rejects.toThrow(
      'Prijava agenta ni uspela: Napačen e-poštni naslov ali geslo',
    );
  });
});
