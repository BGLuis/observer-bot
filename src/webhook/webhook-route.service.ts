import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebhookRoute } from '../database/entities/webhook-route.entity';
import { DestinationService } from '../notification/destination.service';
import type { MoveResult } from '../notification/destination.service';

@Injectable()
export class WebhookRouteService {
  constructor(
    @InjectRepository(WebhookRoute)
    private readonly routeRepository: Repository<WebhookRoute>,
    private readonly destinationService: DestinationService,
  ) {}

  /** Retorna `null` se o canal já tiver um webhook com esse nome. */
  async create(
    channelId: string,
    name: string,
  ): Promise<{ routeId: string; token: string } | null> {
    if (await this.findInChannel(channelId, name)) {
      return null;
    }

    const token = randomBytes(32).toString('base64url');
    const route = await this.routeRepository.save({
      name,
      tokenHash: hashToken(token).toString('hex'),
      destination:
        await this.destinationService.registerDiscordChannel(channelId),
    });
    return { routeId: route.id, token };
  }

  listByChannel(channelId: string): Promise<WebhookRoute[]> {
    return this.routeRepository.find({
      where: { destination: { platformChannelId: channelId } },
      order: { name: 'ASC' },
    });
  }

  async remove(channelId: string, name: string): Promise<boolean> {
    const route = await this.findInChannel(channelId, name);
    if (!route) {
      return false;
    }
    await this.routeRepository.remove(route);
    return true;
  }

  async move(
    channelId: string,
    name: string,
    targetChannelId: string,
  ): Promise<MoveResult> {
    const route = await this.findInChannel(channelId, name);
    if (!route) {
      return 'not_found';
    }
    if (await this.findInChannel(targetChannelId, name)) {
      return 'name_taken';
    }

    await this.routeRepository.update(route.id, {
      destination:
        await this.destinationService.registerDiscordChannel(targetChannelId),
    });
    return 'moved';
  }

  async authenticate(
    routeId: string,
    token: string,
  ): Promise<WebhookRoute | null> {
    const route = await this.routeRepository.findOne({
      where: { id: routeId },
      relations: { destination: true },
    });
    const isValid =
      route &&
      timingSafeEqual(Buffer.from(route.tokenHash, 'hex'), hashToken(token));
    return isValid ? route : null;
  }

  async countEvent(routeId: string, isError: boolean): Promise<void> {
    await this.routeRepository.increment({ id: routeId }, 'eventCount', 1);
    if (isError) {
      await this.routeRepository.increment({ id: routeId }, 'errorCount', 1);
    }
  }

  private findInChannel(channelId: string, name: string) {
    return this.routeRepository.findOneBy({
      name,
      destination: { platformChannelId: channelId },
    });
  }
}

function hashToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}
