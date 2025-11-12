# Diagrama de Arquitetura - Sistema de Pedidos

## Fluxo Completo do Processo

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          FASE 1: DEPLOY DAS LAMBDAS                         │
└─────────────────────────────────────────────────────────────────────────────┘

    Script: deploy-lambdas.js
           │
           ├──> 📦 ARCHIVER
           │    └──> Compacta código + node_modules em ZIP
           │         ├── criar-pedido.zip
           │         └── processar-pedido.zip
           │
           └──> ☁️ AWS LAMBDA
                └──> Faz upload dos ZIPs
                     ├── CriarPedidoFunction
                     └── ProcessarPedidoFunction


┌─────────────────────────────────────────────────────────────────────────────┐
│                    FASE 2: PROCESSAMENTO DE PEDIDOS                         │
└─────────────────────────────────────────────────────────────────────────────┘

1️⃣ RECEPÇÃO DO PEDIDO
   │
   │  Cliente envia POST /pedidos
   │  { "cliente": "João", "itens": ["Pizza"], "mesa": 5 }
   │
   ▼
┌──────────────────┐
│  🌐 API GATEWAY  │  (setup-api-gateway.js)
│                  │  Endpoint: /pedidos
│  POST /pedidos   │  Integração: AWS_PROXY
└────────┬─────────┘
         │
         │ Invoca função
         │
         ▼
┌──────────────────────────────────────────────────────────────────┐
│  2️⃣ ⚡ LAMBDA: CriarPedidoFunction                               │
│     (lambdas/criar-pedido/index.js)                             │
│                                                                  │
│  a) Valida dados do pedido                                      │
│  b) Gera UUID para o pedido                                     │
│  c) Cria objeto pedido com status "PENDENTE"                    │
└──────────────────────┬───────────────────────┬───────────────────┘
                       │                       │
         ┌─────────────┘                       └─────────────┐
         │                                                   │
         ▼                                                   ▼
┌────────────────────┐                           ┌──────────────────┐
│ 3️⃣ 🗄️ DYNAMODB     │                           │ 4️⃣ 📨 SQS        │
│                    │                           │                  │
│ Tabela: Pedidos    │                           │ Fila:            │
│                    │                           │ FilaPedidos      │
│ Salva pedido:      │                           │                  │
│ {                  │                           │ Envia mensagem:  │
│   id: "uuid",      │                           │ {                │
│   cliente: "João", │                           │   pedidoId,      │
│   itens: [...],    │                           │   cliente,       │
│   mesa: 5,         │                           │   mesa           │
│   status:          │                           │ }                │
│   "PENDENTE",      │                           │                  │
│   criadoEm: ...    │                           │                  │
│ }                  │                           └─────────┬────────┘
└────────────────────┘                                     │
                                                          │
                               ┌──────────────────────────┘
                               │ Trigger: Event Source Mapping
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│  5️⃣ ⚡ LAMBDA: ProcessarPedidoFunction                           │
│     (lambdas/processar-pedido/index.js)                         │
│                                                                  │
│  Acionada automaticamente pela fila SQS                         │
└──────────────────────────────────────────────────────────────────┘
         │
         │
         ▼
┌────────────────────┐
│ 6️⃣ 🗄️ DYNAMODB     │
│                    │
│ GetCommand         │
│ Busca dados        │
│ completos do       │
│ pedido pelo ID     │
└─────────┬──────────┘
          │
          │ Retorna dados do pedido
          │
          ▼
┌──────────────────────────────────────────────────────────────────┐
│ 7️⃣ 📄 GERAÇÃO DE PDF                                             │
│                                                                  │
│  Biblioteca: PDFKit                                              │
│  Função: gerarComprovantePDF()                                   │
│                                                                  │
│  Gera comprovante com:                                           │
│  - ID do pedido                                                  │
│  - Cliente e mesa                                                │
│  - Lista de itens                                                │
│  - Data/hora                                                     │
│                                                                  │
│  Retorna: Buffer do PDF                                          │
└───────────────────────────┬──────────────────────────────────────┘
                            │
                            │ PDF Buffer
                            │
                            ▼
┌──────────────────────────────────────────────────────────────────┐
│ 8️⃣ 🪣 S3 BUCKET                                                  │
│                                                                  │
│  Bucket: comprovantes-pedidos                                    │
│  Key: comprovantes/pedido-{uuid}.pdf                             │
│                                                                  │
│  PutObjectCommand salva o PDF                                    │
│  ContentType: application/pdf                                    │
└──────────────────────────────────────────────────────────────────┘
                            │
                            │ S3 Key retornado
                            │
                            ▼
┌────────────────────┐
│ 9️⃣ 🗄️ DYNAMODB     │
│                    │
│ UpdateCommand      │
│                    │
│ Atualiza pedido:   │
│ {                  │
│   status:          │
│   "CONCLUIDO",     │
│   processadoEm,    │
│   comprovante:     │
│   "s3-key"         │
│ }                  │
└────────────────────┘
                            │
                            │
                            ▼
┌──────────────────────────────────────────────────────────────────┐
│ 🔟 📢 SNS                                                         │
│                                                                  │
│  Tópico: PedidosConcluidos                                       │
│                                                                  │
│  PublishCommand envia notificação:                               │
│  {                                                               │
│    Subject: "Pedido Pronto!",                                    │
│    Message: "Novo pedido concluído: {pedidoId}",                 │
│    MessageAttributes: {                                          │
│      pedidoId, cliente, mesa                                     │
│    }                                                             │
│  }                                                               │
└──────────────────────────────────────────────────────────────────┘
                            │
                            │
                            ▼
                    ✅ PROCESSO CONCLUÍDO


┌─────────────────────────────────────────────────────────────────────────────┐
│                        RESUMO DOS COMPONENTES                               │
└─────────────────────────────────────────────────────────────────────────────┘

📦 ARCHIVER
   └─> Usado no deploy para comprimir código das Lambdas em ZIP

🌐 API GATEWAY
   └─> Endpoint HTTP POST /pedidos
   └─> Integrado com Lambda CriarPedidoFunction

⚡ LAMBDA (2 funções)
   ├─> CriarPedidoFunction: Recebe e registra novos pedidos
   └─> ProcessarPedidoFunction: Processa pedidos da fila

🗄️ DYNAMODB
   └─> Tabela: Pedidos
   └─> Armazena dados completos dos pedidos
   └─> Operações: PutCommand, GetCommand, UpdateCommand

📨 SQS
   └─> Fila: FilaPedidos
   └─> Desacopla criação do processamento de pedidos
   └─> Trigger automático para ProcessarPedidoFunction

🪣 S3
   └─> Bucket: comprovantes-pedidos
   └─> Armazena PDFs dos comprovantes

📢 SNS
   └─> Tópico: PedidosConcluidos
   └─> Notifica quando pedidos são concluídos


┌─────────────────────────────────────────────────────────────────────────────┐
│                          FLUXO DE DADOS                                     │
└─────────────────────────────────────────────────────────────────────────────┘

Cliente HTTP
    ↓
API Gateway
    ↓
Lambda CriarPedido
    ↓           ↘
DynamoDB      SQS (fila)
(salva)          ↓
              Lambda ProcessarPedido
                 ↓
              DynamoDB (busca)
                 ↓
              Gera PDF
                 ↓
              S3 (salva PDF)
                 ↓
              DynamoDB (atualiza)
                 ↓
              SNS (notifica)
                 ↓
              ✅ Fim
