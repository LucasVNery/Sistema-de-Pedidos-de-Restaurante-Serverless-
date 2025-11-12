# Exemplos de Requisição - Compatíveis com Todos os Terminais

## Método 1: PowerShell (Recomendado para Windows)

```powershell
# PowerShell
curl.exe -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos `
  -H "Content-Type: application/json" `
  -d '{\"cliente\":\"João\",\"itens\":[\"Pizza\",\"Refri\"],\"mesa\":5}'
```

Ou usando Invoke-WebRequest (nativo PowerShell):

```powershell
$body = @{
  cliente = "João"
  itens = @("Pizza", "Refri")
  mesa = 5
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos" `
  -Method POST `
  -Headers @{"Content-Type"="application/json"} `
  -Body $body
```

## Método 2: Git Bash (Windows)

```bash
# Git Bash - Usando arquivo temporário
echo '{"cliente":"João","itens":["Pizza","Refri"],"mesa":5}' > pedido.json
curl -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d @pedido.json
rm pedido.json
```

Ou em uma linha com escape correto:

```bash
# Git Bash - Aspas duplas com escape
curl -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d "{\"cliente\":\"João\",\"itens\":[\"Pizza\",\"Refri\"],\"mesa\":5}"
```

## Método 3: CMD (Prompt de Comando)

```cmd
curl -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos ^
  -H "Content-Type: application/json" ^
  -d "{\"cliente\":\"João\",\"itens\":[\"Pizza\",\"Refri\"],\"mesa\":5}"
```

## Método 4: Bash/Linux/Mac

```bash
curl -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{"cliente":"João","itens":["Pizza","Refri"],"mesa":5}'
```

## Método 5: Arquivo JSON (Funciona em todos)

Crie um arquivo `pedido-teste.json`:

```json
{
  "cliente": "João Silva",
  "itens": ["Pizza Margherita", "Refrigerante", "Sobremesa"],
  "mesa": 5
}
```

Depois execute (funciona em qualquer terminal):

```bash
curl -X POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d @pedido-teste.json
```

## Método 6: Node.js (Universal)

Crie um arquivo `fazer-pedido.js`:

```javascript
const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function fazerPedido() {
  // Ler a URL da API
  const configPath = path.join(__dirname, 'api-config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const apiUrl = config.apiUrl;

  const pedido = {
    cliente: "João Silva",
    itens: ["Pizza Margherita", "Refrigerante"],
    mesa: 5
  };

  try {
    console.log('Enviando pedido para:', apiUrl);
    console.log('Dados:', pedido);

    const response = await axios.post(apiUrl, pedido, {
      headers: { 'Content-Type': 'application/json' }
    });

    console.log('\n✅ Pedido criado com sucesso!');
    console.log('Status:', response.status);
    console.log('Resposta:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.error('❌ Erro:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Dados:', error.response.data);
    }
  }
}

fazerPedido();
```

Execute:

```bash
node fazer-pedido.js
```

## Resposta Esperada (Sucesso)

```json
{
  "message": "Pedido criado com sucesso",
  "pedido": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "cliente": "João",
    "itens": ["Pizza", "Refri"],
    "mesa": 5,
    "status": "PENDENTE",
    "criadoEm": "2025-11-12T20:30:00.000Z"
  }
}
```

## Testando com Postman/Insomnia

### URL
```
POST http://localhost:4566/restapis/ijtcnoziui/prod/_user_request_/pedidos
```

### Headers
```
Content-Type: application/json
```

### Body (raw JSON)
```json
{
  "cliente": "João Silva",
  "itens": ["Pizza", "Refri"],
  "mesa": 5
}
```

## Troubleshooting

### Erro: "Unexpected token e in JSON at position 0"

**Causa**: Aspas sendo interpretadas incorretamente pelo shell

**Solução**:
- Use o método com arquivo JSON (`-d @pedido.json`)
- Ou use PowerShell com `curl.exe` e escape as aspas (`\"`)
- Ou use o script Node.js

### Erro: "curl: (7) Failed to connect"

**Causa**: LocalStack não está rodando

**Solução**:
```bash
docker-compose up -d
```

### Erro: 404 Not Found

**Causa**: API Gateway não foi configurada ou API ID está incorreto

**Solução**:
```bash
npm run setup-api
# Pegue a nova URL do output
```
