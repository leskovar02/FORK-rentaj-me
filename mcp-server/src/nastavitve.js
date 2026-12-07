// Poverilnice in naslov backenda iz okoljskih spremenljivk. V repozitoriju jih ni:
// agent ima ločen račun (vloga ASISTENT), ki ga ustvari administrator.
import { z } from 'zod';

const nastavitveShema = z.object({
  RENTAJ_API_URL: z.url('RENTAJ_API_URL mora biti URL, npr. http://localhost:3000/api.'),
  RENTAJ_AGENT_EMAIL: z.email('RENTAJ_AGENT_EMAIL mora biti e-poštni naslov agentovega računa.'),
  RENTAJ_AGENT_GESLO: z
    .string('RENTAJ_AGENT_GESLO ni nastavljeno.')
    .min(1, 'RENTAJ_AGENT_GESLO ni nastavljeno.'),
});

export function preberiNastavitve(okolje = process.env) {
  const rezultat = nastavitveShema.safeParse(okolje);
  if (!rezultat.success) {
    const napake = rezultat.error.issues.map((i) => `- ${i.message}`).join('\n');
    throw new Error(`Manjkajoče ali napačne okoljske spremenljivke:\n${napake}`);
  }
  const { RENTAJ_API_URL, RENTAJ_AGENT_EMAIL, RENTAJ_AGENT_GESLO } = rezultat.data;
  return {
    // Brez končne poševnice, da se poti ('/oprema') pravilno stikajo.
    apiUrl: RENTAJ_API_URL.replace(/\/+$/, ''),
    email: RENTAJ_AGENT_EMAIL,
    geslo: RENTAJ_AGENT_GESLO,
  };
}
