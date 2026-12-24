import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  MonitorTarget,
  MonitorType,
} from '../database/entities/monitor-target.entity';
import { OutboundDestination } from '../database/entities/outbound-destination.entity';
import {
  buildNotificationMessage,
  relativeTime,
} from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import {
  loadRdapServers,
  lookupCertificateExpiry,
  lookupDomainExpiry,
  toRegistrableDomain,
} from './expiry-lookup';
import type { RdapServers } from './expiry-lookup';

const DAY_MS = 24 * 60 * 60 * 1000;
const URGENT_DAYS = 3;
// Certificados automáticos (Let's Encrypt) renovam com até 30 dias de antecedência:
// avisar antes de 7 dias seria alarme falso.
const CERTIFICATE_WARNING_DAYS = [7];
const DOMAIN_WARNING_DAYS = [30, 15, 7];

@Injectable()
export class ExpiryService {
  private readonly logger = new Logger(ExpiryService.name);

  constructor(
    @InjectRepository(MonitorTarget)
    private readonly targetRepository: Repository<MonitorTarget>,
    private readonly notificationService: NotificationService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkExpirations() {
    const targets = await this.targetRepository.find({
      where: { type: MonitorType.HTTP },
      relations: { destination: true },
    });
    await this.checkCertificates(targets);
    await this.checkDomains(targets);
  }

  private async checkCertificates(targets: MonitorTarget[]): Promise<void> {
    for (const { name, address, destination } of targets) {
      if (!destination || new URL(address).protocol !== 'https:') {
        continue;
      }
      try {
        await this.alertIfExpiring(
          destination,
          `O certificado SSL de ${name}`,
          await lookupCertificateExpiry(address),
          CERTIFICATE_WARNING_DAYS,
        );
      } catch (error) {
        this.logger.error(`Falha ao checar o certificado de ${name}`, error);
      }
    }
  }

  private async checkDomains(targets: MonitorTarget[]): Promise<void> {
    const domains = new Map<string, [string, OutboundDestination]>();
    for (const { address, destination } of targets) {
      const domain = toRegistrableDomain(address);
      if (domain && destination) {
        domains.set(`${destination.id}:${domain}`, [domain, destination]);
      }
    }
    if (!domains.size) {
      return;
    }

    let servers: RdapServers;
    try {
      servers = await loadRdapServers();
    } catch (error) {
      this.logger.error('Falha ao baixar a lista de servidores RDAP', error);
      return;
    }

    for (const [domain, destination] of domains.values()) {
      try {
        await this.alertIfExpiring(
          destination,
          `O domínio ${domain}`,
          await lookupDomainExpiry(domain, servers),
          DOMAIN_WARNING_DAYS,
        );
      } catch (error) {
        this.logger.error(`Falha ao checar o domínio ${domain}`, error);
      }
    }
  }

  private async alertIfExpiring(
    destination: OutboundDestination,
    subject: string,
    expiry: Date | null,
    warningDays: number[],
  ): Promise<void> {
    if (!expiry) {
      this.logger.warn(`${subject} não informa a data de vencimento.`);
      return;
    }
    const daysLeft = Math.floor((expiry.getTime() - Date.now()) / DAY_MS);
    const isUrgent = daysLeft <= URGENT_DAYS;
    if (!isUrgent && !warningDays.includes(daysLeft)) {
      return;
    }

    await this.notificationService.notify(
      destination,
      buildNotificationMessage('Vencimento', {
        title: `${subject} ${daysLeft < 0 ? 'venceu' : 'está perto de vencer'}`,
        message: `Vencimento: ${relativeTime(expiry)}`,
        level: isUrgent ? 'error' : 'warning',
      }),
    );
  }
}
