// Sestavi MCP strežnik Rentaj.me: orodja in viri nad obstoječim REST API.
// Ločeno od zagona (index.js), da ga testi uporabijo z mockanim odjemalcem API.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registrirajOrodja } from './orodja/index.js';
import { registrirajVire } from './viri/index.js';

export function ustvariStreznik(api, moznosti) {
  const streznik = new McpServer({ name: 'rentaj', version: '1.0.0' });
  registrirajOrodja(streznik, api);
  registrirajVire(streznik, api, moznosti);
  return streznik;
}
