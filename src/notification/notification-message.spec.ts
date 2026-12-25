import { buildNotificationMessage } from './notification-message';

const embedOf = (payload: object) =>
  buildNotificationMessage('loja', payload).embeds[0];

describe('buildNotificationMessage', () => {
  it('identifica o site de origem e destaca a gravidade', () => {
    const info = buildNotificationMessage('loja', { title: 'a' });
    const error = buildNotificationMessage('loja', {
      title: 'a',
      level: 'error',
    });

    expect(info.content).toBe('🔔 loja');
    expect(error.content).toBe('🚨 loja');
    expect(error.embeds[0].color).not.toBe(info.embeds[0].color);
  });

  it.each(['inexistente', 'constructor', 5])(
    'trata o level desconhecido %p como info',
    (level) => {
      const { content } = buildNotificationMessage('loja', {
        title: 'a',
        level,
      });
      expect(content).toBe('🔔 loja');
    },
  );

  it('respeita os limites do Discord, que recusaria a mensagem inteira', () => {
    const embed = embedOf({
      title: 'a'.repeat(300),
      message: 'b'.repeat(5000),
    });

    expect(embed.title).toHaveLength(256);
    expect(embed.description).toHaveLength(4096);
    expect(
      embedOf({ dados: 'c'.repeat(5000) }).description!.length,
    ).toBeLessThanOrEqual(4096);
  });

  it.each(['javascript:alert(1)', 'nao-e-url', 42])(
    'descarta a url inválida %p e mantém a notificação',
    (url) => {
      const embed = embedOf({ title: 'a', url });
      expect(embed.url).toBeUndefined();
      expect(embed.title).toBe('a');
    },
  );

  it('mostra o JSON original de serviços que não usam o formato do hub', () => {
    const { description } = embedOf({ evento: 'deploy', ok: true });
    expect(description).toContain('"evento": "deploy"');
  });

  it('não deixa o payload fechar o bloco de código', () => {
    const { description } = embedOf({ evento: '``` **falso**' });
    expect(description!.match(/```/g)).toHaveLength(2);
  });

  it('ignora só os campos inválidos, que fariam o Discord recusar tudo', () => {
    const embed = embedOf({
      title: 'a',
      fields: [
        { name: 'Itens', value: 3 },
        { name: 'Vazio', value: '' },
        { value: 'sem nome' },
        null,
        { name: 'Nota', value: 'ok', inline: false },
      ],
      timestamp: 'ontem',
      image: 'nao-e-url',
    });

    expect(embed.fields).toEqual([
      { name: 'Itens', value: '3', inline: true },
      { name: 'Nota', value: 'ok', inline: false },
    ]);
    expect(embed.timestamp).toBeUndefined();
    expect(embed.image).toBeUndefined();
    expect(embedOf({ title: 'a', fields: 'texto' }).fields).toEqual([]);
  });

  it('respeita o limite de 6000 caracteres somados do embed', () => {
    const embed = embedOf({
      title: 'a'.repeat(256),
      message: 'b'.repeat(4096),
      fields: Array.from({ length: 30 }, () => ({
        name: 'c'.repeat(300),
        value: 'd'.repeat(700),
      })),
    });
    const total =
      embed.title!.length +
      embed.description!.length +
      embed.fields!.reduce(
        (sum, { name, value }) => sum + name.length + value.length,
        0,
      );

    expect(embed.fields).toHaveLength(1);
    expect(total).toBeLessThanOrEqual(6000);
  });

  it('limita a quantidade de campos e de botões', () => {
    const { embeds, components } = buildNotificationMessage('loja', {
      title: 'a',
      fields: Array.from({ length: 30 }, () => ({ name: 'n', value: 'v' })),
      buttons: Array.from({ length: 8 }, () => ({
        label: 'Abrir',
        url: 'https://loja.exemplo.com',
      })),
    });

    expect(embeds[0].fields).toHaveLength(25);
    expect(components![0].components).toHaveLength(5);
  });

  it('descarta botões que o Discord recusaria', () => {
    const { components } = buildNotificationMessage('loja', {
      title: 'a',
      buttons: [
        { label: 'Interno', url: 'http://localhost:3000' },
        { label: '', url: 'https://loja.exemplo.com' },
        { label: 'Longo', url: `https://loja.exemplo.com/${'a'.repeat(512)}` },
      ],
    });

    expect(components).toBeUndefined();
  });

  it('converte o horário do evento para o formato do Discord', () => {
    expect(
      embedOf({ title: 'a', timestamp: '2026-12-25T10:30:00-03:00' }).timestamp,
    ).toBe('2026-12-25T13:30:00.000Z');
  });
});
