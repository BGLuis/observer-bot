import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // Configuração do Swagger
  const config = new DocumentBuilder()
    .setTitle('Observer Bot API')
    .setDescription(
      'API centralizada para recebimento de Webhooks e envio de alertas (Discord, etc).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('webhooks', 'Rotas para recebimento de eventos externos')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);

  await app.listen(3000);
}
void bootstrap();
