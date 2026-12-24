import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { WebhookRoute } from '../database/entities/webhook-route.entity';
import { WebhookRouteService } from './webhook-route.service';

export type WebhookRequest = Request<{ routeId: string }> & {
  webhookRoute: WebhookRoute;
};

@Injectable()
export class WebhookTokenGuard implements CanActivate {
  constructor(private readonly webhookRouteService: WebhookRouteService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WebhookRequest>();
    const token = /^Bearer (\S+)$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];
    const route =
      token &&
      (await this.webhookRouteService.authenticate(
        request.params.routeId,
        token,
      ));

    if (!route) {
      throw new UnauthorizedException('Webhook ou token inválido.');
    }

    request.webhookRoute = route;
    return true;
  }
}
