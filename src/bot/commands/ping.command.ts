import { Injectable } from '@nestjs/common';
import { MessageFlags } from 'discord.js';
import { Context, SlashCommand } from 'necord';
import type { SlashCommandContext } from 'necord';

@Injectable()
export class PingCommand {
  // O Decorator SlashCommand avisa ao Discord que este é um comando de barra (/)
  @SlashCommand({
    name: 'ping',
    description: 'Verifica se o Observer Bot está online.',
  })
  public async onPing(@Context() [interaction]: SlashCommandContext) {
    // interaction.reply responde diretamente na tela do usuário que chamou o comando
    return interaction.reply({
      content:
        'Pong! 🏓 O Observer está online e integrado com sucesso usando o Necord.',
      flags: MessageFlags.Ephemeral, // Ephemeral significa que apenas o usuário que digitou verá a mensagem (não polui o chat)
    });
  }
}
