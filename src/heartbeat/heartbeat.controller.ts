import {
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HeartbeatService } from './heartbeat.service';

@ApiTags('heartbeats')
@Controller('heartbeats')
export class HeartbeatController {
  constructor(private readonly heartbeatService: HeartbeatService) {}

  // Só POST: um GET seria disparado por quem apenas abrisse ou pré-visualizasse o link.
  @Post(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Registrar um sinal de vida',
    description:
      'Chame ao final de cada execução. O ID, gerado por /heartbeat criar, é a própria credencial.',
  })
  @ApiResponse({ status: 204, description: 'Sinal registrado.' })
  @ApiResponse({ status: 404, description: 'Heartbeat não encontrado.' })
  async receiveSignal(@Param('id') id: string) {
    if (!(await this.heartbeatService.registerSignal(id))) {
      throw new NotFoundException('Heartbeat não encontrado.');
    }
  }
}
