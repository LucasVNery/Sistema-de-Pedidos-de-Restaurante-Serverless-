# Guia Rápido - Sistema de Pedidos

## Instalação e Execução

### Método 1: Automático (Recomendado)

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar LocalStack
docker-compose up -d

# Aguardar 10-15 segundos para o LocalStack inicializar

# 3. Executar setup completo (infraestrutura + deploy + API)
npm start
```

### Método 2: Passo a Passo

```bash
# 1. Instalar Dependências
npm install

# 2. Iniciar LocalStack
docker-compose up -d

# Aguarde 10-15 segundos para o LocalStack inicializar

# 3. Configurar Infraestrutura
npm run setup

# 4. Fazer Deploy das Lambdas
npm run deploy

# 5. Configurar API Gateway
npm run setup-api
```

## Testar o Sistema

```bash
npm test
```

## Fazer um Pedido Manualmente

Após o `npm run setup-api`, pegue a URL exibida e execute:

```bash
curl -X POST {URL_DA_API} \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "Maria",
    "itens": ["Hambúrguer", "Batata Frita", "Suco"],
    "mesa": 10
  }'
```

## Verificar Resultados

### Ver todos os pedidos:

```bash
aws dynamodb scan --table-name Pedidos \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Ver comprovantes gerados:

```bash
aws s3 ls s3://comprovantes-pedidos/comprovantes/ \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

## Limpar e Recomeçar

```bash
docker-compose down -v
```

Depois execute novamente os passos 2-5.

## Scripts de Diagnóstico

### Verificar se tudo está funcionando:

```bash
node scripts/diagnostico.js
```

Este script testa:
- Lambdas existentes
- Invocação direta da Lambda
- Requisição via API Gateway
- Fornece dicas de troubleshooting

### Limpar e redeployar Lambdas:

```bash
node scripts/cleanup-lambdas.js
npm run deploy
```

## Problemas Comuns

**Erro 502 Bad Gateway ou "Connection refused"**
- Causa: Problema de rede entre Docker containers
- Solução: As Lambdas já estão configuradas com `host.docker.internal:4566`
- Se persistir:
  ```bash
  node scripts/cleanup-lambdas.js
  npm run deploy
  ```

**Erro "Connection refused" do LocalStack**
- Verifique se o LocalStack está rodando: `docker ps`
- Aguarde mais alguns segundos após o `docker-compose up`
- Execute: `npm run check`

**Pedido não é processado (status fica "PENDENTE")**
- Verifique os logs: `docker logs localstack-pedidos`
- Execute novamente o deploy: `npm run deploy`
- Use o diagnóstico: `node scripts/diagnostico.js`

**API retorna erro 500**
- Execute: `node scripts/diagnostico.js` para ver o erro completo
- Verifique se as Lambdas estão deployadas: `npm run deploy`

**API não responde**
- Verifique se o setup-api foi executado: `npm run setup-api`
- Verifique se o arquivo `api-config.json` foi criado

## Estrutura de Pedido

```json
{
  "cliente": "Nome do Cliente",
  "itens": ["Item 1", "Item 2", "Item N"],
  "mesa": 5
}
```

Todos os campos são obrigatórios!
