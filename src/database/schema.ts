import { Heartbeat } from './entities/heartbeat.entity';
import { MonitorTarget } from './entities/monitor-target.entity';
import { OutboundDestination } from './entities/outbound-destination.entity';
import { User } from './entities/user.entity';
import { WebhookRoute } from './entities/webhook-route.entity';
import { InitialSchema1798000000000 } from './migrations/1798000000000-initial-schema';
import { NotificationHub1798000001000 } from './migrations/1798000001000-notification-hub';
import { NotificationTools1798105707886 } from './migrations/1798105707886-notification-tools';
import { WebhookGithubSecret1798184255784 } from './migrations/1798184255784-webhook-github-secret';

export const entities = [
  User,
  MonitorTarget,
  OutboundDestination,
  WebhookRoute,
  Heartbeat,
];

export const migrations = [
  InitialSchema1798000000000,
  NotificationHub1798000001000,
  NotificationTools1798105707886,
  WebhookGithubSecret1798184255784,
];

// Sem TLS, o mysql2 só autentica usuários do MySQL 8 com esta permissão explícita.
// É aceitável na rede privada do compose; com um banco remoto, use TLS (`ssl`).
export const driverOptions = { allowPublicKeyRetrieval: true };
