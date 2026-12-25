import { ChannelType, MessageFlags, PermissionFlagsBits } from 'discord.js';
import type {
  ChatInputCommandInteraction,
  NewsChannel,
  TextChannel,
} from 'discord.js';
import { ChannelOption } from 'necord';
import type { MoveResult } from '../../notification/destination.service';
import { NameDto } from './name.dto';

const SEND_PERMISSIONS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.EmbedLinks,
];

export class MoveDto extends NameDto {
  @ChannelOption({
    name: 'canal',
    description: 'Canal que passa a receber as notificações',
    required: true,
    channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
  })
  readonly channel: TextChannel | NewsChannel;
}

interface Movable {
  move(
    channelId: string,
    name: string,
    targetChannelId: string,
  ): Promise<MoveResult>;
}

export async function moveToChannel(
  interaction: ChatInputCommandInteraction,
  { name, channel }: MoveDto,
  service: Movable,
  kind: 'webhook' | 'monitor' | 'heartbeat',
  movedNote: string,
) {
  if (!channel.permissionsFor(interaction.client.user)?.has(SEND_PERMISSIONS)) {
    return interaction.reply({
      content: `Não consigo publicar em <#${channel.id}>. Libere **Ver canal**, **Enviar mensagens** e **Inserir links** para o bot e tente de novo.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const result = await service.move(interaction.channelId, name, channel.id);
  const replies: Record<MoveResult, string> = {
    moved: `✅ O ${kind} **${name}** agora avisa em <#${channel.id}>. ${movedNote}`,
    not_found: `Nenhum ${kind} chamado **${name}** neste canal.`,
    name_taken: `Já existe um ${kind} chamado **${name}** em <#${channel.id}>.`,
  };

  return interaction.reply({
    content: replies[result],
    flags: MessageFlags.Ephemeral,
  });
}
