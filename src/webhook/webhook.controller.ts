import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Options,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  buildNotificationMessage,
  NOTIFICATION_LEVELS,
} from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import { WebhookRouteService } from './webhook-route.service';
import { WebhookTokenGuard } from './webhook-token.guard';
import type { WebhookRequest } from './webhook-token.guard';

const BODY_EXAMPLE = {
  title: 'Novo pedido',
  message: 'Pedido #123 confirmado',
  level: 'success',
  url: 'https://loja.exemplo.com/pedidos/123',
};

@ApiTags('webhooks')
@ApiBearerAuth()
@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly notificationService: NotificationService,
    private readonly webhookRouteService: WebhookRouteService,
  ) {}

  @Options(':routeId')
  @UseGuards(WebhookTokenGuard, ThrottlerGuard)
  @Header('Allow', 'OPTIONS, POST')
  @ApiOperation({
    summary: 'Consultar o formato do corpo',
    description:
      'Devolve um exemplo do corpo e os valores de `level`, sem publicar nada. Também serve para testar a URL e o token.',
  })
  @ApiParam({
    name: 'routeId',
    description: 'ID gerado pelo comando /webhook criar',
    type: String,
  })
  @ApiResponse({ status: 200, description: 'Exemplo do corpo.' })
  @ApiResponse({ status: 401, description: 'Webhook ou token inválido.' })
  @ApiResponse({ status: 429, description: 'Limite de requisições excedido.' })
  describeBody() {
    return { example: BODY_EXAMPLE, levels: NOTIFICATION_LEVELS };
  }

  @Post(':routeId')
  // O token vem antes para que requisições sem credencial não gastem a cota da rota.
  @UseGuards(WebhookTokenGuard, ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Receber um webhook',
    description:
      'Coloca a notificação na fila de envio para o canal do Discord ligado ao webhook. JSONs sem `title` e `message` são exibidos como vieram.',
  })
  @ApiParam({
    name: 'routeId',
    description: 'ID gerado pelo comando /webhook criar',
    type: String,
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        message: { type: 'string' },
        level: { type: 'string', enum: NOTIFICATION_LEVELS, default: 'info' },
        url: { type: 'string' },
      },
      example: BODY_EXAMPLE,
      additionalProperties: true,
    },
  })
  @ApiResponse({ status: 202, description: 'Notificação na fila de envio.' })
  @ApiResponse({ status: 400, description: 'Corpo ausente ou não é JSON.' })
  @ApiResponse({ status: 401, description: 'Webhook ou token inválido.' })
  @ApiResponse({ status: 429, description: 'Limite de requisições excedido.' })
  @ApiResponse({ status: 503, description: 'Fila indisponível.' })
  async receiveWebhook(
    @Req() { webhookRoute }: WebhookRequest,
    @Body() payload: unknown,
  ) {
    if (typeof payload !== 'object' || payload === null) {
      throw new BadRequestException(
        'Envie um corpo JSON com o cabeçalho Content-Type: application/json.',
      );
    }

    const message = buildNotificationMessage(webhookRoute.name, payload);
    await this.notificationService.notifyGrouped(
      webhookRoute.destination,
      message,
    );

    // A notificação já está na fila: um erro aqui faria o site reenviá-la.
    await this.webhookRouteService
      .countEvent(webhookRoute.id, message.level === 'error')
      .catch((error: unknown) =>
        this.logger.error('Falha ao contar o evento para o resumo', error),
      );

    return { status: 'Accepted', message: 'Webhook está sendo processado.' };
  }
}
