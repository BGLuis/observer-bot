import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Heartbeat } from '../database/entities/heartbeat.entity';
import { DestinationService } from '../notification/destination.service';
import type { MoveResult } from '../notification/destination.service';
import {
  buildNotificationMessage,
  relativeTime,
} from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class HeartbeatService {
  private readonly logger = new Logger(HeartbeatService.name);

  constructor(
    @InjectRepository(Heartbeat)
    private readonly heartbeatRepository: Repository<Heartbeat>,
    private readonly destinationService: DestinationService,
    private readonly notificationService: NotificationService,
  ) {}

  /** Retorna o ID, ou `null` se o canal já tiver um heartbeat com esse nome. */
  async create(
    channelId: string,
    name: string,
    intervalMinutes: number,
  ): Promise<string | null> {
    if (await this.findInChannel(channelId, name)) {
      return null;
    }
    const heartbeat = await this.heartbeatRepository.save({
      name,
      intervalMinutes,
      lastSignalAt: new Date(),
      destination:
        await this.destinationService.registerDiscordChannel(channelId),
    });
    return heartbeat.id;
  }

  listByChannel(channelId: string): Promise<Heartbeat[]> {
    return this.heartbeatRepository.find({
      where: { destination: { platformChannelId: channelId } },
      order: { name: 'ASC' },
    });
  }

  async remove(channelId: string, name: string): Promise<boolean> {
    const heartbeat = await this.findInChannel(channelId, name);
    if (!heartbeat) {
      return false;
    }
    await this.heartbeatRepository.remove(heartbeat);
    return true;
  }

  async move(
    channelId: string,
    name: string,
    targetChannelId: string,
  ): Promise<MoveResult> {
    const heartbeat = await this.findInChannel(channelId, name);
    if (!heartbeat) {
      return 'not_found';
    }
    if (await this.findInChannel(targetChannelId, name)) {
      return 'name_taken';
    }

    await this.heartbeatRepository.update(heartbeat.id, {
      destination:
        await this.destinationService.registerDiscordChannel(targetChannelId),
    });
    return 'moved';
  }

  /** Retorna `false` se o heartbeat não existir. */
  async registerSignal(id: string): Promise<boolean> {
    const { affected } = await this.heartbeatRepository.update(id, {
      lastSignalAt: new Date(),
    });
    return affected === 1;
  }

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async checkHeartbeats() {
    const heartbeats = await this.heartbeatRepository.find({
      relations: { destination: true },
    });

    for (const heartbeat of heartbeats) {
      const deadline =
        heartbeat.lastSignalAt.getTime() + heartbeat.intervalMinutes * 60_000;
      const isLate = Date.now() > deadline;
      if (isLate === heartbeat.isLate) {
        continue;
      }

      try {
        // Notifica antes de salvar: se a fila estiver fora, a próxima checagem tenta de novo.
        await this.notifyChange(heartbeat, isLate);
        await this.heartbeatRepository.update(heartbeat.id, { isLate });
      } catch (error) {
        this.logger.error(`Falha ao alertar sobre ${heartbeat.name}`, error);
      }
    }
  }

  private notifyChange(heartbeat: Heartbeat, isLate: boolean): Promise<void> {
    return this.notificationService.notify(
      heartbeat.destination,
      buildNotificationMessage('Heartbeat', {
        title: `${heartbeat.name} ${isLate ? 'parou de dar sinal' : 'voltou a dar sinal'}`,
        message: `Último sinal: ${relativeTime(heartbeat.lastSignalAt)}`,
        level: isLate ? 'error' : 'success',
      }),
    );
  }

  private findInChannel(channelId: string, name: string) {
    return this.heartbeatRepository.findOneBy({
      name,
      destination: { platformChannelId: channelId },
    });
  }
}
