import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Heartbeat } from '../database/entities/heartbeat.entity';
import {
  MonitorStatus,
  MonitorTarget,
} from '../database/entities/monitor-target.entity';
import { OutboundDestination } from '../database/entities/outbound-destination.entity';
import { WebhookRoute } from '../database/entities/webhook-route.entity';
import { buildNotificationMessage } from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class SummaryService {
  private readonly logger = new Logger(SummaryService.name);

  constructor(
    @InjectRepository(OutboundDestination)
    private readonly destinationRepository: Repository<OutboundDestination>,
    @InjectRepository(WebhookRoute)
    private readonly routeRepository: Repository<WebhookRoute>,
    @InjectRepository(MonitorTarget)
    private readonly targetRepository: Repository<MonitorTarget>,
    @InjectRepository(Heartbeat)
    private readonly heartbeatRepository: Repository<Heartbeat>,
    private readonly notificationService: NotificationService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendDailySummaries() {
    for (const destination of await this.destinationRepository.find()) {
      try {
        await this.summarize(destination);
      } catch (error) {
        this.logger.error(`Falha no resumo de ${destination.name}`, error);
      }
    }
  }

  private async summarize(destination: OutboundDestination): Promise<void> {
    const ofDestination = {
      where: { destination: { id: destination.id } },
      order: { name: 'ASC' as const },
    };
    const [routes, targets, heartbeats] = await Promise.all([
      this.routeRepository.find(ofDestination),
      this.targetRepository.find(ofDestination),
      this.heartbeatRepository.find(ofDestination),
    ]);

    if (destination.dailySummary) {
      const sections = [
        toSection('Webhooks', routes.map(describeRoute)),
        toSection('Monitores', targets.map(describeTarget)),
        toSection('Heartbeats', heartbeats.map(describeHeartbeat)),
      ];
      await this.notificationService.notify(
        destination,
        buildNotificationMessage('Resumo diário', {
          title: 'Resumo das últimas 24 horas',
          message:
            sections.filter(Boolean).join('\n\n') || 'Nada configurado aqui.',
        }),
      );
    }

    // Zera também os canais sem resumo, para que o primeiro cubra só um dia.
    // Subtrai em vez de gravar zero: preserva o que chegou durante o envio.
    for (const { id, eventCount, errorCount } of routes) {
      await this.routeRepository.decrement({ id }, 'eventCount', eventCount);
      await this.routeRepository.decrement({ id }, 'errorCount', errorCount);
    }
    for (const { id, checkCount, failedCheckCount } of targets) {
      await this.targetRepository.decrement({ id }, 'checkCount', checkCount);
      await this.targetRepository.decrement(
        { id },
        'failedCheckCount',
        failedCheckCount,
      );
    }
  }
}

function toSection(title: string, lines: string[]): string {
  return lines.length ? `**${title}**\n${lines.join('\n')}` : '';
}

function describeRoute({ name, eventCount, errorCount }: WebhookRoute) {
  const errors = errorCount ? ` (${errorCount} com erro)` : '';
  return `• ${name}: ${eventCount} ${eventCount === 1 ? 'evento' : 'eventos'}${errors}`;
}

function describeTarget(target: MonitorTarget) {
  const { name, currentStatus, checkCount, failedCheckCount } = target;
  const icon = currentStatus === MonitorStatus.UP ? '🟢' : '🔴';
  return `${icon} ${name}: ${formatUptime(checkCount, failedCheckCount)}`;
}

function describeHeartbeat({ name, isLate }: Heartbeat) {
  return `${isLate ? '🔴' : '🟢'} ${name}: ${isLate ? 'sem sinal' : 'em dia'}`;
}

/** Arredonda para baixo, para que uma falha nunca apareça como 100%. */
export function formatUptime(checks: number, failures: number): string {
  if (!checks) {
    return 'sem checagens';
  }
  const percentage = Math.floor(((checks - failures) / checks) * 1000) / 10;
  return `${percentage.toLocaleString('pt-BR')}% no ar`;
}
