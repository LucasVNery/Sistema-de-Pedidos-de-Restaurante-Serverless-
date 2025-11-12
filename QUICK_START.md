# Guia Rápido - Sistema de Pedidos

## Instalação e Execução em 5 Passos

### 1. Instalar Dependências

```bash
npm install
```

### 2. Iniciar LocalStack

```bash
docker-compose up -d
```

Aguarde 10-15 segundos para o LocalStack inicializar.

### 3. Configurar Infraestrutura

```bash
npm run setup
```

### 4. Fazer Deploy das Lambdas

```bash
npm run deploy
```

### 5. Configurar API Gateway

```bash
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

## Problemas Comuns

**Erro "Connection refused"**
- Verifique se o LocalStack está rodando: `docker ps`
- Aguarde mais alguns segundos após o `docker-compose up`

**Pedido não é processado**
- Verifique os logs: `docker logs localstack-pedidos`
- Execute novamente o deploy: `npm run deploy`

**API não responde**
- Verifique se o setup-api foi executado: `npm run setup-api`
- Verifique o arquivo `api-config.json` foi criado

## Estrutura de Pedido

```json
{
  "cliente": "Nome do Cliente",
  "itens": ["Item 1", "Item 2", "Item N"],
  "mesa": 5
}
```

Todos os campos são obrigatórios!
