import { INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

@Module({})
class DocsModule {}

// Servidor próprio, em vez de filtrar por IP: o proxy ou túnel roda na mesma máquina,
// então um acesso vindo da internet também chega à API como conexão local.
export async function createDocsApp(
  api: INestApplication,
): Promise<NestExpressApplication> {
  const config = new DocumentBuilder()
    .setTitle('Observer Bot API')
    .setDescription(
      'API centralizada para recebimento de Webhooks e envio de alertas (Discord, etc).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('webhooks', 'Rotas para recebimento de eventos externos')
    .build();

  const docs = await NestFactory.create<NestExpressApplication>(DocsModule);
  SwaggerModule.setup(
    'api-docs',
    docs,
    SwaggerModule.createDocument(api, config),
  );
  // O "Try it out" chama a mesma origem da página
  docs.use(api.getHttpAdapter().getInstance());

  return docs;
}
