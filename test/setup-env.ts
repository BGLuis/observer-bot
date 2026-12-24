// Variáveis já definidas têm precedência sobre o .env, então os testes nunca usam o banco real.
Object.assign(process.env, {
  DISCORD_BOT_TOKEN: 'token-falso',
  PUBLIC_URL: 'https://hub.exemplo.com/',
  DB_HOST: '127.0.0.1',
  DB_PORT: '33307',
  DB_USER: 'observer',
  DB_PASSWORD: 'test',
  DB_NAME: 'observer_test',
  REDIS_HOST: '127.0.0.1',
  REDIS_PORT: '36380',
  REDIS_PASSWORD: 'test',
});
