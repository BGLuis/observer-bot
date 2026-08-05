import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MonitorTarget, MonitorStatus, MonitorType } from '../database/entities/monitor-target.entity';

@Injectable()
export class MonitorService {
  private readonly logger = new Logger(MonitorService.name);

  constructor(
    @InjectRepository(MonitorTarget)
    private readonly targetRepository: Repository<MonitorTarget>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Roda a cada 1 minuto (pode ser otimizado futuramente para obedecer ao intervalSeconds)
  @Cron(CronExpression.EVERY_MINUTE)
  async checkTargets() {
    this.logger.debug('Executando checagem de serviços (Monitores ativos)...');
    
    // Busca todos os serviços que devemos monitorar
    const targets = await this.targetRepository.find();

    for (const target of targets) {
      this.logger.debug(`Checando: ${target.name} (${target.address})`);
      
      const isUp = await this.pingService(target);
      const newStatus = isUp ? MonitorStatus.UP : MonitorStatus.DOWN;

      // Se o status mudou (Caiu ou Voltou)!
      if (target.currentStatus !== newStatus) {
        this.logger.log(`Mudança de status detectada para ${target.name}: ${target.currentStatus} -> ${newStatus}`);
        
        target.currentStatus = newStatus;
        await this.targetRepository.save(target);

        // Dispara o alerta se a configuração permitir
        if ((newStatus === MonitorStatus.DOWN && target.alertOnDown) || 
            (newStatus === MonitorStatus.UP && target.alertOnUp)) {
          
          // Reutilizamos o evento webhook.received para aproveitar todo o pipeline de notificação da Fila/Bot
          this.eventEmitter.emit('webhook.received', {
            routeId: `monitor-${target.id}`, 
            payload: {
              evento: 'Alerta de Monitoramento',
              servico: target.name,
              status_atual: newStatus,
              horario: new Date().toISOString()
            }
          });
        }
      }
    }
  }

  // Função simples de Ping (Focada em HTTP inicialmente)
  private async pingService(target: MonitorTarget): Promise<boolean> {
    if (target.type === MonitorType.HTTP) {
      try {
        const response = await fetch(target.address);
        return response.ok;
      } catch (e) {
        return false;
      }
    }
    // Outros tipos (ICMP Ping e TCP) serão implementados no futuro
    return true; 
  }
}
