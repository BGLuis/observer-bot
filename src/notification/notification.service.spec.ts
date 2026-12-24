import { ServiceUnavailableException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { OutboundDestination } from '../database/entities/outbound-destination.entity';
import { NotificationService } from './notification.service';
import type { NotificationJob } from './notification.service';

describe('NotificationService', () => {
  it('falha na hora quando o Redis está fora, em vez de deixar a requisição pendurada', async () => {
    const add = jest.fn();
    const queue = {
      client: Promise.resolve({ status: 'reconnecting' }),
      add,
    } as unknown as Queue<NotificationJob>;

    await expect(
      new NotificationService(queue).notify({} as OutboundDestination, {
        level: 'info',
        content: 'oi',
        embeds: [],
      }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(add).not.toHaveBeenCalled();
  });
});
