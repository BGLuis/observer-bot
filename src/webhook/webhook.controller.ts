import { Controller, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhookController {
  constructor(private eventEmitter: EventEmitter2) {}

  @Post(':routeId')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Receber um webhook', description: 'Recebe o payload externo e insere na fila de processamento assíncrono.' })
  @ApiParam({ name: 'routeId', description: 'O ID único da rota configurada no banco de dados', type: String })
  @ApiResponse({ status: 202, description: 'Webhook aceito e em processamento na fila.' })
  async receiveWebhook(
    @Param('routeId') routeId: string,
    @Body() payload: any,
  ) {
    this.eventEmitter.emit('webhook.received', { routeId, payload });
    
    return { status: 'Accepted', message: 'Webhook está sendo processado.' };
  }
}
