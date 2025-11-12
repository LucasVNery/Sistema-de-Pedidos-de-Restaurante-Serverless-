# Exemplos de Requisições

## Criar Pedido via API Gateway

### Exemplo 1: Pedido Básico

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "João Silva",
    "itens": ["Pizza Margherita", "Refrigerante"],
    "mesa": 5
  }'
```

### Exemplo 2: Pedido Completo

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "Maria Santos",
    "itens": [
      "Hambúrguer Artesanal",
      "Batata Frita Grande",
      "Suco de Laranja",
      "Sobremesa do Dia"
    ],
    "mesa": 12
  }'
```

### Exemplo 3: Pedido Simples

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "Pedro Oliveira",
    "itens": ["Café Expresso"],
    "mesa": 3
  }'
```

## Exemplos de Validação (Devem Falhar)

### Pedido sem Cliente

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "itens": ["Pizza"],
    "mesa": 5
  }'
```

**Resposta esperada:** Erro 400 - Campo "cliente" é obrigatório

### Pedido sem Itens

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "João",
    "itens": [],
    "mesa": 5
  }'
```

**Resposta esperada:** Erro 400 - Campo "itens" deve ser um array não vazio

### Pedido sem Mesa

```bash
curl -X POST http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "João",
    "itens": ["Pizza"]
  }'
```

**Resposta esperada:** Erro 400 - Campo "mesa" é obrigatório

## Comandos AWS CLI

### Listar Todos os Pedidos

```bash
aws dynamodb scan \
  --table-name Pedidos \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Buscar Pedido Específico

```bash
aws dynamodb get-item \
  --table-name Pedidos \
  --key '{"id": {"S": "SEU_PEDIDO_ID"}}' \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Listar Mensagens na Fila SQS

```bash
aws sqs receive-message \
  --queue-url http://localhost:4566/000000000000/FilaPedidos \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Listar Comprovantes no S3

```bash
aws s3 ls s3://comprovantes-pedidos/comprovantes/ \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Baixar Comprovante Específico

```bash
aws s3 cp \
  s3://comprovantes-pedidos/comprovantes/pedido-{ID}.pdf \
  ./meu-comprovante.pdf \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Ver Tópicos SNS

```bash
aws sns list-topics \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

### Inscrever Email no SNS (Simulado)

```bash
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:000000000000:PedidosConcluidos \
  --protocol email \
  --notification-endpoint cozinha@restaurante.com \
  --endpoint-url http://localhost:4566 \
  --region us-east-1
```

## Usando PowerShell (Windows)

### Criar Pedido

```powershell
$body = @{
    cliente = "João Silva"
    itens = @("Pizza", "Refrigerante")
    mesa = 5
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos" `
  -Method Post `
  -Body $body `
  -ContentType "application/json"
```

## Usando Python

```python
import requests
import json

url = "http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos"

pedido = {
    "cliente": "João Silva",
    "itens": ["Pizza Margherita", "Refrigerante"],
    "mesa": 5
}

response = requests.post(url, json=pedido)
print(f"Status: {response.status_code}")
print(f"Resposta: {json.dumps(response.json(), indent=2)}")
```

## Usando Node.js/JavaScript

```javascript
const axios = require('axios');

const url = 'http://localhost:4566/restapis/{API_ID}/prod/_user_request_/pedidos';

const pedido = {
  cliente: 'João Silva',
  itens: ['Pizza Margherita', 'Refrigerante'],
  mesa: 5
};

axios.post(url, pedido)
  .then(response => {
    console.log('Status:', response.status);
    console.log('Resposta:', JSON.stringify(response.data, null, 2));
  })
  .catch(error => {
    console.error('Erro:', error.message);
  });
```

## Notas

- Substitua `{API_ID}` pelo ID real da sua API (disponível em `api-config.json`)
- Substitua `{ID}` pelo ID real do pedido
- Todas as requisições assumem que o LocalStack está rodando em `localhost:4566`
- Os exemplos usam credenciais de teste do LocalStack (`test`/`test`)
