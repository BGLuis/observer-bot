import { Injectable } from '@nestjs/common';
import { Context, SlashCommand } from 'necord';
import type { SlashCommandContext } from 'necord';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutboundDestination, Platform } from '../../database/entities/outbound-destination.entity';

@Injectable()
export class ConfigCommand {
  constructor(
    @InjectRepository(OutboundDestination)
    private readonly destinationRepo: Repository<OutboundDestination>,
  ) {}

  @SlashCommand({ 
    name: 'configurar', 
    description: 'Configura este canal para receber alertas do sistema.' 
  })
  public async onConfig(@Context() [interaction]: SlashCommandContext) {
    const channelId = interaction.channelId;
    
    if (!channelId) {
      return interaction.reply({ content: 'Use este comando dentro de um canal.', ephemeral: true });
    }

    // Salva a configuração no banco de dados vinculando o canal
    const destination = this.destinationRepo.create({
      name: `Configuração do Canal ${channelId}`,
      platform: Platform.DISCORD,
      platformChannelId: channelId,
    });

    await this.destinationRepo.save(destination);

    return interaction.reply({ 
      content: `✅ Sucesso! O canal <#${channelId}> foi registrado para receber notificações.`,
      ephemeral: false 
    });
  }
}
