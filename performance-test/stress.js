import http from 'k6/http';
import { check } from 'k6';

// Configuração para simular: 
// - 10 VUs (Bots/Usuários Virtuais concorrentes)
// - 100 posts de webhooks em 30s
// - 30 pings em 30s
export const options = {
  scenarios: {
    // Cenário 1: 100 Webhooks distribuídos em 30 segundos
    webhook_posts: {
      executor: 'constant-arrival-rate',
      rate: 100, // 100 requisições
      timeUnit: '30s', // No período de 30 segundos
      duration: '30s',
      preAllocatedVUs: 10, // 10 usuários virtuais (bots)
      maxVUs: 10,
      exec: 'postWebhook',
    },
    // Cenário 2: 30 Pings (GET) distribuídos em 30 segundos
    monitor_pings: {
      executor: 'constant-arrival-rate',
      rate: 30, // 30 requisições
      timeUnit: '30s',
      duration: '30s',
      preAllocatedVUs: 2,
      maxVUs: 5,
      exec: 'getPing',
    },
  },
};

// Executa o teste de POST (Simulando webhooks chegando)
export function postWebhook() {
  const url = __ENV.WEBHOOK_URL;
  const payload = JSON.stringify({
    event: 'stress_test',
    message: 'Testando resiliência da fila do Observer Bot'
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${__ENV.WEBHOOK_TOKEN}`,
    },
  };

  const res = http.post(url, payload, params);
  
  // Verifica se o Controller respondeu 202 corretamente mesmo sob pressão
  check(res, {
    'post status is 202': (r) => r.status === 202,
  });
}

// Executa o teste de GET (Simulando Pings ou acessos ao healthcheck/swagger)
export function getPing() {
  // Usaremos a rota do swagger gerada apenas para simular tráfego GET na API
  const res = http.get('http://localhost:3000/api-docs');
  
  check(res, {
    'get status is 200': (r) => r.status === 200,
  });
}
