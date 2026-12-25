import type { NestExpressApplication } from '@nestjs/platform-express';

/** O GitHub assina os bytes do corpo, então eles precisam chegar intactos ao guard. */
export const API_OPTIONS = { rawBody: true };

export function configureApi(app: NestExpressApplication): void {
  // O padrão de 100 KB recusaria pushes do GitHub com muitos commits.
  app.useBodyParser('json', { limit: '1mb' });
}
