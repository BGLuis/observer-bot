# Observer Bot

Hub de notificações no Discord. Seus sites enviam eventos por webhook e o bot publica cada um no canal que você escolheu. Ele também avisa quando um serviço cai, quando uma rotina para de rodar e quando um certificado ou domínio está para vencer.

## 📋 Motivo

Centralizar em um bot do Discord as notificações de vários sites, que as enviam por webhooks.

## 💻 Como iniciar

### Requisitos

- [Docker](https://docs.docker.com/get-docker/) com Compose
- [Node.js](https://nodejs.org/) 22.12 ou mais recente (execução local)

### 1. Crie o bot no Discord

1. Crie uma aplicação no [portal de desenvolvedores](https://discord.com/developers/applications).
2. Em **Bot**, gere o token e desative **Public Bot**, para que só você possa adicioná-lo a servidores.
3. Em **OAuth2 > URL Generator**, marque os escopos `bot` e `applications.commands` e as permissões **View Channels**, **Send Messages** e **Embed Links**. Abra a URL gerada para convidar o bot.

### 2. Configure e suba

```sh
cp .env.example .env   # preencha o token e as senhas
docker compose up -d --build --wait
```

As migrations rodam sozinhas quando a API inicia. Para gerar cada senha, use `openssl rand -hex 24`.

Para desenvolver com a API fora do Docker:

```sh
docker compose up -d mysql redis
npm ci
npm run start:dev
```

> Em produção, coloque um proxy ou túnel com HTTPS na frente da porta 3000: o token dos webhooks vai no cabeçalho de cada requisição. Por padrão, o compose só abre as portas para a própria máquina; se o proxy rodar em outra, defina `API_BIND` com o IP desta máquina na rede privada. Nunca encaminhe a porta 3001, a da documentação.

## 🤖 Comandos

Por padrão, só quem tem a permissão **Gerenciar servidor** vê os comandos, exceto o `/ping`. Eles valem para o canal em que são usados.

| Comando | O que faz |
| :--- | :--- |
| `/webhook criar nome` | Cria um webhook para o canal e mostra a URL e o token, uma única vez |
| `/webhook criar nome origem:GitHub` | Cria um webhook para receber os eventos de um repositório |
| `/webhook listar` | Lista os webhooks do canal |
| `/webhook mover nome canal` | Passa o webhook para outro canal, com a mesma URL e token |
| `/webhook remover nome` | Remove o webhook, e o token deixa de funcionar |
| `/monitor adicionar endereco nome` | Checa `https://site.com` ou `tcp://host:porta` a cada minuto |
| `/monitor listar` | Mostra os monitores do canal e o status de cada um |
| `/monitor mover nome canal` | Passa o monitor para outro canal, com o status atual |
| `/monitor remover nome` | Remove o monitor |
| `/heartbeat criar nome intervalo` | Cria uma URL para sua rotina chamar e avisa se ela passar do intervalo (`30m`, `26h`, `8d`) sem dar sinal |
| `/heartbeat listar` | Mostra os heartbeats do canal e o último sinal de cada um |
| `/heartbeat mover nome canal` | Passa o heartbeat para outro canal, com a mesma URL |
| `/heartbeat remover nome` | Remove o heartbeat |
| `/canal mencionar cargo` | Menciona o cargo nas notificações de erro; sem cargo, para de mencionar |
| `/canal resumo ativo` | Liga ou desliga o resumo diário do canal |
| `/ping` | Verifica se o bot está online |

## 📨 Enviar uma notificação

```sh
curl -X POST "$WEBHOOK_URL" \
  -H "Authorization: Bearer $WEBHOOK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Novo pedido",
    "message": "Pedido #123 confirmado",
    "level": "success",
    "fields": [{ "name": "Total", "value": "R$ 150,00" }],
    "buttons": [{ "label": "Ver pedido", "url": "https://loja.exemplo.com/pedidos/123" }]
  }'
```

| Campo | Descrição |
| :--- | :--- |
| `title` | Título, até 256 caracteres |
| `message` | Texto, até 4096 caracteres; aceita a formatação do Discord |
| `level` | `info` (padrão), `success`, `warning` ou `error`: define a cor e o ícone |
| `url` | Link aberto ao clicar no título |
| `fields` | Até 25 dados em colunas, com `name` e `value`; use `"inline": false` para ocupar a linha inteira |
| `timestamp` | Horário do evento em ISO 8601, exibido no fuso de quem lê |
| `image` | URL pública de uma imagem |
| `buttons` | Até 5 botões com `label` e `url` |
| `silent` | `true` publica sem som |
| `groupKey` | Identifica o problema: `warning` e `error` com a mesma chave são agrupados mesmo com textos diferentes |
| `updateKey` | Identifica a mensagem: um novo envio com a mesma chave, em até 7 dias, atualiza a anterior |

Todos os campos são opcionais. Um JSON sem `title` e sem `message` é publicado como veio. Itens inválidos, como um link para `localhost`, são ignorados, e a notificação sai sem eles. Título, texto e `fields` somam até 6000 caracteres; os campos que passarem disso ficam de fora.

Para ver um exemplo do corpo ou testar a URL e o token sem publicar nada:

```sh
curl -X OPTIONS "$WEBHOOK_URL" -H "Authorization: Bearer $WEBHOOK_TOKEN"
```

| Resposta | Significado |
| :--- | :--- |
| `202` | Na fila de envio. Se o Discord falhar, o bot tenta de novo por cerca de 10 minutos |
| `400` | O corpo não é JSON |
| `401` | Webhook ou token inválido |
| `413` | Corpo maior que 1 MB |
| `429` | Mais de 120 requisições por minuto no mesmo webhook |
| `503` | Fila indisponível: tente de novo |

Quando o mesmo `warning` ou `error` se repete, o primeiro é publicado na hora e os idênticos dos 5 minutos seguintes viram uma única mensagem com o total. O `timestamp` não conta na comparação. Notificações `info` e `success` nunca são agrupadas.

### Atualizar uma mensagem

Envie a mesma `updateKey` para que "Deploy iniciado" vire "Deploy concluído" na mesma mensagem. O novo envio substitui o conteúdo inteiro. Quando a atualização muda para `error`, o bot publica uma mensagem nova e apaga a anterior, porque o Discord não notifica ninguém sobre edições. Envios com `updateKey` não são agrupados.

### Receber eventos do GitHub

Rode `/webhook criar` com a origem **GitHub** e preencha no repositório, em **Settings > Webhooks**, os dados que o bot mostrar. Ele avisa sobre pushes, pull requests, issues, releases e o resultado dos workflows; uma falha chega como `error`. Outros eventos são ignorados.

O segredo desses webhooks fica guardado no banco, porque o GitHub assina cada entrega em vez de enviar o token. Dos demais, o banco guarda só o hash.

A documentação interativa da API fica em `http://localhost:3001/api-docs` e só abre na própria máquina. Para vê-la em um servidor remoto, use `ssh -L 3001:localhost:3001 usuario@servidor`.

## ⏱️ Acompanhar backups e rotinas

Crie um heartbeat com um intervalo um pouco maior que o da rotina, como `26h` para algo diário, e chame a URL só quando ela terminar bem:

```sh
0 3 * * * /opt/backup.sh && curl -fsS --retry 3 -X POST https://hub.exemplo.com/heartbeats/ID
```

## 📅 Avisos das 9h

- **Certificado SSL** dos monitores `https://`: 7 dias antes de vencer e todo dia a partir de 3 dias.
- **Domínio** dos monitores HTTP: 30, 15 e 7 dias antes e todo dia a partir de 3 dias. A data vem da consulta pública (RDAP) ao registro de cada extensão. Algumas não a publicam: nesse caso não há aviso, e isso aparece no log.
- **Resumo diário**, nos canais em que foi ligado: eventos e erros de cada webhook, tempo no ar de cada monitor e situação dos heartbeats.

## ⚙️ Variáveis de ambiente

| Variável | Descrição | Exemplo |
| :--- | :--- | :--- |
| `DISCORD_BOT_TOKEN` | Token do bot | |
| `PUBLIC_URL` | Endereço público da API, usado na URL dos webhooks | `http://localhost:3000` |
| `API_BIND` | IP em que o compose abre a porta 3000; `0.0.0.0` libera para toda a rede | `127.0.0.1` |
| `TZ` | Fuso horário dos avisos das 9h | `America/Sao_Paulo` |
| `DB_HOST`, `DB_PORT` | Endereço do MySQL; o compose define os dois para a API | `localhost`, `3306` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Banco e credenciais da aplicação | `observer_db`, `observer_user` |
| `DB_ROOT_PASSWORD` | Senha do root do MySQL, usada só pelo compose | |
| `REDIS_HOST`, `REDIS_PORT` | Endereço do Redis; o compose define os dois para a API | `localhost`, `6379` |
| `REDIS_PASSWORD` | Senha do Redis | |

## 🧪 Testes

```sh
npm test                                                 # unitários
docker compose -f docker-compose.test.yml up -d --wait   # banco e fila descartáveis
npm run test:e2e
```

Teste de carga, com os dados de um webhook criado para isso (ele publica 100 mensagens no canal):

```sh
WEBHOOK_URL=... WEBHOOK_TOKEN=... docker compose -f docker-compose.k6.yml up
```

## 🗄️ Alterar o banco

Depois de mudar uma entidade, gere a migration e adicione a classe em `src/database/schema.ts`:

```sh
npm run typeorm -- migration:generate src/database/migrations/nome-da-mudanca
```
