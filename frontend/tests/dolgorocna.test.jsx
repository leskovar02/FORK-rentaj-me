// Dolgoročna izposoja (US-12, docs/specs/002-dolgorocna-izposoja): stikalo v obrazcu in značka
// »Dolgoročna« na seznamih profesorja in tehnika.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KLJUC_SHRAMBE } from '../src/izbira/IzbiraProvider.jsx';
import { izrisi } from './pomocniki.jsx';

// »Danes« je 12. 11. 2026 v Ljubljani.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T09:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const nastavi = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const PRAVILA = {
  STUDENT: { vloga: 'STUDENT', maxKosov: 3, maxDni: 7, dolgorocna: false, maxDniDolgorocno: null },
  ASISTENT: {
    vloga: 'ASISTENT',
    maxKosov: 20,
    maxDni: 7,
    dolgorocna: false,
    maxDniDolgorocno: null,
  },
  PROFESOR: { vloga: 'PROFESOR', maxKosov: 20, maxDni: 7, dolgorocna: true, maxDniDolgorocno: 180 },
};

function odpriObrazec(vloga, oddaja) {
  sessionStorage.setItem(
    KLJUC_SHRAMBE,
    JSON.stringify([{ id: 11, naziv: 'Arduino Uno', inventarnaStevilka: 'A-014' }]),
  );
  return izrisi('/rezervacija', {
    vloga,
    api: {
      'GET /api/pravila/moje': () => [200, { ...PRAVILA[vloga], aktivnihKosov: 0 }],
      'POST /api/rezervacije':
        oddaja ?? (({ telo }) => [201, { id: 1, status: 'ODDANA', ...telo }]),
      'GET /api/rezervacije/moje': () => [200, []],
    },
  });
}

const telesaOddaj = (fetch) =>
  fetch.mock.calls
    .filter(([url, o]) => url === '/api/rezervacije' && o.method === 'POST')
    .map(([, o]) => JSON.parse(o.body));

async function izpolni(uporabnik, od, zadnji) {
  await uporabnik.type(screen.getByLabelText(/Prvi dan/), od);
  await uporabnik.type(screen.getByLabelText(/Zadnji dan/), zadnji);
  await uporabnik.type(screen.getByLabelText(/Namen izposoje/), 'Predmet Elektronika');
}

describe('obrazec rezervacije: stikalo Dolgoročna izposoja (US-12)', () => {
  it('profesor vidi stikalo, privzeto izklopljeno', async () => {
    odpriObrazec('PROFESOR');
    const stikalo = await screen.findByRole('switch', { name: /Dolgoročna izposoja/ });
    expect(stikalo.checked).toBe(false);
  });

  it.each(['STUDENT', 'ASISTENT'])('%s stikala ne vidi', async (vloga) => {
    odpriObrazec(vloga);
    await screen.findByText(/Vaša vloga/);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('stikalo zamenja mejo trajanja: 7 dni izklopljeno, 180 dni vklopljeno', async () => {
    const uporabnik = nastavi();
    odpriObrazec('PROFESOR');
    await screen.findByText(/Vaša vloga/);
    await izpolni(uporabnik, '2026-11-20', '2026-12-19');

    expect(screen.getByText(/Trajanje: 30 dni \(največ 7\)/)).toBeTruthy();
    expect(screen.getByText(/Termin je daljši, kot ga dovoljuje vaša vloga/)).toBeTruthy();

    await uporabnik.click(screen.getByRole('switch', { name: /Dolgoročna izposoja/ }));

    expect(screen.getByText(/Trajanje: 30 dni \(največ 180\)/)).toBeTruthy();
    expect(screen.queryByText(/Termin je daljši/)).toBeNull();
    expect(screen.getByText(/Vaša vloga: največ 20 kosov, 180 dni \(dolgoročno\)\./)).toBeTruthy();
  });

  it('oddaja z vklopljenim stikalom pošlje dolgorocna: true', async () => {
    const uporabnik = nastavi();
    const { fetch, router } = odpriObrazec('PROFESOR');
    await screen.findByText(/Vaša vloga/);
    await uporabnik.click(screen.getByRole('switch', { name: /Dolgoročna izposoja/ }));
    await izpolni(uporabnik, '2026-11-20', '2027-02-20');
    await uporabnik.click(screen.getByRole('button', { name: 'Oddaj rezervacijo' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/moje-izposoje'));
    expect(telesaOddaj(fetch)).toEqual([
      {
        kosi: [11],
        od: '2026-11-20',
        do: '2027-02-20',
        namen: 'Predmet Elektronika',
        dolgorocna: true,
      },
    ]);
  });

  it('brez stikala telo zahtevka nima polja dolgorocna', async () => {
    const uporabnik = nastavi();
    const { fetch } = odpriObrazec('PROFESOR');
    await screen.findByText(/Vaša vloga/);
    await izpolni(uporabnik, '2026-11-20', '2026-11-22');
    await uporabnik.click(screen.getByRole('button', { name: 'Oddaj rezervacijo' }));

    await waitFor(() => expect(telesaOddaj(fetch)).toHaveLength(1));
    expect(telesaOddaj(fetch)[0]).not.toHaveProperty('dolgorocna');
  });

  it('400 za predolgo dolgoročno izposojo se prikaže nad gumbom', async () => {
    const uporabnik = nastavi();
    odpriObrazec('PROFESOR', () => [
      400,
      { sporocilo: 'Najdaljši čas dolgoročne izposoje je 180 dni' },
    ]);
    await screen.findByText(/Vaša vloga/);
    await uporabnik.click(screen.getByRole('switch', { name: /Dolgoročna izposoja/ }));
    await izpolni(uporabnik, '2026-11-20', '2027-06-30');
    expect(screen.getByText(/Termin je daljši, kot ga dovoljuje vaša vloga/)).toBeTruthy();
    await uporabnik.click(screen.getByRole('button', { name: 'Oddaj rezervacijo' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Najdaljši čas dolgoročne izposoje je 180 dni',
    );
  });
});

// Skupni podatki za sezname.
const UPORABNIK = {
  id: 7,
  ime: 'Petra',
  priimek: 'Horvat',
  email: 'petra@um.si',
  vloga: 'PROFESOR',
};
const rezervacija = (id, status, dolgorocna, ostalo = {}) => ({
  id,
  status,
  od: '2026-11-20',
  do: dolgorocna ? '2027-02-20' : '2026-11-22',
  namen: dolgorocna ? 'Predmet Elektronika' : 'Vaje',
  dolgorocna,
  ustvarjeno: `2026-11-1${id}T08:00:00.000Z`,
  izdanoOb: status === 'IZDANA' ? '2026-11-20T08:00:00.000Z' : null,
  uporabnik: UPORABNIK,
  kosi: [{ id, naziv: 'Arduino Uno', inventarnaStevilka: `A-0${id}` }],
  razlogZavrnitve: null,
  komentarTehnika: null,
  zamujena: false,
  dniZamude: 0,
  steviloZamud: 0,
  steviloNeporavnanihPoskodb: 0,
  ...ostalo,
});

const tehnikApi = (seznam) => ({
  'GET /api/rezervacije': () => [200, seznam],
  'GET /api/rezervacije/stevci': () => [200, { oddane: 2, izdane: 0, zamujene: 0 }],
});

describe('značka Dolgoročna na seznamih (US-12)', () => {
  it('Moje izposoje: le pri dolgoročni rezervaciji', async () => {
    izrisi('/moje-izposoje', {
      vloga: 'PROFESOR',
      api: {
        'GET /api/rezervacije/moje': () => [
          200,
          [rezervacija(1, 'ODDANA', true), rezervacija(2, 'ODDANA', false)],
        ],
      },
    });
    const [dolga, kratka] = await screen.findAllByRole('article');
    expect(within(dolga).getByText('Dolgoročna')).toBeTruthy();
    expect(within(kratka).queryByText('Dolgoročna')).toBeNull();
  });

  it.each([
    ['nadzorna plošča (oddane)', '/tehnik', 'ODDANA'],
    ['Odobrene', '/tehnik/odobrene', 'ODOBRENA'],
  ])('%s: kartica dolgoročne rezervacije ima značko', async (_ime, pot, status) => {
    izrisi(pot, {
      vloga: 'TEHNIK',
      api: tehnikApi([rezervacija(1, status, true), rezervacija(2, status, false)]),
    });
    const kartice = await screen.findAllByRole('article');
    const dolga = kartice.find((k) => k.textContent.includes('Predmet Elektronika'));
    const kratka = kartice.find((k) => k.textContent.includes('Vaje'));
    expect(within(dolga).getByText('Dolgoročna')).toBeTruthy();
    expect(within(kratka).queryByText('Dolgoročna')).toBeNull();
  });

  it.each([
    ['Izdano', '/tehnik/izdane', 'Izdana oprema', {}],
    ['Zamujene', '/tehnik/zamujene', 'Zamujene izposoje', { zamujena: true, dniZamude: 2 }],
  ])('%s: vrstica dolgoročne rezervacije ima značko', async (_ime, pot, naslov, ostalo) => {
    izrisi(pot, {
      vloga: 'TEHNIK',
      api: tehnikApi([
        rezervacija(1, 'IZDANA', true, ostalo),
        rezervacija(2, 'IZDANA', false, ostalo),
      ]),
    });
    const tabela = await screen.findByRole('table', { name: naslov });
    const vrstice = within(tabela).getAllByRole('row').slice(1);
    const dolga = vrstice.find((v) => v.textContent.includes('A-01'));
    const kratka = vrstice.find((v) => v.textContent.includes('A-02'));
    expect(within(dolga).getByText('Dolgoročna')).toBeTruthy();
    expect(within(kratka).queryByText('Dolgoročna')).toBeNull();
  });
});
