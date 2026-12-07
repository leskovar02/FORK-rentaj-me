// Zagon MCP strežnika Rentaj.me prek stdio. stdout pripada protokolu MCP, zato gre
// diagnostika samo na stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ustvariApiOdjemalca } from './apiOdjemalec.js';
import { preberiNastavitve } from './nastavitve.js';
import { ustvariStreznik } from './streznik.js';

try {
  const api = ustvariApiOdjemalca(preberiNastavitve());
  await ustvariStreznik(api).connect(new StdioServerTransport());
  console.error('MCP strežnik Rentaj.me teče (stdio).');
} catch (napaka) {
  console.error(napaka.message);
  process.exit(1);
}
