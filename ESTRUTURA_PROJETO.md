# Estrutura do Projeto

## Árvore de Diretórios

```
sistema-pedidos-restaurante/
│
├── 📄 README.md                      # Documentação principal
├── 📄 QUICK_START.md                 # Guia rápido de início
├── 📄 REQUISITOS_ATENDIDOS.md        # Checklist de requisitos
├── 📄 ESTRUTURA_PROJETO.md           # Este arquivo
├── 📄 exemplos-requisicoes.md        # Exemplos de uso da API
│
├── 📄 package.json                   # Dependências e scripts NPM
├── 📄 .gitignore                     # Arquivos ignorados pelo Git
├── 📄 docker-compose.yml             # Configuração do LocalStack
│
├── 📂 lambdas/                       # Funções Lambda
│   ├── 📂 criar-pedido/
│   │   └── 📄 index.js              # Lambda: Criar e validar pedidos
│   │
│   └── 📂 processar-pedido/
│       └── 📄 index.js              # Lambda: Processar fila e gerar PDF
│
├── 📂 scripts/                       # Scripts de automação
│   ├── 📄 check-localstack.js       # Verifica status do LocalStack
│   ├── 📄 setup-infra.js            # Cria recursos AWS (DynamoDB, SQS, S3, SNS)
│   ├── 📄 deploy-lambdas.js         # Deploy das funções Lambda
│   ├── 📄 setup-api-gateway.js      # Configura API Gateway
│   └── 📄 test-sistema.js           # Testes automatizados
│
├── 📂 dist/                          # Pacotes ZIP das Lambdas (gerado)
│   ├── criar-pedido.zip
│   └── processar-pedido.zip
│
├── 📂 volume/                        # Dados do LocalStack (gerado)
│
└── 📄 api-config.json               # Configuração da API (gerado)
```

## Descrição dos Arquivos

### 📋 Documentação

| Arquivo | Descrição |
|---------|-----------|
| `README.md` | Documentação completa com instruções de instalação, uso e troubleshooting |
| `QUICK_START.md` | Guia rápido para começar em 5 passos |
| `REQUISITOS_ATENDIDOS.md` | Lista completa dos requisitos implementados |
| `ESTRUTURA_PROJETO.md` | Estrutura e organização do projeto (este arquivo) |
| `exemplos-requisicoes.md` | Exemplos de requisições HTTP e comandos AWS CLI |

### ⚙️ Configuração

| Arquivo | Descrição |
|---------|-----------|
| `package.json` | Dependências NPM e scripts de execução |
| `docker-compose.yml` | Configuração do container LocalStack |
| `.gitignore` | Arquivos e diretórios ignorados pelo Git |

### 🔧 Scripts de Automação

| Script | Comando | Função |
|--------|---------|--------|
| `check-localstack.js` | `npm run check` | Verifica se LocalStack está pronto |
| `setup-infra.js` | `npm run setup` | Cria tabela, fila, bucket e tópico |
| `deploy-lambdas.js` | `npm run deploy` | Faz deploy das Lambdas |
| `setup-api-gateway.js` | `npm run setup-api` | Configura API Gateway |
| `test-sistema.js` | `npm test` | Executa testes completos |

### 💻 Funções Lambda

#### `lambdas/criar-pedido/index.js`

**Responsabilidades:**
- Receber requisições do API Gateway
- Validar dados do pedido (cliente, itens, mesa)
- Gerar ID único para o pedido
- Salvar pedido no DynamoDB com status "PENDENTE"
- Enviar mensagem para fila SQS
- Retornar resposta HTTP

**Entradas:**
```json
{
  "cliente": "string",
  "itens": ["string"],
  "mesa": number
}
```

**Saídas:**
- Sucesso: HTTP 201 com dados do pedido
- Erro: HTTP 400/500 com detalhes do erro

#### `lambdas/processar-pedido/index.js`

**Responsabilidades:**
- Consumir mensagens da fila SQS
- Buscar dados completos do pedido no DynamoDB
- Gerar comprovante em PDF usando PDFKit
- Salvar PDF no bucket S3
- Atualizar status do pedido para "CONCLUIDO"
- Publicar notificação no SNS

**Entradas:**
- Mensagens do SQS com `pedidoId`

**Saídas:**
- PDF salvo no S3
- Pedido atualizado no DynamoDB
- Notificação publicada no SNS

## Fluxo de Dados

### 1. Criação de Pedido

```
Cliente
  ↓ [POST /pedidos]
API Gateway
  ↓ [Invoke]
Lambda: CriarPedido
  ↓ [Valida]
  ├─→ [PutItem] DynamoDB (Tabela: Pedidos)
  └─→ [SendMessage] SQS (Fila: FilaPedidos)
```

### 2. Processamento de Pedido

```
SQS: FilaPedidos
  ↓ [Event Source Mapping]
Lambda: ProcessarPedido
  ↓
  ├─→ [GetItem] DynamoDB (buscar dados completos)
  ├─→ [Gerar PDF] PDFKit
  ├─→ [PutObject] S3 (salvar comprovante)
  ├─→ [UpdateItem] DynamoDB (atualizar status)
  └─→ [Publish] SNS (enviar notificação)
```

## Recursos AWS Criados

### DynamoDB

**Tabela:** Pedidos

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | String (PK) | UUID do pedido |
| `cliente` | String | Nome do cliente |
| `itens` | List | Array de itens do pedido |
| `mesa` | Number | Número da mesa |
| `status` | String | PENDENTE ou CONCLUIDO |
| `criadoEm` | String | Timestamp ISO 8601 |
| `processadoEm` | String | Timestamp ISO 8601 (após processamento) |
| `comprovante` | String | Caminho do PDF no S3 |

### SQS

**Fila:** FilaPedidos
- URL: `http://localhost:4566/000000000000/FilaPedidos`
- Formato das mensagens:
```json
{
  "pedidoId": "uuid",
  "cliente": "string",
  "mesa": number
}
```

### S3

**Bucket:** comprovantes-pedidos
- Estrutura: `comprovantes/pedido-{ID}.pdf`
- Tipo: application/pdf
- Conteúdo: Comprovante formatado do pedido

### SNS

**Tópico:** PedidosConcluidos
- ARN: `arn:aws:sns:us-east-1:000000000000:PedidosConcluidos`
- Mensagem: "Novo pedido concluído: {ID}"
- Subject: "Pedido Pronto!"

### IAM

**Role:** lambda-execution-role
- Permite Lambdas assumirem o role
- Usado por ambas as funções Lambda

### API Gateway

**API:** PedidosAPI
- Tipo: REST API
- Recurso: `/pedidos`
- Método: POST
- Integração: AWS_PROXY com CriarPedidoFunction

## Dependências NPM

### Produção

| Pacote | Versão | Uso |
|--------|--------|-----|
| `@aws-sdk/client-dynamodb` | ^3.654.0 | Cliente DynamoDB |
| `@aws-sdk/client-s3` | ^3.654.0 | Cliente S3 |
| `@aws-sdk/client-sns` | ^3.654.0 | Cliente SNS |
| `@aws-sdk/client-sqs` | ^3.654.0 | Cliente SQS |
| `@aws-sdk/lib-dynamodb` | ^3.654.0 | Document Client para DynamoDB |
| `pdfkit` | ^0.15.0 | Geração de PDFs |
| `uuid` | ^10.0.0 | Geração de UUIDs |

### Desenvolvimento

| Pacote | Versão | Uso |
|--------|--------|-----|
| `@aws-sdk/client-lambda` | ^3.654.0 | Deploy de Lambdas |
| `@aws-sdk/client-iam` | ^3.654.0 | Criação de roles |
| `@aws-sdk/client-api-gateway` | ^3.654.0 | Configuração de API |
| `axios` | ^1.7.7 | Testes HTTP |

## Arquivos Gerados

### Durante o Build/Deploy

- `dist/criar-pedido.zip` - Pacote da Lambda de criar pedido
- `dist/processar-pedido.zip` - Pacote da Lambda de processar pedido
- `lambdas/*/node_modules/` - Dependências copiadas para cada Lambda

### Durante a Execução

- `api-config.json` - Configuração da API Gateway (API ID e URL)
- `test-comprovante.pdf` - PDF de exemplo baixado durante testes
- `volume/` - Dados persistentes do LocalStack

## Comandos Úteis

### Desenvolvimento

```bash
# Instalar dependências
npm install

# Verificar LocalStack
npm run check

# Setup completo
npm start

# Executar testes
npm test
```

### Docker

```bash
# Iniciar LocalStack
docker-compose up -d

# Ver logs
docker logs localstack-pedidos

# Parar LocalStack
docker-compose down

# Limpar tudo
docker-compose down -v
```

### AWS CLI (LocalStack)

```bash
# Configuração base
--endpoint-url http://localhost:4566 --region us-east-1

# Listar pedidos
aws dynamodb scan --table-name Pedidos --endpoint-url http://localhost:4566

# Listar comprovantes
aws s3 ls s3://comprovantes-pedidos/comprovantes/ --endpoint-url http://localhost:4566

# Ver mensagens na fila
aws sqs receive-message --queue-url http://localhost:4566/000000000000/FilaPedidos --endpoint-url http://localhost:4566
```

## Próximos Passos Após Instalação

1. ✅ `npm install` - Instalar dependências
2. ✅ `docker-compose up -d` - Iniciar LocalStack
3. ✅ `npm run check` - Verificar LocalStack
4. ✅ `npm start` - Configurar tudo
5. ✅ `npm test` - Testar sistema
6. ✅ Ver `api-config.json` para URL da API
7. ✅ Consultar `exemplos-requisicoes.md` para fazer requisições

## Suporte

Para dúvidas sobre:
- **Instalação**: Consulte `QUICK_START.md`
- **Uso**: Consulte `README.md`
- **Requisitos**: Consulte `REQUISITOS_ATENDIDOS.md`
- **Exemplos**: Consulte `exemplos-requisicoes.md`
- **Estrutura**: Este arquivo
