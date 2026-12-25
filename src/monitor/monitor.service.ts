import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  MonitorStatus,
  MonitorTarget,
  MonitorType,
} from '../database/entities/monitor-target.entity';
import { DestinationService } from '../notification/destination.service';
import type { MoveResult } from '../notification/destination.service';
import { buildNotificationMessage } from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import { isTargetUp } from './monitor-check';

@Injectable()
export class MonitorService {
  private readonly logger = new Logger(MonitorService.name);

  constructor(
    @InjectRepository(MonitorTarget)
    private readonly targetRepository: Repository<MonitorTarget>,
    private readonly destinationService: DestinationService,
    private readonly notificationService: NotificationService,
  ) {}

  /** Retorna `false` se o canal já tiver um monitor com esse nome. */
  async create(
    channelId: string,
    monitor: Pick<MonitorTarget, 'name' | 'address' | 'type'>,
  ): Promise<boolean> {
    if (await this.findInChannel(channelId, monitor.name)) {
      return false;
    }
    await this.targetRepository.save({
      ...monitor,
      destination:
        await this.destinationService.registerDiscordChannel(channelId),
    });
    return true;
  }

  listByChannel(channelId: string): Promise<MonitorTarget[]> {
    return this.targetRepository.find({
      where: { destination: { platformChannelId: channelId } },
      order: { name: 'ASC' },
    });
  }

  async remove(channelId: string, name: string): Promise<boolean> {
    const target = await this.findInChannel(channelId, name);
    if (!target) {
      return false;
    }
    await this.targetRepository.remove(target);
    return true;
  }

  async move(
    channelId: string,
    name: string,
    targetChannelId: string,
  ): Promise<MoveResult> {
    const target = await this.findInChannel(channelId, name);
    if (!target) {
      return 'not_found';
    }
    if (await this.findInChannel(targetChannelId, name)) {
      return 'name_taken';
    }

    await this.targetRepository.update(target.id, {
      destination:
        await this.destinationService.registerDiscordChannel(targetChannelId),
    });
    return 'moved';
  }

  // Roda a cada 1 minuto (pode ser otimizado futuramente para obedecer ao intervalSeconds)
  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async checkTargets() {
    // PING exige ICMP, que ainda não é suportado
    const targets = await this.targetRepository.find({
      where: { type: In([MonitorType.HTTP, MonitorType.TCP]) },
      relations: { destination: true },
    });

    await Promise.all(
      targets.map((target) =>
        this.checkTarget(target).catch((error: unknown) =>
          this.logger.error(`Falha ao checar ${target.name}`, error),
        ),
      ),
    );
  }

  private async checkTarget(target: MonitorTarget): Promise<void> {
    const isUp = await isTargetUp(target);
    await this.targetRepository.increment({ id: target.id }, 'checkCount', 1);
    if (!isUp) {
      await this.targetRepository.increment(
        { id: target.id },
        'failedCheckCount',
        1,
      );
    }

    const newStatus = isUp ? MonitorStatus.UP : MonitorStatus.DOWN;
    if (target.currentStatus === newStatus) {
      return;
    }

    this.logger.log(
      `Mudança de status detectada para ${target.name}: ${target.currentStatus} -> ${newStatus}`,
    );

    // Notifica antes de salvar: se a fila estiver fora, o status antigo
    // permanece e a próxima checagem tenta alertar de novo.
    await this.notifyStatusChange(target, newStatus);
    await this.targetRepository.update(target.id, { currentStatus: newStatus });
  }

  private async notifyStatusChange(
    target: MonitorTarget,
    newStatus: MonitorStatus,
  ): Promise<void> {
    const isUp = newStatus === MonitorStatus.UP;
    if (!(isUp ? target.alertOnUp : target.alertOnDown)) {
      return;
    }
    if (!target.destination) {
      this.logger.warn(`Monitor ${target.name} não tem canal de destino.`);
      return;
    }

    await this.notificationService.notify(
      target.destination,
      buildNotificationMessage('Monitoramento', {
        title: `${target.name} ${isUp ? 'voltou ao ar' : 'está fora do ar'}`,
        message: target.address,
        level: isUp ? 'success' : 'error',
      }),
    );
  }

  private findInChannel(channelId: string, name: string) {
    return this.targetRepository.findOneBy({
      name,
      destination: { platformChannelId: channelId },
    });
  }
}
