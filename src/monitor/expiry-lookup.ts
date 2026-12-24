import { isIP } from 'node:net';
import { connect } from 'node:tls';
import { getDomain } from 'tldts';

const TIMEOUT_MS = 10_000;

/** Validade do certificado apresentado por um endereço `https://`. */
export function lookupCertificateExpiry(address: string): Promise<Date | null> {
  const { hostname, port } = new URL(address);

  return new Promise((resolve, reject) => {
    const socket = connect({
      host: hostname,
      port: Number(port || 443),
      servername: isIP(hostname) ? undefined : hostname,
      // Só lê a validade: um certificado já vencido também precisa ser lido.
      rejectUnauthorized: false,
      timeout: TIMEOUT_MS,
    });
    socket.once('secureConnect', () => {
      resolve(toDate(socket.getPeerCertificate().valid_to));
      socket.destroy();
    });
    socket.once('timeout', () =>
      socket.destroy(new Error(`${hostname} não respondeu a tempo`)),
    );
    socket.once('error', reject);
  });
}

/** Domínio registrável do endereço (`api.loja.com.br` -> `loja.com.br`). */
export function toRegistrableDomain(address: string): string | null {
  return getDomain(address);
}

/** Servidor RDAP de cada extensão de domínio. */
export type RdapServers = Map<string, string>;

/** Baixa a lista oficial da IANA de servidores RDAP (o sucessor do WHOIS). */
export async function loadRdapServers(): Promise<RdapServers> {
  const { services } = await fetchJson<{ services: [string[], string[]][] }>(
    'https://data.iana.org/rdap/dns.json',
  );
  return new Map(
    services.flatMap(([suffixes, urls]) =>
      suffixes.map((suffix): [string, string] => [suffix, urls[0]]),
    ),
  );
}

/** Vencimento do domínio; `null` se a extensão não tiver RDAP ou não publicar a data. */
export async function lookupDomainExpiry(
  domain: string,
  servers: RdapServers,
): Promise<Date | null> {
  const server = servers.get(domain.slice(domain.lastIndexOf('.') + 1));
  if (!server) {
    return null;
  }
  const { events } = await fetchJson<{
    events?: { eventAction: string; eventDate: string }[];
  }>(new URL(`domain/${domain}`, server));
  return toDate(
    events?.find(({ eventAction }) => eventAction === 'expiration')?.eventDate,
  );
}

async function fetchJson<T>(url: string | URL): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${new URL(url).host} respondeu ${response.status}`);
  }
  return (await response.json()) as T;
}

function toDate(text: string | undefined): Date | null {
  const date = new Date(text ?? '');
  return Number.isNaN(date.getTime()) ? null : date;
}
