# Sistema de Pedidos de Restaurante (Serverless)

Sistema de gerenciamento de pedidos online para restaurante utilizando arquitetura serverless com LocalStack.

## Descrição do Sistema

O sistema implementa um fluxo completo de pedidos:

1. **Cliente faz pedido** via API HTTP (POST /pedidos)
2. **Lambda valida e salva** o pedido no DynamoDB
3. **Mensagem é enviada** para fila SQS
4. **Lambda processa** a mensagem da fila
5. **Comprovante PDF é gerado** e salvo no S3
6. **Notificação é publicada** no SNS (requisito bônus)

## Arquitetura

```
APIGateway → LambdaCriarPedido → DynamoDB
                 ↓
               SQS → LambdaProcessarPedido → S3
                                    ↓
                                   SNS → NotificacaoParaCozinha
```

## Serviços AWS Utilizados

- **API Gateway**: Endpoint REST para receber pedidos
- **Lambda**: Duas funções para criar e processar pedidos
- **DynamoDB**: Armazenamento de pedidos
- **SQS**: Fila de mensagens para processamento assíncrono
- **S3**: Armazenamento de comprovantes em PDF
- **SNS**: Notificações de pedidos concluídos (bônus)

## Pré-requisitos

- Node.js 18+ instalado
- Docker e Docker Compose instalados
- LocalStack rodando

## Instalação

### 1. Instalar dependências

```bash
npm install
```

### 2. Iniciar LocalStack

Usando Docker Compose (recomendado):

```bash
docker-compose up -d
```

Ou usando Docker diretamente:

```bash
docker run -d --name localstack \
  -p 4566:4566 \
  -e SERVICES=dynamodb,sqs,s3,sns,lambda,apigateway,iam \
  localstack/localstack
```

Aguarde 10-15 segundos para o LocalStack inicializar completamente.

### 3. Verificar LocalStack

```bash
npm run check
```

Este comando verifica se todos os serviços necessários estão rodando.

## Configuração e Deploy

### Opção 1: Setup Automatizado (Recomendado)

Execute tudo de uma vez:

```bash
npm start
```

Este comando executa automaticamente:
1. Verificação do LocalStack
2. Configuração da infraestrutura
3. Deploy das Lambdas
4. Configuração do API Gateway

### Opção 2: Setup Manual

#### Passo 1: Configurar Infraestrutura

Cria os recursos: tabela DynamoDB, fila SQS, bucket S3 e tópico SNS.

```bash
npm run setup
```

#### Passo 2: Deploy das Funções Lambda

Faz o deploy das duas funções Lambda e configura o mapeamento de eventos SQS.

```bash
npm run deploy
```

#### Passo 3: Configurar API Gateway

Cria a API REST e conecta com a Lambda de criar pedido.

```bash
npm run setup-api
```

## Scripts NPM Disponíveis

| Comando | Descrição |
|---------|-----------|
| `npm run check` | Verifica se o LocalStack está rodando |
| `npm run setup` | Configura infraestrutura (DynamoDB, SQS, S3, SNS) |
| `npm run deploy` | Faz deploy das funções Lambda |
| `npm run setup-api` | Configura API Gateway |
| `npm start` | Executa todos os comandos acima em sequência |
| `npm test` | Executa testes completos do sistema |

## Scripts de Diagnóstico e Manutenção

| Script | Descrição |
|--------|-----------|
| `node scripts/diagnostico.js` | Diagnóstico completo do sistema |
| `node scripts/cleanup-lambdas.js` | Remove todas as Lambdas deployadas |

## Executando os Testes

Após a configuração completa, execute:

```bash
npm test
```

Este script irá:
1. Criar um pedido de teste via API Gateway
2. Verificar se o pedido foi salvo no DynamoDB
3. Aguardar o processamento via SQS
4. Verificar se o comprovante PDF foi gerado no S3
5. Verificar a configuração do SNS
6. Exibir estatísticas do sistema

## Testando Manualmente

### Criar um Pedido

Após executar `npm run setup-api`, a URL da API será exibida. Use-a para fazer requisições:

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "João Silva",
    "itens": ["Pizza Margherita", "Refrigerante"],
    "mesa": 5
  }'
```

### Verificar Pedido no DynamoDB

```bash
aws dynamodb scan --table-name Pedidos \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Listar Comprovantes no S3

```bash
aws s3 ls s3://comprovantes-pedidos/comprovantes/ \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Baixar Comprovante PDF

```bash
aws s3 cp s3://comprovantes-pedidos/comprovantes/pedido-{ID}.pdf ./comprovante.pdf \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

## Estrutura do Projeto

```
.
├── lambdas/
│   ├── criar-pedido/
│   │   └── index.js              # Lambda para criar pedidos
│   └── processar-pedido/
│       └── index.js              # Lambda para processar pedidos
├── scripts/
│   ├── check-localstack.js       # Verifica saúde do LocalStack
│   ├── setup-infra.js            # Configuração da infraestrutura
│   ├── deploy-lambdas.js         # Deploy das funções Lambda
│   ├── setup-api-gateway.js      # Configuração do API Gateway
│   ├── test-sistema.js           # Script de testes completo
│   ├── diagnostico.js            # Diagnóstico do sistema
│   └── cleanup-lambdas.js        # Remove Lambdas deployadas
├── docker-compose.yml            # Configuração do LocalStack
├── package.json
├── README.md
├── QUICK_START.md                # Guia rápido de início
├── apresentacao-arquitetura.md   # Documentação completa da arquitetura
└── diagrama-arquitetura.md       # Diagrama visual do sistema
```

## Schema do Pedido

### Request (POST /pedidos)

```json
{
  "cliente": "string (obrigatório)",
  "itens": ["string"] (array não vazio, obrigatório),
  "mesa": number (obrigatório)
}
```

### Response (Sucesso)

```json
{
  "message": "Pedido criado com sucesso",
  "pedido": {
    "id": "uuid",
    "cliente": "string",
    "itens": ["string"],
    "mesa": number,
    "status": "PENDENTE",
    "criadoEm": "ISO 8601 timestamp"
  }
}
```

### Objeto no DynamoDB (após processamento)

```json
{
  "id": "uuid",
  "cliente": "string",
  "itens": ["string"],
  "mesa": number,
  "status": "CONCLUIDO",
  "criadoEm": "ISO 8601 timestamp",
  "processadoEm": "ISO 8601 timestamp",
  "comprovante": "s3-key"
}
```

## Notificação SNS (Bônus)

Quando um pedido é processado, uma notificação é publicada no tópico SNS:

```json
{
  "TopicArn": "arn:aws:sns:us-east-1:000000000000:PedidosConcluidos",
  "Message": "Novo pedido concluído: {pedidoId}",
  "Subject": "Pedido Pronto!",
  "MessageAttributes": {
    "pedidoId": "{id}",
    "cliente": "{nome}",
    "mesa": "{numero}"
  }
}
```

## Troubleshooting

### Diagnóstico Automático

Execute o script de diagnóstico para identificar problemas:

```bash
node scripts/diagnostico.js
```

Este script verifica:
- Se as Lambdas existem e estão acessíveis
- Se a Lambda responde corretamente quando invocada diretamente
- Se a API Gateway está funcionando
- Fornece dicas de troubleshooting específicas

### Erro 502 Bad Gateway

**Sintoma**: API Gateway retorna erro 502 ou "Connection refused"

**Causa**: Problema de comunicação entre Docker containers

**Solução**: As Lambdas foram configuradas para usar `host.docker.internal:4566` em vez de `localhost:4566`. Se o problema persistir:

```bash
# Limpar Lambdas antigas
node scripts/cleanup-lambdas.js

# Redeployar com configuração correta
npm run deploy
```

**Nota técnica**: Lambdas executam dentro de containers Docker no LocalStack. Elas precisam usar `host.docker.internal` (Windows/Mac) ou o IP do host para acessar serviços LocalStack.

### LocalStack não está rodando

Verifique se o container está ativo:

```bash
docker ps | grep localstack
```

Se não estiver rodando:

```bash
docker-compose up -d
```

### Erro ao criar recursos

Certifique-se de que o LocalStack está completamente inicializado (aguarde 10-15 segundos após o `docker-compose up`).

Verifique a saúde do LocalStack:

```bash
curl http://localhost:4566/_localstack/health
```

### Pedido não é processado (fica em PENDENTE)

**Possíveis causas**:
1. Lambda ProcessarPedido não está deployada
2. Event Source Mapping entre SQS e Lambda não está configurado
3. Lambda está com erro de endpoint

**Solução**:

```bash
# Ver logs detalhados
docker logs localstack-pedidos

# Redeployar Lambdas
npm run deploy

# Testar com diagnóstico
node scripts/diagnostico.js
```

### Lambda não encontrada ou erro ao invocar

Execute novamente o deploy:

```bash
npm run deploy
```

### API retorna erro 500

Execute o diagnóstico para ver o erro completo:

```bash
node scripts/diagnostico.js
```

Verifique se o endpoint das Lambdas está configurado corretamente em `scripts/deploy-lambdas.js`:

```javascript
Environment: {
  Variables: {
    AWS_ENDPOINT: 'http://host.docker.internal:4566',
    QUEUE_URL: 'http://host.docker.internal:4566/000000000000/FilaPedidos'
  }
}
```

## Limpeza

Para remover todos os recursos e parar o LocalStack:

```bash
docker-compose down
```

Para remover também os volumes:

```bash
docker-compose down -v
```

## Autor

Atividade G2 - Computação em Nuvem

## Licença

Este projeto foi desenvolvido para fins acadêmicos.
