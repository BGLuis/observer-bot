import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createDocsApp } from './docs';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const docs = await createDocsApp(app);

  await app.listen(3000);
  await docs.listen(3001, process.env.DOCS_HOST ?? '127.0.0.1');
}
void bootstrap();
