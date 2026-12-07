// Orodja MCP prek pravega protokola (odjemalec ↔ strežnik v pomnilniku) z mockanim API.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiNapaka } from '../src/apiOdjemalec.js';
import { ustvariStreznik } from '../src/streznik.js';

const kategorija = (naziv) => ({ id: 1, naziv });

const katalog = [
  {
    id: 1,
    inventarnaStevilka: 'INV-0001',
    naziv: 'Arduino Uno R3',
    opis: 'S kablom USB-B',
    kategorija: kategorija('Mikrokrmilniki'),
    status: 'NA_VOLJO',
    trenutnoStanje: 'BREZHIBNO',
  },
  {
    id: 2,
    inventarnaStevilka: 'INV-0002',
    naziv: 'Arduino Uno R3',
    opis: null,
    kategorija: kategorija('Mikrokrmilniki'),
    status: 'NA_VOLJO',
    trenutnoStanje: 'BREZHIBNO',
  },
  {
    id: 6,
    inventarnaStevilka: 'INV-0006',
    naziv: 'Osciloskop Rigol DS1054Z',
    opis: 'S štirimi sondami',
    kategorija: kategorija('Merilni instrumenti'),
    status: 'NA_VOLJO',
    trenutnoStanje: 'BREZHIBNO',
  },
  {
    id: 7,
    inventarnaStevilka: 'INV-0007',
    naziv: 'Laboratorijski napajalnik',
    opis: null,
    kategorija: kategorija('Merilni instrumenti'),
    status: 'V_OKVARI',
    trenutnoStanje: 'POSKODOVANO',
  },
];

const rezervacija = (id, status) => ({
  id,
  status,
  od: '2026-12-14',
  do: '2026-12-16',
  namen: 'Vaje',
  zamujena: false,
  dniZamude: 0,
  kosi: [{ id: 6, naziv: 'Osciloskop Rigol DS1054Z', inventarnaStevilka: 'INV-0006' }],
});

let api;
let klient;

beforeEach(async () => {
  api = { get: vi.fn(), post: vi.fn(), patch: vi.fn() };
  const [transportOdjemalca, transportStreznika] = InMemoryTransport.createLinkedPair();
  await ustvariStreznik(api).connect(transportStreznika);
  klient = new Client({ name: 'test', version: '0.0.0' });
  await klient.connect(transportOdjemalca);
});

afterEach(async () => {
  await klient.close();
});

const poklici = (name, args = {}) => klient.callTool({ name, arguments: args });
const json = (rezultat) => JSON.parse(rezultat.content[0].text);
const besedilo = (rezultat) => rezultat.content[0].text;

describe('seznam orodij', () => {
  it('ponudi pet orodij z opisom in shemo vhoda', async () => {
    const { tools } = await klient.listTools();

    expect(tools.map((t) => t.name).sort()).toEqual([
      'moje_rezervacije',
      'oddaj_rezervacijo',
      'poisci_opremo',
      'preklici_rezervacijo',
      'preveri_zasedenost',
    ]);
    for (const orodje of tools) {
      expect(orodje.description.length).toBeGreaterThan(50);
      expect(orodje.inputSchema.type).toBe('object');
    }
    const oddaj = tools.find((t) => t.name === 'oddaj_rezervacijo');
    expect(oddaj.inputSchema.required).toEqual(['kosi', 'od', 'do', 'namen']);
    expect(oddaj.annotations.readOnlyHint).toBe(false);
  });
});

describe('poisci_opremo', () => {
  it('filtrira po besedilu in kategoriji brez razlikovanja velikih in malih črk', async () => {
    api.get.mockResolvedValue(katalog);

    const rezultat = json(await poklici('poisci_opremo', { iskanje: 'ARDUINO' }));
    expect(rezultat.kosi.map((k) => k.id)).toEqual([1, 2]);
    expect(rezultat.kosi[0].kategorija).toBe('Mikrokrmilniki');

    const merilni = json(await poklici('poisci_opremo', { kategorija: 'merilni' }));
    expect(merilni.kosi.map((k) => k.id)).toEqual([6, 7]);
  });

  it('ob podanem obdobju vrne le kose, ki so na voljo in niso zasedeni', async () => {
    api.get.mockImplementation(async (pot) => {
      if (pot === '/oprema') return katalog;
      if (pot.startsWith('/oprema/1/')) return [{ od: '2026-12-15', do: '2026-12-15' }];
      return [];
    });

    const rezultat = json(await poklici('poisci_opremo', { od: '2026-12-14', do: '2026-12-16' }));

    expect(rezultat.kosi.map((k) => k.id)).toEqual([2, 6]);
    expect(api.get).toHaveBeenCalledWith('/oprema/2/zasedenost?od=2026-12-14&do=2026-12-16');
    // Kos v okvari ni kandidat, zato zasedenosti zanj ne sprašuje.
    expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('/oprema/7/'));
  });

  it('zavrne obdobje z enim samim datumom', async () => {
    const rezultat = await poklici('poisci_opremo', { od: '2026-12-14' });

    expect(rezultat.isError).toBe(true);
    expect(besedilo(rezultat)).toContain('Podaj oba datuma, od in do.');
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('preveri_zasedenost', () => {
  it('vrne zasedena obdobja in ali je kos prost', async () => {
    api.get.mockImplementation(async (pot) =>
      pot === '/oprema/6' ? katalog[2] : [{ od: '2026-12-15', do: '2026-12-20' }],
    );

    const rezultat = json(
      await poklici('preveri_zasedenost', { kosId: 6, od: '2026-12-14', do: '2026-12-16' }),
    );

    expect(rezultat.prost).toBe(false);
    expect(rezultat.zasedenaObdobja).toEqual([{ od: '2026-12-15', do: '2026-12-20' }]);
    expect(rezultat.kos.naziv).toBe('Osciloskop Rigol DS1054Z');
  });

  it('zavrne datum »do« pred »od«, neobstoječ datum in predolgo obdobje', async () => {
    const obrnjeno = await poklici('preveri_zasedenost', {
      kosId: 6,
      od: '2026-12-16',
      do: '2026-12-14',
    });
    expect(besedilo(obrnjeno)).toContain('Datum »do« ne sme biti pred »od«.');

    const neobstojec = await poklici('preveri_zasedenost', {
      kosId: 6,
      od: '2026-02-30',
      do: '2026-03-02',
    });
    expect(besedilo(neobstojec)).toContain('Datum ne obstaja.');

    const predolgo = await poklici('preveri_zasedenost', {
      kosId: 6,
      od: '2026-01-01',
      do: '2027-01-02',
    });
    expect(besedilo(predolgo)).toContain('največ 366 dni');

    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('moje_rezervacije', () => {
  it('vrne pravila in z samoAktivne le rezervacije, ki še niso zaključene', async () => {
    api.get.mockImplementation(async (pot) =>
      pot === '/pravila/moje'
        ? { vloga: 'ASISTENT', maxKosov: 20, maxDni: 7, aktivnihKosov: 1 }
        : [rezervacija(5, 'ODDANA'), rezervacija(4, 'PREKLICANA')],
    );

    const vse = json(await poklici('moje_rezervacije'));
    expect(vse.rezervacije.map((r) => r.id)).toEqual([5, 4]);
    expect(vse.pravila.maxKosov).toBe(20);

    const aktivne = json(await poklici('moje_rezervacije', { samoAktivne: true }));
    expect(aktivne.rezervacije.map((r) => r.id)).toEqual([5]);
  });
});

describe('oddaj_rezervacijo', () => {
  const veljavno = { kosi: [6], od: '2026-12-14', do: '2026-12-16', namen: '  Vaje  ' };

  it('odda rezervacijo z obrezanim namenom in vrne njen id', async () => {
    api.post.mockResolvedValue(rezervacija(9, 'ODDANA'));

    const rezultat = json(await poklici('oddaj_rezervacijo', veljavno));

    expect(api.post).toHaveBeenCalledWith('/rezervacije', { ...veljavno, namen: 'Vaje' });
    expect(rezultat.rezervacija).toMatchObject({ id: 9, status: 'ODDANA' });
  });

  it('zavrne prazen seznam kosov, napačen datum in manjkajoč namen', async () => {
    const brezKosov = await poklici('oddaj_rezervacijo', { ...veljavno, kosi: [] });
    expect(besedilo(brezKosov)).toContain('Izberi vsaj en kos.');

    const napacenDatum = await poklici('oddaj_rezervacijo', { ...veljavno, od: '14.12.2026' });
    expect(besedilo(napacenDatum)).toContain('LLLL-MM-DD');

    const brezNamena = await poklici('oddaj_rezervacijo', { ...veljavno, namen: '   ' });
    expect(besedilo(brezNamena)).toContain('Vnesi namen izposoje.');

    expect(api.post).not.toHaveBeenCalled();
  });

  it('sporočilo backenda (npr. zaseden kos) vrne agentu kot napako', async () => {
    api.post.mockRejectedValue(new ApiNapaka(409, 'Kos INV-0006 je v tem terminu zaseden.'));

    const rezultat = await poklici('oddaj_rezervacijo', veljavno);

    expect(rezultat.isError).toBe(true);
    expect(besedilo(rezultat)).toBe('Napaka 409: Kos INV-0006 je v tem terminu zaseden.');
  });
});

describe('preklici_rezervacijo', () => {
  it('prekliče rezervacijo po id-ju', async () => {
    api.patch.mockResolvedValue(rezervacija(9, 'PREKLICANA'));

    const rezultat = json(await poklici('preklici_rezervacijo', { rezervacijaId: 9 }));

    expect(api.patch).toHaveBeenCalledWith('/rezervacije/9/preklic');
    expect(rezultat.rezervacija.status).toBe('PREKLICANA');
  });

  it('zavrne id, ki ni pozitivno celo število', async () => {
    const rezultat = await poklici('preklici_rezervacijo', { rezervacijaId: -1 });

    expect(rezultat.isError).toBe(true);
    expect(api.patch).not.toHaveBeenCalled();
  });
});
