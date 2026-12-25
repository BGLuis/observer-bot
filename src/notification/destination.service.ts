import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  OutboundDestination,
  Platform,
} from '../database/entities/outbound-destination.entity';

export type MoveResult = 'moved' | 'not_found' | 'name_taken';

@Injectable()
export class DestinationService {
  constructor(
    @InjectRepository(OutboundDestination)
    private readonly destinationRepository: Repository<OutboundDestination>,
  ) {}

  async registerDiscordChannel(
    channelId: string,
  ): Promise<OutboundDestination> {
    const channel = {
      platform: Platform.DISCORD,
      platformChannelId: channelId,
    };
    await this.destinationRepository.upsert(
      { ...channel, name: `Canal ${channelId}` },
      ['platform', 'platformChannelId'],
    );
    return this.destinationRepository.findOneByOrFail(channel);
  }

  async configureDiscordChannel(
    channelId: string,
    settings: Partial<
      Pick<OutboundDestination, 'mentionRoleId' | 'dailySummary'>
    >,
  ): Promise<void> {
    const { id } = await this.registerDiscordChannel(channelId);
    await this.destinationRepository.update(id, settings);
  }
}
