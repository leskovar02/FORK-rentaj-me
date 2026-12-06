// Moje izposoje (US-10, dokument 07, 5.4): zavihka Trenutne in Pretekle, vsaka rezervacija
// s kosi, terminom, namenom in značko statusa. Zamujena ima rdečo značko s številom dni
// (izračuna jo API, ADR-0007), zavrnjena razlog in komentar tehnika. Oddano rezervacijo lahko
// uporabnik po potrditvi prekliče (US-13). Dolgoročna izposoja ima značko »Dolgoročna« (US-12).
import { useState } from 'react';
import { Link } from 'react-router';
import { mojeRezervacije, prekliciRezervacijo } from '../api/rezervacije.js';
import GlavaStrani from '../components/GlavaStrani.jsx';
import Gumb from '../components/Gumb.jsx';
import NapakaNalaganja from '../components/NapakaNalaganja.jsx';
import { PotrditvenoOkno } from '../components/PogovornoOkno.jsx';
import PraznoStanje from '../components/PraznoStanje.jsx';
import { SkeletTabele } from '../components/Skelet.jsx';
import { slogGumba } from '../components/slogGumba.js';
import { ZnackaDolgorocna, ZnackaRezervacije } from '../components/StatusnaZnacka.jsx';
import Vsebina from '../components/Vsebina.jsx';
import Zavihki from '../components/Zavihki.jsx';
import { usePodatki } from '../hooks/usePodatki.js';
import { useObvestila } from '../obvestila/useObvestila.js';
import { datumZLetom, obdobje } from '../utils/datumi.js';
import { OZNAKE_RAZLOGOV } from '../utils/oznake.js';

const TRENUTNI = ['ODDANA', 'ODOBRENA', 'IZDANA'];

// Kratko pojasnilo stanja pod značko.
function Pojasnilo({ r }) {
  if (r.status === 'ODDANA')
    return <p className="text-sm text-gray-600">Čaka na odobritev tehnika.</p>;
  if (r.status === 'ODOBRENA') {
    return (
      <p className="text-sm text-gray-600">
        Odobreno. Opremo prevzemite pri tehniku od {datumZLetom(r.od)} naprej.
      </p>
    );
  }
  if (r.status === 'IZDANA') {
    return (
      <p className={`text-sm ${r.zamujena ? 'font-medium text-napaka' : 'text-gray-700'}`}>
        Rok vračila: {datumZLetom(r.do)}
        {r.zamujena && '. Opremo čim prej vrnite tehniku.'}
      </p>
    );
  }
  return null;
}

function KarticaRezervacije({ r, onPreklic }) {
  return (
    <article
      className={`rounded-osnovni border bg-white p-4 ${r.zamujena ? 'border-napaka' : 'border-gray-300'}`}
      aria-label={`Rezervacija ${obdobje(r.od, r.do)}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-gray-900 tabular-nums">{obdobje(r.od, r.do)}</p>
          <Pojasnilo r={r} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {r.dolgorocna && <ZnackaDolgorocna />}
          <ZnackaRezervacije status={r.status} zamujena={r.zamujena} dniZamude={r.dniZamude} />
          {r.status === 'ODDANA' && (
            // Obdobje v imenu, da je gumb pri več oddanih rezervacijah enoličen za bralnike zaslona.
            <Gumb
              razlicica="sekundarni"
              velikost="majhna"
              onClick={() => onPreklic(r)}
              aria-label={`Prekliči rezervacijo ${obdobje(r.od, r.do)}`}
            >
              Prekliči
            </Gumb>
          )}
        </div>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
        <dt className="text-sm text-gray-600">Oprema</dt>
        <dd>
          <ul>
            {r.kosi.map((k) => (
              <li key={k.id}>
                {k.naziv}{' '}
                <span className="text-sm text-gray-600 tabular-nums">({k.inventarnaStevilka})</span>
              </li>
            ))}
          </ul>
        </dd>
        <dt className="text-sm text-gray-600">Namen</dt>
        <dd>{r.namen}</dd>
      </dl>
      {r.status === 'ZAVRNJENA' && (
        <div className="mt-3 rounded-osnovni bg-napaka-ozadje px-3 py-2 text-sm text-napaka">
          <p>
            <span className="font-medium">Razlog zavrnitve:</span>{' '}
            {OZNAKE_RAZLOGOV[r.razlogZavrnitve] ?? r.razlogZavrnitve}
          </p>
          {r.komentarTehnika && (
            <p className="mt-1">
              <span className="font-medium">Komentar tehnika:</span> {r.komentarTehnika}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function Seznam({ rezervacije, prazno, onPreklic }) {
  if (rezervacije.length === 0) return <PraznoStanje naslov={prazno} />;
  return (
    <ul className="space-y-4">
      {rezervacije.map((r) => (
        <li key={r.id}>
          <KarticaRezervacije r={r} onPreklic={onPreklic} />
        </li>
      ))}
    </ul>
  );
}

export default function MojeIzposoje() {
  const { podatki, nalaganje, napaka, osvezi, setPodatki } = usePodatki(mojeRezervacije);
  const obvesti = useObvestila();
  const [zaPreklic, setZaPreklic] = useState(null);
  const [posiljanje, setPosiljanje] = useState(false);
  const [napakaPreklica, setNapakaPreklica] = useState(null);

  function odpriPreklic(r) {
    setNapakaPreklica(null);
    setZaPreklic(r);
  }

  // Ob uspehu zamenjamo rezervacijo v seznamu z odgovorom, zato se premakne med Pretekle brez
  // ponovnega nalaganja. Odgovor nima zamude (ADR-0007), preklicana pa ni nikoli zamujena.
  // Ob napaki (npr. 409, ker jo je tehnik medtem odobril) okno ostane odprto s sporočilom.
  async function potrdiPreklic() {
    setPosiljanje(true);
    setNapakaPreklica(null);
    try {
      const preklicana = await prekliciRezervacijo(zaPreklic.id);
      setPodatki((seznam) =>
        seznam.map((r) =>
          r.id === preklicana.id ? { ...r, ...preklicana, zamujena: false, dniZamude: 0 } : r,
        ),
      );
      setZaPreklic(null);
      obvesti('Rezervacija je preklicana');
    } catch (e) {
      setNapakaPreklica(e.message);
    } finally {
      setPosiljanje(false);
    }
  }

  let vsebina;
  if (nalaganje) vsebina = <SkeletTabele vrstice={3} stolpci={3} />;
  else if (napaka) vsebina = <NapakaNalaganja napaka={napaka} onPonovi={osvezi} />;
  else if (podatki.length === 0) {
    vsebina = (
      <PraznoStanje
        naslov="Nimate še nobene rezervacije"
        besedilo="Opremo izberete v katalogu."
        dejanje={
          <Link to="/katalog" className={slogGumba()}>
            Na katalog
          </Link>
        }
      />
    );
  } else {
    // API vrne rezervacije od najkasnejšega začetka naprej.
    const trenutne = podatki.filter((r) => TRENUTNI.includes(r.status));
    const pretekle = podatki.filter((r) => !TRENUTNI.includes(r.status));
    vsebina = (
      <Zavihki
        oznaka="Moje izposoje"
        zavihki={[
          {
            kljuc: 'trenutne',
            oznaka: `Trenutne (${trenutne.length})`,
            vsebina: (
              <Seznam
                rezervacije={trenutne}
                prazno="Nimate trenutnih izposoj"
                onPreklic={odpriPreklic}
              />
            ),
          },
          {
            kljuc: 'pretekle',
            oznaka: `Pretekle (${pretekle.length})`,
            vsebina: <Seznam rezervacije={pretekle} prazno="Nimate preteklih izposoj" />,
          },
        ]}
      />
    );
  }

  return (
    <Vsebina>
      <GlavaStrani naslov="Moje izposoje" opis="Vaše rezervacije in izposoje opreme." />
      <div className="mt-6">{vsebina}</div>
      <PotrditvenoOkno
        odprto={Boolean(zaPreklic)}
        onZapri={() => setZaPreklic(null)}
        onPotrdi={potrdiPreklic}
        naslov="Ali res želite preklicati rezervacijo?"
        potrdi="Prekliči rezervacijo"
        nevarno
        nalaganje={posiljanje}
        napaka={napakaPreklica}
      >
        {zaPreklic && (
          <p>
            Rezervacija za obdobje {obdobje(zaPreklic.od, zaPreklic.do)} bo preklicana, oprema pa
            spet na voljo drugim. Preklica ni mogoče razveljaviti.
          </p>
        )}
      </PotrditvenoOkno>
    </Vsebina>
  );
}
