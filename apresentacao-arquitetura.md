# Apresentação - Arquitetura Serverless de Pedidos

## 📊 Diagrama da Solução

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                    ARQUITETURA SERVERLESS - SISTEMA DE PEDIDOS           ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

                              ┌─────────────┐
                              │   CLIENTE   │
                              │   (HTTP)    │
                              └──────┬──────┘
                                     │
                                     │ POST /pedidos
                                     │ { "cliente": "João",
                                     │   "itens": ["Pizza"],
                                     │   "mesa": 5 }
                                     │
                                     ▼
        ╔════════════════════════════════════════════════════════╗
        ║          1️⃣  API GATEWAY (REST API)                    ║
        ║  ┌──────────────────────────────────────────────────┐  ║
        ║  │  Endpoint: POST /pedidos                         │  ║
        ║  │  Integração: AWS_PROXY                           │  ║
        ║  │  Sem autenticação (demo)                         │  ║
        ║  └──────────────────────────────────────────────────┘  ║
        ╚════════════════════════════════════════════════════════╝
                                     │
                    ┌────────────────┴────────────────┐
                    │ Invoca Lambda automaticamente   │
                    └────────────────┬────────────────┘
                                     ▼
        ╔════════════════════════════════════════════════════════╗
        ║      2️⃣  LAMBDA: CriarPedidoFunction                   ║
        ║  ┌──────────────────────────────────────────────────┐  ║
        ║  │  Runtime: Node.js 18.x                           │  ║
        ║  │  Handler: index.handler                          │  ║
        ║  │  Timeout: 30s                                    │  ║
        ║  │                                                  │  ║
        ║  │  Responsabilidades:                              │  ║
        ║  │  • Validar dados do pedido                       │  ║
        ║  │  • Gerar UUID                                    │  ║
        ║  │  • Persistir no DynamoDB                         │  ║
        ║  │  • Enviar para fila SQS                          │  ║
        ║  └──────────────────────────────────────────────────┘  ║
        ╚════════════════════════════════════════════════════════╝
                    │                            │
        ┌───────────┘                            └───────────┐
        │                                                    │
        │ PutCommand                          SendMessageCommand
        │                                                    │
        ▼                                                    ▼
╔═══════════════════════════╗                  ╔═══════════════════════════╗
║  3️⃣  DYNAMODB              ║                  ║  4️⃣  SQS (Fila)           ║
║                           ║                  ║                           ║
║  Tabela: Pedidos          ║                  ║  Nome: FilaPedidos        ║
║  Primary Key: id (String) ║                  ║  Tipo: Standard Queue     ║
║                           ║                  ║                           ║
║  Registro criado:         ║                  ║  Mensagem enfileirada:    ║
║  {                        ║                  ║  {                        ║
║    "id": "uuid-123",      ║                  ║    "pedidoId": "uuid",    ║
║    "cliente": "João",     ║                  ║    "cliente": "João",     ║
║    "itens": ["Pizza"],    ║                  ║    "mesa": 5              ║
║    "mesa": 5,             ║                  ║  }                        ║
║    "status": "PENDENTE",  ║                  ║                           ║
║    "criadoEm": "2025..." ║                  ║  Retry automático         ║
║  }                        ║                  ║  Processamento em batch   ║
╚═══════════════════════════╝                  ╚═══════════════════════════╝
                                                              │
                                    ┌─────────────────────────┘
                                    │ Event Source Mapping
                                    │ (Trigger automático)
                                    │ BatchSize: 10
                                    │
                                    ▼
        ╔════════════════════════════════════════════════════════╗
        ║    5️⃣  LAMBDA: ProcessarPedidoFunction                 ║
        ║  ┌──────────────────────────────────────────────────┐  ║
        ║  │  Runtime: Node.js 18.x                           │  ║
        ║  │  Handler: index.handler                          │  ║
        ║  │  Timeout: 30s                                    │  ║
        ║  │                                                  │  ║
        ║  │  Responsabilidades:                              │  ║
        ║  │  • Buscar dados completos do DynamoDB            │  ║
        ║  │  • Gerar PDF do comprovante                      │  ║
        ║  │  • Salvar PDF no S3                              │  ║
        ║  │  • Atualizar status no DynamoDB                  │  ║
        ║  │  • Publicar notificação no SNS                   │  ║
        ║  └──────────────────────────────────────────────────┘  ║
        ╚════════════════════════════════════════════════════════╝
                                     │
            ┌────────────────────────┼────────────────────────┐
            │                        │                        │
            ▼                        │                        │
╔═══════════════════════════╗        │                        │
║  6️⃣  DYNAMODB              ║        │                        │
║                           ║        │                        │
║  GetCommand               ║        │                        │
║  Busca pedido por ID      ║        │                        │
║                           ║        │                        │
║  Retorna:                 ║        │                        │
║  {                        ║        │                        │
║    "id": "uuid-123",      ║        │                        │
║    "cliente": "João",     ║        │                        │
║    "itens": ["Pizza"],    ║        │                        │
║    "mesa": 5,             ║        │                        │
║    "status": "PENDENTE"   ║        │                        │
║  }                        ║        │                        │
╚═══════════════════════════╝        │                        │
            │                        │                        │
            └─────────┐              │                        │
                      ▼              │                        │
           ┌────────────────────┐    │                        │
           │  7️⃣  Gera PDF       │    │                        │
           │  (PDFKit)          │    │                        │
           │                    │    │                        │
           │  - Cabeçalho       │    │                        │
           │  - Dados do pedido │    │                        │
           │  - Lista de itens  │    │                        │
           │  - Rodapé          │    │                        │
           │                    │    │                        │
           │  Retorna: Buffer   │    │                        │
           └─────────┬──────────┘    │                        │
                     │               │                        │
                     │ PutObjectCommand                       │
                     │               │                        │
                     ▼               │                        │
        ╔═══════════════════════════╗│                        │
        ║  8️⃣  S3 BUCKET             ║│                        │
        ║                           ║│                        │
        ║  Bucket:                  ║│                        │
        ║  comprovantes-pedidos     ║│                        │
        ║                           ║│                        │
        ║  Arquivo salvo:           ║│                        │
        ║  comprovantes/            ║│                        │
        ║    pedido-uuid-123.pdf    ║│                        │
        ║                           ║│                        │
        ║  ContentType:             ║│                        │
        ║  application/pdf          ║│                        │
        ╚═══════════════════════════╝│                        │
                     │               │                        │
                     │ S3 Key        │                        │
                     │               │                        │
                     └───────────────┤                        │
                                     │ UpdateCommand          │
                                     │                        │
                                     ▼                        │
                        ╔═══════════════════════════╗         │
                        ║  9️⃣  DYNAMODB              ║         │
                        ║                           ║         │
                        ║  UpdateCommand            ║         │
                        ║  Atualiza pedido:         ║         │
                        ║  {                        ║         │
                        ║    "status": "CONCLUIDO", ║         │
                        ║    "processadoEm": "...", ║         │
                        ║    "comprovante":         ║         │
                        ║      "s3-key"             ║         │
                        ║  }                        ║         │
                        ╚═══════════════════════════╝         │
                                     │                        │
                                     │                        │ PublishCommand
                                     │                        │
                                     │                        ▼
                                     │            ╔═══════════════════════════╗
                                     │            ║  🔟 SNS (Notificações)     ║
                                     │            ║                           ║
                                     │            ║  Tópico:                  ║
                                     │            ║  PedidosConcluidos        ║
                                     │            ║                           ║
                                     │            ║  Notificação enviada:     ║
                                     │            ║  Subject:                 ║
                                     │            ║    "Pedido Pronto!"       ║
                                     │            ║  Message:                 ║
                                     │            ║    "Novo pedido           ║
                                     │            ║     concluído: uuid-123"  ║
                                     │            ║                           ║
                                     │            ║  Assinantes podem ser:    ║
                                     │            ║  - Email                  ║
                                     │            ║  - SMS                    ║
                                     │            ║  - Outras Lambdas         ║
                                     │            ╚═══════════════════════════╝
                                     │                        │
                                     └────────────┬───────────┘
                                                  │
                                                  ▼
                                          ✅ PROCESSO COMPLETO
                                          Pedido criado, processado,
                                          comprovante gerado e
                                          notificação enviada!

┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                           DEPLOY DAS LAMBDAS                             ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

Script: deploy-lambdas.js

        ┌──────────────────────────────────────┐
        │  📦 ARCHIVER                         │
        │                                      │
        │  Compacta código + dependências      │
        │  em arquivos ZIP                     │
        │                                      │
        │  Entrada:                            │
        │  • lambdas/criar-pedido/             │
        │    - index.js                        │
        │    - node_modules/                   │
        │                                      │
        │  • lambdas/processar-pedido/         │
        │    - index.js                        │
        │    - node_modules/                   │
        │                                      │
        │  Saída:                              │
        │  • dist/criar-pedido.zip             │
        │  • dist/processar-pedido.zip         │
        └──────────────┬───────────────────────┘
                       │
                       │ Upload via AWS SDK
                       │
                       ▼
        ┌──────────────────────────────────────┐
        │  ☁️  AWS LAMBDA                       │
        │                                      │
        │  CreateFunctionCommand               │
        │  • CriarPedidoFunction               │
        │  • ProcessarPedidoFunction           │
        │                                      │
        │  Configurações:                      │
        │  • Runtime: nodejs18.x               │
        │  • Timeout: 30s                      │
        │  • Memory: 128MB (padrão)            │
        │  • Role: lambda-execution-role       │
        └──────────────────────────────────────┘
```

---

## 🔧 Explicação Detalhada dos Serviços

### 1️⃣ API Gateway

**O que é:**
Amazon API Gateway é um serviço gerenciado que permite criar, publicar e gerenciar APIs REST e WebSocket em qualquer escala.

**Por que foi utilizado:**
- **Ponto de entrada HTTP**: Expõe as funções Lambda como endpoints HTTP REST
- **Integração nativa**: Conecta-se diretamente com Lambda sem necessidade de servidor intermediário
- **Escalabilidade automática**: Suporta milhares de requisições simultâneas
- **Custo zero quando ocioso**: Paga-se apenas por requisição processada

**Como foi implementado:**

```javascript
// scripts/setup-api-gateway.js

// 1. Criar API REST
const createApiCommand = new CreateRestApiCommand({
  name: 'PedidosAPI',
  description: 'API para gerenciar pedidos do restaurante',
  endpointConfiguration: {
    types: ['REGIONAL']  // API regional (mais rápida para região específica)
  }
});
const apiResult = await apiGatewayClient.send(createApiCommand);

// 2. Criar recurso /pedidos
const createResourceCommand = new CreateResourceCommand({
  restApiId: apiId,
  parentId: rootResourceId,
  pathPart: 'pedidos'
});

// 3. Adicionar método POST
const putMethodCommand = new PutMethodCommand({
  restApiId: apiId,
  resourceId: pedidosResourceId,
  httpMethod: 'POST',
  authorizationType: 'NONE'  // Sem autenticação (apenas para demo)
});

// 4. Integrar com Lambda (AWS_PROXY)
const putIntegrationCommand = new PutIntegrationCommand({
  restApiId: apiId,
  resourceId: pedidosResourceId,
  httpMethod: 'POST',
  type: 'AWS_PROXY',  // Proxy: repassa evento completo para Lambda
  integrationHttpMethod: 'POST',
  uri: `arn:aws:apigateway:us-east-1:lambda:path/2015-03-31/functions/${LAMBDA_ARN}/invocations`
});

// 5. Fazer deploy em stage "prod"
const createDeploymentCommand = new CreateDeploymentCommand({
  restApiId: apiId,
  stageName: 'prod'
});
```

**Resultado:**
- Endpoint disponível: `POST http://localhost:4566/restapis/{api-id}/prod/_user_request_/pedidos`

---

### 2️⃣ AWS Lambda

**O que é:**
AWS Lambda é um serviço de computação serverless que executa código em resposta a eventos, sem necessidade de provisionar ou gerenciar servidores.

**Por que foi utilizado:**
- **Serverless**: Não precisa gerenciar infraestrutura
- **Escalabilidade automática**: Escala de 0 a milhares de execuções concorrentes
- **Modelo de pagamento**: Paga-se apenas pelo tempo de execução (milissegundos)
- **Event-driven**: Responde a eventos de outros serviços AWS (API Gateway, SQS)

**Funções implementadas:**

#### Lambda 1: CriarPedidoFunction

```javascript
// lambdas/criar-pedido/index.js

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const { v4: uuidv4 } = require('uuid');

exports.handler = async (event) => {
  // 1. Parse do body (API Gateway envia como string)
  let pedido;
  if (typeof event.body === 'string') {
    pedido = JSON.parse(event.body);
  } else {
    pedido = event;
  }

  // 2. Validação
  const validationErrors = validarPedido(pedido);
  if (validationErrors.length > 0) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Dados inválidos', details: validationErrors })
    };
  }

  // 3. Criar pedido com UUID
  const pedidoId = uuidv4();
  const pedidoCompleto = {
    id: pedidoId,
    cliente: pedido.cliente,
    itens: pedido.itens,
    mesa: pedido.mesa,
    status: 'PENDENTE',
    criadoEm: new Date().toISOString()
  };

  // 4. Salvar no DynamoDB
  await docClient.send(new PutCommand({
    TableName: 'Pedidos',
    Item: pedidoCompleto
  }));

  // 5. Enviar para fila SQS
  await sqsClient.send(new SendMessageCommand({
    QueueUrl: 'http://localhost:4566/000000000000/FilaPedidos',
    MessageBody: JSON.stringify({
      pedidoId: pedidoId,
      cliente: pedido.cliente,
      mesa: pedido.mesa
    })
  }));

  // 6. Retornar sucesso
  return {
    statusCode: 201,
    body: JSON.stringify({
      message: 'Pedido criado com sucesso',
      pedido: pedidoCompleto
    })
  };
};
```

#### Lambda 2: ProcessarPedidoFunction

```javascript
// lambdas/processar-pedido/index.js

exports.handler = async (event) => {
  // Processar cada mensagem do batch SQS
  for (const record of event.Records) {
    const mensagem = JSON.parse(record.body);
    const pedidoId = mensagem.pedidoId;

    // 1. Buscar pedido completo no DynamoDB
    const result = await docClient.send(new GetCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId }
    }));
    const pedido = result.Item;

    // 2. Gerar PDF do comprovante
    const pdfBuffer = await gerarComprovantePDF(pedido);

    // 3. Salvar PDF no S3
    const s3Key = `comprovantes/pedido-${pedidoId}.pdf`;
    await s3Client.send(new PutObjectCommand({
      Bucket: 'comprovantes-pedidos',
      Key: s3Key,
      Body: pdfBuffer,
      ContentType: 'application/pdf'
    }));

    // 4. Atualizar status no DynamoDB
    await docClient.send(new UpdateCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId },
      UpdateExpression: 'SET #status = :status, #processadoEm = :processadoEm, #comprovante = :comprovante',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#processadoEm': 'processadoEm',
        '#comprovante': 'comprovante'
      },
      ExpressionAttributeValues: {
        ':status': 'CONCLUIDO',
        ':processadoEm': new Date().toISOString(),
        ':comprovante': s3Key
      }
    }));

    // 5. Publicar notificação no SNS
    await snsClient.send(new PublishCommand({
      TopicArn: 'arn:aws:sns:us-east-1:000000000000:PedidosConcluidos',
      Message: `Novo pedido concluído: ${pedidoId}`,
      Subject: 'Pedido Pronto!',
      MessageAttributes: {
        pedidoId: { DataType: 'String', StringValue: pedidoId },
        cliente: { DataType: 'String', StringValue: pedido.cliente },
        mesa: { DataType: 'Number', StringValue: String(pedido.mesa) }
      }
    }));
  }

  return { statusCode: 200, body: 'Processado com sucesso' };
};
```

**Deploy das Lambdas:**

```javascript
// scripts/deploy-lambdas.js

const createFunctionCommand = new CreateFunctionCommand({
  FunctionName: 'CriarPedidoFunction',
  Runtime: 'nodejs18.x',
  Role: roleArn,
  Handler: 'index.handler',
  Code: {
    ZipFile: zipContent  // Código compactado pelo Archiver
  },
  Timeout: 30,
  Environment: {
    Variables: {
      AWS_ENDPOINT: 'http://localhost:4566'
    }
  }
});
```

---

### 3️⃣ Amazon DynamoDB

**O que é:**
Amazon DynamoDB é um banco de dados NoSQL serverless, totalmente gerenciado, com latência de milissegundos em qualquer escala.

**Por que foi utilizado:**
- **Serverless**: Não precisa gerenciar infraestrutura de banco
- **Alta performance**: Latência consistente de milissegundos
- **Escalabilidade**: Escala automaticamente conforme demanda
- **Modelo chave-valor**: Ideal para acesso direto por ID do pedido
- **Integração nativa**: SDK oficial AWS para todas as operações

**Como foi implementado:**

```javascript
// Configuração do cliente DynamoDB
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');

const dynamoClient = new DynamoDBClient({
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
});

const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Operação 1: Inserir pedido (PutCommand)
const putCommand = new PutCommand({
  TableName: 'Pedidos',
  Item: {
    id: 'uuid-123',           // Primary Key
    cliente: 'João Silva',
    itens: ['Pizza Margherita', 'Refrigerante'],
    mesa: 5,
    status: 'PENDENTE',
    criadoEm: '2025-11-12T10:30:00Z'
  }
});
await docClient.send(putCommand);

// Operação 2: Buscar pedido (GetCommand)
const getCommand = new GetCommand({
  TableName: 'Pedidos',
  Key: { id: 'uuid-123' }
});
const result = await docClient.send(getCommand);
const pedido = result.Item;

// Operação 3: Atualizar status (UpdateCommand)
const updateCommand = new UpdateCommand({
  TableName: 'Pedidos',
  Key: { id: 'uuid-123' },
  UpdateExpression: 'SET #status = :status, #processadoEm = :processadoEm',
  ExpressionAttributeNames: {
    '#status': 'status',
    '#processadoEm': 'processadoEm'
  },
  ExpressionAttributeValues: {
    ':status': 'CONCLUIDO',
    ':processadoEm': '2025-11-12T10:35:00Z'
  }
});
await docClient.send(updateCommand);
```

**Estrutura da Tabela:**
- **Nome**: Pedidos
- **Primary Key**: `id` (String) - UUID do pedido
- **Atributos**:
  - `cliente`: String - Nome do cliente
  - `itens`: List - Array de strings com os itens
  - `mesa`: Number - Número da mesa
  - `status`: String - PENDENTE | CONCLUIDO
  - `criadoEm`: String - ISO 8601 timestamp
  - `processadoEm`: String (opcional) - Quando foi processado
  - `comprovante`: String (opcional) - Chave S3 do PDF

---

### 4️⃣ Amazon SQS (Simple Queue Service)

**O que é:**
Amazon SQS é um serviço de filas de mensagens totalmente gerenciado que permite desacoplar e escalar microsserviços, sistemas distribuídos e aplicações serverless.

**Por que foi utilizado:**
- **Desacoplamento**: Separa a criação do processamento do pedido
- **Confiabilidade**: Garante que mensagens não sejam perdidas
- **Retry automático**: Reprocessa mensagens em caso de falha
- **Escalabilidade**: Suporta milhões de mensagens
- **Processamento assíncrono**: Pedidos são processados em background

**Como foi implementado:**

```javascript
// 1. Enviar mensagem para a fila (Lambda CriarPedido)
const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');

const sqsClient = new SQSClient({
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' }
});

const QUEUE_URL = 'http://localhost:4566/000000000000/FilaPedidos';

// Enviar mensagem
const sendMessageCommand = new SendMessageCommand({
  QueueUrl: QUEUE_URL,
  MessageBody: JSON.stringify({
    pedidoId: 'uuid-123',
    cliente: 'João Silva',
    mesa: 5
  })
});
await sqsClient.send(sendMessageCommand);

// 2. Receber mensagens (Lambda ProcessarPedido)
exports.handler = async (event) => {
  // SQS envia mensagens em batch
  for (const record of event.Records) {
    // Cada record é uma mensagem da fila
    const mensagem = JSON.parse(record.body);
    const pedidoId = mensagem.pedidoId;

    // Processar mensagem...
  }
};

// 3. Event Source Mapping (conecta SQS à Lambda)
const createMappingCommand = new CreateEventSourceMappingCommand({
  EventSourceArn: 'arn:aws:sqs:us-east-1:000000000000:FilaPedidos',
  FunctionName: 'ProcessarPedidoFunction',
  BatchSize: 10,        // Processa até 10 mensagens por vez
  Enabled: true
});
```

**Fluxo de funcionamento:**
1. Lambda CriarPedido → Envia mensagem para fila
2. SQS armazena mensagem de forma durável
3. Event Source Mapping "puxa" mensagens da fila
4. Lambda ProcessarPedido é invocada automaticamente
5. Se processar com sucesso → mensagem deletada da fila
6. Se falhar → mensagem volta para fila (retry)

---

### 5️⃣ Amazon S3 (Simple Storage Service)

**O que é:**
Amazon S3 é um serviço de armazenamento de objetos que oferece escalabilidade, disponibilidade de dados, segurança e performance.

**Por que foi utilizado:**
- **Armazenamento de arquivos**: Ideal para guardar PDFs dos comprovantes
- **Durabilidade**: 99.999999999% (11 noves) de durabilidade
- **Escalabilidade ilimitada**: Armazena quantos arquivos forem necessários
- **Custo baixo**: Paga-se apenas pelo armazenamento utilizado
- **Acesso via URL**: PDFs podem ser acessados via link (com permissões)

**Como foi implementado:**

```javascript
// Configuração do cliente S3
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  forcePathStyle: true  // Necessário para LocalStack
});

const BUCKET_NAME = 'comprovantes-pedidos';

// Gerar PDF (usando PDFKit)
async function gerarComprovantePDF(pedido) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    // Criar conteúdo do PDF
    doc.fontSize(20).text('COMPROVANTE DE PEDIDO', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text('Restaurante Local', { align: 'center' });
    doc.moveDown(2);

    doc.fontSize(14).text(`Pedido ID: ${pedido.id}`);
    doc.moveDown();
    doc.fontSize(12).text(`Cliente: ${pedido.cliente}`);
    doc.text(`Mesa: ${pedido.mesa}`);
    doc.text(`Status: ${pedido.status}`);
    doc.moveDown();

    doc.fontSize(14).text('Itens do Pedido:');
    pedido.itens.forEach((item, index) => {
      doc.fontSize(12).text(`${index + 1}. ${item}`);
    });

    doc.end();
  });
}

// Salvar PDF no S3
const pdfBuffer = await gerarComprovantePDF(pedido);
const s3Key = `comprovantes/pedido-${pedidoId}.pdf`;

const putObjectCommand = new PutObjectCommand({
  Bucket: BUCKET_NAME,
  Key: s3Key,                           // Caminho do arquivo no bucket
  Body: pdfBuffer,                      // Conteúdo do arquivo (Buffer)
  ContentType: 'application/pdf'        // Tipo MIME
});

await s3Client.send(putObjectCommand);
console.log(`PDF salvo em: ${BUCKET_NAME}/${s3Key}`);
```

**Estrutura no S3:**
```
Bucket: comprovantes-pedidos
└── comprovantes/
    ├── pedido-uuid-123.pdf
    ├── pedido-uuid-456.pdf
    └── pedido-uuid-789.pdf
```

---

### 6️⃣ Amazon SNS (Simple Notification Service)

**O que é:**
Amazon SNS é um serviço de mensagens pub/sub (publicação/assinatura) totalmente gerenciado para comunicação entre aplicações e pessoas.

**Por que foi utilizado:**
- **Notificações**: Avisa quando pedidos são concluídos
- **Fan-out**: Uma mensagem pode ser enviada para múltiplos assinantes
- **Múltiplos protocolos**: Email, SMS, HTTP, Lambda, SQS
- **Desacoplamento**: Sistemas podem se inscrever sem conhecer o publicador

**Como foi implementado:**

```javascript
// Configuração do cliente SNS
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const snsClient = new SNSClient({
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' }
});

const SNS_TOPIC_ARN = 'arn:aws:sns:us-east-1:000000000000:PedidosConcluidos';

// Publicar notificação quando pedido é concluído
const publishCommand = new PublishCommand({
  TopicArn: SNS_TOPIC_ARN,
  Message: `Novo pedido concluído: ${pedidoId}`,
  Subject: 'Pedido Pronto!',
  MessageAttributes: {
    pedidoId: {
      DataType: 'String',
      StringValue: pedidoId
    },
    cliente: {
      DataType: 'String',
      StringValue: pedido.cliente
    },
    mesa: {
      DataType: 'Number',
      StringValue: String(pedido.mesa)
    }
  }
});

const result = await snsClient.send(publishCommand);
console.log('Notificação publicada:', result.MessageId);
```

**Possíveis assinantes do tópico:**
- **Email**: Gerente recebe email quando pedido é concluído
- **SMS**: Garçom recebe SMS na mesa X
- **Lambda**: Outra função processa a notificação
- **HTTP endpoint**: Sistema externo é notificado

---

### 7️⃣ Archiver

**O que é:**
Archiver é uma biblioteca Node.js para criar arquivos compactados (ZIP, TAR, etc.) de forma programática e eficiente.

**Por que foi utilizado:**
- **Deploy de Lambdas**: AWS Lambda requer código em formato ZIP
- **Incluir dependências**: Empacota node_modules junto com o código
- **Automação**: Elimina necessidade de compactar manualmente
- **Compressão otimizada**: Level 9 (máxima compressão)

**Como foi implementado:**

```javascript
// scripts/deploy-lambdas.js

const archiver = require('archiver');
const fs = require('fs');
const path = require('path');

async function criarZipLambda(lambdaPath, zipName) {
  const zipPath = path.join(__dirname, '..', 'dist', zipName);

  return new Promise((resolve, reject) => {
    // 1. Criar stream de saída (arquivo ZIP)
    const output = fs.createWriteStream(zipPath);

    // 2. Criar instância do archiver
    const archive = archiver('zip', {
      zlib: { level: 9 }  // Máxima compressão
    });

    // 3. Eventos
    output.on('close', () => {
      console.log(`ZIP criado: ${zipPath} (${archive.pointer()} bytes)`);
      resolve(zipPath);
    });

    archive.on('error', (err) => {
      reject(err);
    });

    // 4. Conectar archive ao output
    archive.pipe(output);

    // 5. Adicionar todos os arquivos do diretório da Lambda
    // false = não criar pasta raiz dentro do ZIP
    archive.directory(lambdaPath, false);

    // 6. Finalizar (compactar)
    archive.finalize();
  });
}

// Uso:
const criarPedidoZip = await criarZipLambda(
  path.join(__dirname, '..', 'lambdas', 'criar-pedido'),
  'criar-pedido.zip'
);

// Estrutura do ZIP gerado:
// criar-pedido.zip
// ├── index.js
// ├── package.json
// └── node_modules/
//     ├── @aws-sdk/
//     ├── uuid/
//     └── ...
```

**Processo completo de deploy:**
1. Archiver compacta código + node_modules → ZIP
2. Lê conteúdo do ZIP como Buffer
3. Envia Buffer via CreateFunctionCommand para Lambda
4. Lambda descompacta e executa código

---

## ☁️ Serverless - Conceito e Implementação

### O que é Serverless?

**Definição:**
Serverless (sem servidor) é um modelo de computação em nuvem onde o provedor gerencia completamente a infraestrutura, permitindo que desenvolvedores foquem apenas no código.

**Características principais:**

1. **Sem gerenciamento de servidores**
   - Não precisa provisionar, configurar ou manter servidores
   - Provedor cuida de SO, atualizações, patches, escalabilidade

2. **Escalabilidade automática**
   - Escala de 0 a milhares de instâncias automaticamente
   - Responde à demanda em tempo real

3. **Pagamento por uso**
   - Cobra-se apenas pelo tempo de execução (milissegundos)
   - Custo zero quando não há requisições

4. **Event-driven (orientado a eventos)**
   - Código executado em resposta a eventos
   - Eventos: HTTP requests, mensagens em fila, uploads em S3, etc.

5. **Alta disponibilidade**
   - Provedor garante redundância e failover
   - SLA de 99.9% ou superior

### Como foi implementado no projeto

**Serviços serverless utilizados:**

```
┌──────────────────────────────────────────────────────────────┐
│                 ARQUITETURA SERVERLESS                       │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ✅ API Gateway        → Serverless (gerenciado pela AWS)    │
│  ✅ Lambda             → Serverless (gerenciado pela AWS)    │
│  ✅ DynamoDB           → Serverless (gerenciado pela AWS)    │
│  ✅ SQS                → Serverless (gerenciado pela AWS)    │
│  ✅ S3                 → Serverless (gerenciado pela AWS)    │
│  ✅ SNS                → Serverless (gerenciado pela AWS)    │
│                                                              │
│  ❌ Nenhum servidor EC2 ou container gerenciado manualmente  │
└──────────────────────────────────────────────────────────────┘
```

### Benefícios no projeto

**1. Custo otimizado:**
```javascript
// Exemplo de custo (valores hipotéticos AWS):

// TRADICIONAL (EC2 24/7):
// - Servidor EC2 t3.small: $15/mês
// - RDS MySQL db.t3.micro: $12/mês
// Total: $27/mês (mesmo sem uso)

// SERVERLESS:
// - Lambda: 1 milhão req/mês gratuitas
// - DynamoDB: 25GB gratuitos
// - API Gateway: 1 milhão req/mês gratuitas
// - S3: Primeiros 5GB gratuitos
// Total: $0 para baixo volume, escala com uso real
```

**2. Escalabilidade automática:**
```javascript
// Cenário: Restaurante tem pico no horário de almoço

// 11h - 12h: 10 pedidos/minuto
// → Lambda escala para 10 execuções concorrentes

// 12h - 13h: 100 pedidos/minuto (pico)
// → Lambda escala para 100 execuções concorrentes

// 14h - 18h: 2 pedidos/minuto
// → Lambda escala para 2 execuções concorrentes

// Sem necessidade de provisionar para pico máximo!
```

**3. Alta disponibilidade:**
```javascript
// Todos os serviços são multi-AZ (availability zone)
// Se um data center falha, outro assume automaticamente
// SLA: 99.9% de disponibilidade
```

**4. Desenvolvimento focado no negócio:**
```javascript
// SEM Serverless: Tempo gasto com infraestrutura
// ❌ Configurar servidor
// ❌ Instalar Node.js, dependências
// ❌ Configurar proxy reverso (nginx)
// ❌ SSL/HTTPS
// ❌ Monitoramento
// ❌ Logs
// ❌ Backups
// ❌ Atualizações de segurança
// ❌ Escalabilidade manual

// COM Serverless: Foco no código
// ✅ Escrever função Lambda
// ✅ Deploy (1 comando)
// ✅ Pronto! AWS cuida do resto
```

### Implementação Serverless no Código

**1. Infraestrutura como Código (IaC):**
```javascript
// Todo o setup é feito via código, não console manual

// scripts/setup-infrastructure.js
async function setupInfrastructure() {
  // 1. Criar tabela DynamoDB
  await createDynamoDBTable();

  // 2. Criar fila SQS
  await createSQSQueue();

  // 3. Criar bucket S3
  await createS3Bucket();

  // 4. Criar tópico SNS
  await createSNSTopic();

  // 5. Deploy das Lambdas
  await deployLambdas();

  // 6. Configurar API Gateway
  await setupAPIGateway();

  // Tudo automatizado, reproduzível, versionado no Git!
}
```

**2. Event-driven architecture:**
```javascript
// Cada componente reage a eventos, sem acoplamento

// Evento 1: HTTP POST → API Gateway → Lambda CriarPedido
app.post('/pedidos', async (req, res) => {
  // API Gateway converte isso em evento Lambda automaticamente
});

// Evento 2: Mensagem SQS → Lambda ProcessarPedido
exports.handler = async (event) => {
  // Lambda é invocada automaticamente quando mensagem chega na fila
  for (const record of event.Records) {
    // Processar...
  }
};

// Evento 3: Upload S3 → Poderia acionar outra Lambda
// Evento 4: Notificação SNS → Poderia acionar Lambda de envio de email
```

**3. Stateless (sem estado):**
```javascript
// Lambdas são stateless: não mantêm estado entre execuções
// Estado é persistido em serviços externos (DynamoDB, S3)

// ❌ Errado: Variável global persiste apenas na mesma instância
let contador = 0;
exports.handler = async (event) => {
  contador++; // Não confiável! Cada execução pode ser instância diferente
  return contador;
};

// ✅ Correto: Estado no DynamoDB
exports.handler = async (event) => {
  const result = await dynamoDB.update({
    Key: { id: 'contador' },
    UpdateExpression: 'ADD #count :inc',
    ExpressionAttributeNames: { '#count': 'count' },
    ExpressionAttributeValues: { ':inc': 1 }
  });
  return result.Attributes.count; // Confiável!
};
```

**4. Cold Start e otimizações:**
```javascript
// Cold Start: Primeira execução é mais lenta (inicialização)
// Warm Start: Execuções subsequentes são rápidas

// Otimização 1: Reusar conexões
const dynamoClient = new DynamoDBClient(config); // Fora do handler
const docClient = DynamoDBDocumentClient.from(dynamoClient);

exports.handler = async (event) => {
  // Reusa conexões em execuções warm
  await docClient.send(...);
};

// Otimização 2: Provisioned Concurrency (para produção)
// Mantém instâncias sempre warm, elimina cold starts
```

---

## 🎯 Fluxo Completo - Explicação de Código

### Cenário: Cliente faz pedido de Pizza

**Passo a passo com código:**

```javascript
// ============================================================================
// PASSO 1: Cliente envia requisição HTTP
// ============================================================================

// Terminal do cliente:
curl -X POST http://localhost:4566/restapis/abc123/prod/_user_request_/pedidos \
  -H "Content-Type: application/json" \
  -d '{
    "cliente": "João Silva",
    "itens": ["Pizza Margherita", "Refrigerante"],
    "mesa": 5
  }'

// ============================================================================
// PASSO 2: API Gateway recebe e transforma em evento Lambda
// ============================================================================

// API Gateway cria este evento automaticamente:
const eventLambda = {
  httpMethod: 'POST',
  path: '/pedidos',
  headers: { 'Content-Type': 'application/json' },
  body: '{"cliente":"João Silva","itens":["Pizza Margherita","Refrigerante"],"mesa":5}',
  requestContext: { requestId: 'xyz789', ... }
};

// API Gateway invoca: CriarPedidoFunction com esse evento

// ============================================================================
// PASSO 3: Lambda CriarPedidoFunction executa
// ============================================================================

// lambdas/criar-pedido/index.js
exports.handler = async (event) => {
  console.log('Evento recebido:', JSON.stringify(event, null, 2));

  // 3.1: Parse do body JSON
  let pedido = JSON.parse(event.body);
  // pedido = { cliente: "João Silva", itens: [...], mesa: 5 }

  // 3.2: Validação
  const errors = validarPedido(pedido);
  if (errors.length > 0) {
    return { statusCode: 400, body: JSON.stringify({ errors }) };
  }

  // 3.3: Gerar UUID
  const pedidoId = uuidv4(); // "a1b2c3d4-e5f6-7890-abcd-ef1234567890"

  // 3.4: Criar objeto completo
  const pedidoCompleto = {
    id: pedidoId,
    cliente: "João Silva",
    itens: ["Pizza Margherita", "Refrigerante"],
    mesa: 5,
    status: "PENDENTE",
    criadoEm: "2025-11-12T12:30:00Z"
  };

  // 3.5: Salvar no DynamoDB
  await docClient.send(new PutCommand({
    TableName: 'Pedidos',
    Item: pedidoCompleto
  }));
  console.log('✅ Pedido salvo no DynamoDB');

  // 3.6: Enviar mensagem para SQS
  await sqsClient.send(new SendMessageCommand({
    QueueUrl: 'http://localhost:4566/000000000000/FilaPedidos',
    MessageBody: JSON.stringify({
      pedidoId: pedidoId,
      cliente: "João Silva",
      mesa: 5
    })
  }));
  console.log('✅ Mensagem enviada para SQS');

  // 3.7: Retornar resposta de sucesso
  return {
    statusCode: 201,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Pedido criado com sucesso',
      pedido: pedidoCompleto
    })
  };
};

// ============================================================================
// PASSO 4: API Gateway retorna resposta ao cliente
// ============================================================================

// Cliente recebe:
// HTTP 201 Created
// {
//   "message": "Pedido criado com sucesso",
//   "pedido": {
//     "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
//     "cliente": "João Silva",
//     "itens": ["Pizza Margherita", "Refrigerante"],
//     "mesa": 5,
//     "status": "PENDENTE",
//     "criadoEm": "2025-11-12T12:30:00Z"
//   }
// }

// ============================================================================
// PASSO 5: SQS armazena mensagem e aciona Lambda ProcessarPedido
// ============================================================================

// Event Source Mapping do Lambda "puxa" mensagens da fila SQS
// e cria este evento:
const sqsEvent = {
  Records: [
    {
      messageId: 'msg-123',
      body: '{"pedidoId":"a1b2c3d4-...","cliente":"João Silva","mesa":5}',
      attributes: { ApproximateReceiveCount: '1' },
      eventSource: 'aws:sqs',
      eventSourceARN: 'arn:aws:sqs:us-east-1:000000000000:FilaPedidos'
    }
  ]
};

// Lambda ProcessarPedidoFunction é invocada com esse evento

// ============================================================================
// PASSO 6: Lambda ProcessarPedidoFunction executa
// ============================================================================

// lambdas/processar-pedido/index.js
exports.handler = async (event) => {
  console.log('Evento SQS recebido:', JSON.stringify(event, null, 2));

  // 6.1: Processar cada mensagem do batch
  for (const record of event.Records) {
    const mensagem = JSON.parse(record.body);
    const pedidoId = mensagem.pedidoId; // "a1b2c3d4-..."

    console.log(`Processando pedido: ${pedidoId}`);

    // 6.2: Buscar dados completos do pedido no DynamoDB
    const result = await docClient.send(new GetCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId }
    }));

    const pedido = result.Item;
    // pedido = {
    //   id: "a1b2c3d4-...",
    //   cliente: "João Silva",
    //   itens: ["Pizza Margherita", "Refrigerante"],
    //   mesa: 5,
    //   status: "PENDENTE",
    //   criadoEm: "2025-11-12T12:30:00Z"
    // }

    // 6.3: Gerar PDF do comprovante
    const pdfBuffer = await gerarComprovantePDF(pedido);
    console.log(`PDF gerado (${pdfBuffer.length} bytes)`);

    // 6.4: Salvar PDF no S3
    const s3Key = `comprovantes/pedido-${pedidoId}.pdf`;
    await s3Client.send(new PutObjectCommand({
      Bucket: 'comprovantes-pedidos',
      Key: s3Key,
      Body: pdfBuffer,
      ContentType: 'application/pdf'
    }));
    console.log(`✅ PDF salvo no S3: ${s3Key}`);

    // 6.5: Atualizar status do pedido no DynamoDB
    await docClient.send(new UpdateCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId },
      UpdateExpression: 'SET #status = :status, #processadoEm = :processadoEm, #comprovante = :comprovante',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#processadoEm': 'processadoEm',
        '#comprovante': 'comprovante'
      },
      ExpressionAttributeValues: {
        ':status': 'CONCLUIDO',
        ':processadoEm': new Date().toISOString(),
        ':comprovante': s3Key
      }
    }));
    console.log('✅ Status atualizado para CONCLUIDO');

    // 6.6: Publicar notificação no SNS
    await snsClient.send(new PublishCommand({
      TopicArn: 'arn:aws:sns:us-east-1:000000000000:PedidosConcluidos',
      Message: `Pedido ${pedidoId} da mesa ${pedido.mesa} está pronto!`,
      Subject: 'Pedido Pronto!',
      MessageAttributes: {
        pedidoId: { DataType: 'String', StringValue: pedidoId },
        cliente: { DataType: 'String', StringValue: pedido.cliente },
        mesa: { DataType: 'Number', StringValue: String(pedido.mesa) }
      }
    }));
    console.log('✅ Notificação enviada via SNS');
  }

  return {
    statusCode: 200,
    body: JSON.stringify({ message: 'Pedidos processados com sucesso' })
  };
};

// ============================================================================
// PASSO 7: Função auxiliar - Geração de PDF
// ============================================================================

async function gerarComprovantePDF(pedido) {
  return new Promise((resolve, reject) => {
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument();
    const chunks = [];

    // Coletar chunks do PDF em memória
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Criar conteúdo do PDF
    doc.fontSize(20).text('COMPROVANTE DE PEDIDO', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text('Restaurante Local', { align: 'center' });
    doc.moveDown(2);

    // Dados do pedido
    doc.fontSize(14).text(`Pedido ID: ${pedido.id}`);
    doc.moveDown();
    doc.fontSize(12).text(`Cliente: ${pedido.cliente}`);
    doc.text(`Mesa: ${pedido.mesa}`);
    doc.text(`Status: ${pedido.status}`);
    doc.text(`Data: ${new Date(pedido.criadoEm).toLocaleString('pt-BR')}`);
    doc.moveDown();

    // Lista de itens
    doc.fontSize(14).text('Itens do Pedido:');
    doc.moveDown(0.5);
    doc.fontSize(12);
    pedido.itens.forEach((item, index) => {
      doc.text(`${index + 1}. ${item}`);
    });

    doc.moveDown(2);
    doc.fontSize(10).text('Obrigado pela preferência!', { align: 'center' });

    // Finalizar PDF
    doc.end();
  });
}
```

---

## 📈 Resumo dos Benefícios da Arquitetura

| Aspecto | Solução Tradicional | Solução Serverless |
|---------|--------------------|--------------------|
| **Infraestrutura** | Gerenciar servidores EC2, RDS | Totalmente gerenciado pela AWS |
| **Escalabilidade** | Manual (configurar auto-scaling) | Automática |
| **Custo ocioso** | $27/mês mesmo sem uso | $0 sem uso |
| **Disponibilidade** | Configurar load balancer, multi-AZ | 99.9% SLA automático |
| **Deploy** | SSH, Docker, CI/CD complexo | 1 comando (deploy script) |
| **Manutenção** | Patches, updates, backups | Zero manutenção |
| **Foco** | 60% infra, 40% código | 100% código |

---

## 🎓 Conclusão

Esta arquitetura serverless demonstra:

✅ **Modernidade**: Usa as melhores práticas de cloud-native
✅ **Escalabilidade**: Suporta de 1 a 10.000 pedidos/minuto
✅ **Confiabilidade**: Mensagens garantidas (SQS), dados duráveis (DynamoDB, S3)
✅ **Custo-efetividade**: Paga apenas pelo uso real
✅ **Simplicidade operacional**: Zero servidores para gerenciar
✅ **Event-driven**: Componentes desacoplados e resilientes

**Tecnologias utilizadas:**
- ☁️ AWS Lambda (computação serverless)
- 🌐 API Gateway (REST API)
- 🗄️ DynamoDB (banco NoSQL)
- 📨 SQS (mensageria assíncrona)
- 🪣 S3 (armazenamento de objetos)
- 📢 SNS (notificações pub/sub)
- 📦 Archiver (empacotamento)
- 🐳 LocalStack (emulação local AWS)
