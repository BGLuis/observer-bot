import { connect } from 'node:net';
import {
  MonitorTarget,
  MonitorType,
} from '../database/entities/monitor-target.entity';

const TIMEOUT_MS = 10_000;

/** Identifica o tipo pelo endereço: `http(s)://...` ou `tcp://host:porta`. */
export function parseMonitorType(address: string): MonitorType | null {
  if (!URL.canParse(address)) {
    return null;
  }
  const { protocol, hostname, port } = new URL(address);
  if (protocol === 'http:' || protocol === 'https:') {
    return MonitorType.HTTP;
  }
  return protocol === 'tcp:' && hostname && port ? MonitorType.TCP : null;
}

export function isTargetUp(
  target: Pick<MonitorTarget, 'type' | 'address'>,
  timeoutMs = TIMEOUT_MS,
): Promise<boolean> {
  return target.type === MonitorType.TCP
    ? isTcpUp(target.address, timeoutMs)
    : isHttpUp(target.address, timeoutMs);
}

async function isHttpUp(address: string, timeoutMs: number): Promise<boolean> {
  try {
    const response = await fetch(address, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

function isTcpUp(address: string, timeoutMs: number): Promise<boolean> {
  const { hostname, port } = new URL(address);
  return new Promise((resolve) => {
    const socket = connect({
      host: hostname,
      port: Number(port),
      timeout: timeoutMs,
    });
    const finish = (isUp: boolean) => {
      socket.destroy();
      resolve(isUp);
    };
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}
