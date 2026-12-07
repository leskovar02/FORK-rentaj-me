// Sestavi MCP strežnik Rentaj.me: orodja in viri nad obstoječim REST API.
// Ločeno od zagona (index.js), da ga testi uporabijo z mockanim odjemalcem API.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

// eslint-disable-next-line no-unused-vars -- api bodo uporabljala orodja (korak 3)
export function ustvariStreznik(api) {
  const streznik = new McpServer({ name: 'rentaj', version: '1.0.0' });
  return streznik;
}
