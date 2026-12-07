// Viri MCP prek pravega protokola z mockanim API.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ustvariStreznik } from '../src/streznik.js';
import { URI_MODELA, URI_PRAVIL } from '../src/viri/index.js';

let api;
let klient;

async function povezi(moznosti) {
  const [transportOdjemalca, transportStreznika] = InMemoryTransport.createLinkedPair();
  await ustvariStreznik(api, moznosti).connect(transportStreznika);
  klient = new Client({ name: 'test', version: '0.0.0' });
  await klient.connect(transportOdjemalca);
}

beforeEach(async () => {
  api = { get: vi.fn(), post: vi.fn(), patch: vi.fn() };
  await povezi();
});

afterEach(async () => {
  await klient.close();
});

describe('viri', () => {
  it('ponudi podatkovni model in pravila s kategorijami', async () => {
    const { resources } = await klient.listResources();

    expect(resources.map((v) => v.uri).sort()).toEqual([URI_MODELA, URI_PRAVIL].sort());
    for (const vir of resources) {
      expect(vir.description.length).toBeGreaterThan(50);
    }
  });

  it('podatkovni model vrne vsebino dokumenta docs/03 kot markdown', async () => {
    const { contents } = await klient.readResource({ uri: URI_MODELA });

    expect(contents[0].mimeType).toBe('text/markdown');
    expect(contents[0].text).toMatch(/^# Podatkovni model/);
    expect(contents[0].text).toContain('KosOpreme');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('pravila in kategorije sestavi iz sprotnih podatkov API', async () => {
    api.get.mockImplementation(async (pot) =>
      pot === '/pravila/moje'
        ? { vloga: 'ASISTENT', maxKosov: 20, maxDni: 7, aktivnihKosov: 0 }
        : [{ id: 1, naziv: 'Mikrokrmilniki', opis: 'Razvojne plošče' }],
    );

    const { contents } = await klient.readResource({ uri: URI_PRAVIL });
    const vsebina = JSON.parse(contents[0].text);

    expect(vsebina.pravila.maxKosov).toBe(20);
    expect(vsebina.kategorije).toEqual([{ naziv: 'Mikrokrmilniki', opis: 'Razvojne plošče' }]);
  });

  it('če dokumenta ni, branje vira javi napako', async () => {
    await klient.close();
    await povezi({ potModela: new URL('file:///neobstojeca/pot.md') });

    await expect(klient.readResource({ uri: URI_MODELA })).rejects.toThrow();
  });
});
