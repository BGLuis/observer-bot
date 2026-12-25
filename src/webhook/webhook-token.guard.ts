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
  rawBody?: Buffer;
  /** Presente só quando a entrega foi assinada pelo GitHub. */
  githubEvent?: string;
};

@Injectable()
export class WebhookTokenGuard implements CanActivate {
  constructor(private readonly webhookRouteService: WebhookRouteService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WebhookRequest>();
    const { routeId } = request.params;
    const signature = request.header('x-hub-signature-256');
    const token = /^Bearer (\S+)$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];

    let route: WebhookRoute | null = null;
    if (signature && request.rawBody) {
      route = await this.webhookRouteService.authenticateGithub(
        routeId,
        signature,
        request.rawBody,
      );
      request.githubEvent = request.header('x-github-event') ?? '';
    } else if (token) {
      route = await this.webhookRouteService.authenticate(routeId, token);
    }

    if (!route) {
      throw new UnauthorizedException('Webhook ou token inválido.');
    }

    request.webhookRoute = route;
    return true;
  }
}
