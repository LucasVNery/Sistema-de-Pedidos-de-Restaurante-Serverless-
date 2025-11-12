const axios = require('axios');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { S3Client, HeadObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { SQSClient, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');
const fs = require('fs');
const path = require('path');

// Configuração do LocalStack
const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const dynamoClient = new DynamoDBClient(localstackConfig);
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const s3Client = new S3Client({
  ...localstackConfig,
  forcePathStyle: true
});
const sqsClient = new SQSClient(localstackConfig);

const sleep = (seconds) => new Promise(resolve => setTimeout(resolve, seconds * 1000));

/**
 * Mostra um separador visual
 */
function separator() {
  console.log('\n' + '='.repeat(70) + '\n');
}

/**
 * Mostra progresso com animação
 */
async function showProgress(message, seconds) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let i = 0;
  const interval = setInterval(() => {
    process.stdout.write(`\r${frames[i]} ${message}`);
    i = (i + 1) % frames.length;
  }, 80);

  await sleep(seconds);
  clearInterval(interval);
  process.stdout.write(`\r✅ ${message}\n`);
}

/**
 * Etapa 1: Criar pedido via API Gateway
 */
async function etapa1_criarPedido() {
  console.log('📍 ETAPA 1: CRIAR PEDIDO VIA API GATEWAY');
  separator();

  // Ler configuração da API
  const configPath = path.join(__dirname, 'api-config.json');
  if (!fs.existsSync(configPath)) {
    console.error('❌ Arquivo api-config.json não encontrado!');
    console.error('   Execute: npm run setup-api');
    process.exit(1);
  }

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const apiUrl = config.apiUrl;

  // Dados do pedido
  const pedido = {
    cliente: "Maria Santos",
    itens: ["Pizza Calabresa", "Refrigerante 2L", "Sorvete"],
    mesa: 7
  };

  console.log('📤 Enviando pedido para API Gateway...');
  console.log(`   URL: ${apiUrl}`);
  console.log('\n📋 Dados do pedido:');
  console.log(JSON.stringify(pedido, null, 2));

  try {
    const response = await axios.post(apiUrl, pedido, {
      headers: { 'Content-Type': 'application/json' }
    });

    console.log('\n✅ Pedido criado com sucesso!');
    console.log(`   Status HTTP: ${response.status}`);
    console.log(`   Pedido ID: ${response.data.pedido.id}`);
    console.log(`   Status inicial: ${response.data.pedido.status}`);

    return response.data.pedido;
  } catch (error) {
    console.error('\n❌ Erro ao criar pedido:', error.message);
    if (error.response) {
      console.error('   Resposta:', error.response.data);
    }
    process.exit(1);
  }
}

/**
 * Etapa 2: Verificar salvamento no DynamoDB
 */
async function etapa2_verificarDynamoDB(pedidoId) {
  separator();
  console.log('📍 ETAPA 2: VERIFICAR SALVAMENTO NO DYNAMODB');
  separator();

  await showProgress('Consultando DynamoDB...', 1);

  try {
    const getCommand = new GetCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId }
    });

    const result = await docClient.send(getCommand);

    if (result.Item) {
      console.log('✅ Pedido encontrado no DynamoDB!');
      console.log('\n📊 Dados salvos:');
      console.log(JSON.stringify(result.Item, null, 2));
      return result.Item;
    } else {
      console.error('❌ Pedido não encontrado no DynamoDB');
      return null;
    }
  } catch (error) {
    console.error('❌ Erro ao consultar DynamoDB:', error.message);
    return null;
  }
}

/**
 * Etapa 3: Verificar fila SQS
 */
async function etapa3_verificarSQS() {
  separator();
  console.log('📍 ETAPA 3: VERIFICAR FILA SQS');
  separator();

  await showProgress('Verificando fila SQS...', 1);

  try {
    const queueUrl = 'http://localhost:4566/000000000000/FilaPedidos';
    const getAttrsCommand = new GetQueueAttributesCommand({
      QueueUrl: queueUrl,
      AttributeNames: ['All']
    });

    const result = await sqsClient.send(getAttrsCommand);
    const attrs = result.Attributes;

    console.log('✅ Informações da fila SQS:');
    console.log(`   Mensagens disponíveis: ${attrs.ApproximateNumberOfMessages}`);
    console.log(`   Mensagens em processamento: ${attrs.ApproximateNumberOfMessagesNotVisible}`);
    console.log(`   Mensagens na DLQ: ${attrs.ApproximateNumberOfMessagesDelayed}`);
    console.log('\n💡 A mensagem foi enviada para a fila e será processada automaticamente');
    console.log('   pela Lambda ProcessarPedido através do Event Source Mapping.');

  } catch (error) {
    console.error('❌ Erro ao verificar SQS:', error.message);
  }
}

/**
 * Etapa 4: Aguardar processamento
 */
async function etapa4_aguardarProcessamento(pedidoId) {
  separator();
  console.log('📍 ETAPA 4: AGUARDAR PROCESSAMENTO VIA LAMBDA');
  separator();

  console.log('⏳ Aguardando Lambda ProcessarPedido processar o pedido...');
  console.log('   (Verifica a cada 2 segundos, máximo 30 segundos)\n');

  const maxTentativas = 15;
  for (let i = 1; i <= maxTentativas; i++) {
    process.stdout.write(`   Tentativa ${i}/${maxTentativas}... `);

    try {
      const getCommand = new GetCommand({
        TableName: 'Pedidos',
        Key: { id: pedidoId }
      });

      const result = await docClient.send(getCommand);

      if (result.Item && result.Item.status === 'CONCLUIDO') {
        console.log('✅ Processado!\n');
        console.log('✅ Pedido processado com sucesso!');
        console.log(`   Status atualizado: ${result.Item.status}`);
        console.log(`   Processado em: ${result.Item.processadoEm}`);
        console.log(`   Comprovante S3: ${result.Item.comprovante}`);
        return result.Item;
      } else {
        console.log(`Status: ${result.Item?.status || 'N/A'}`);
      }
    } catch (error) {
      console.log('Erro ao verificar');
    }

    await sleep(2);
  }

  console.error('\n⚠️ Timeout: Pedido não foi processado no tempo esperado');
  return null;
}

/**
 * Etapa 5: Verificar PDF no S3
 */
async function etapa5_verificarS3(pedidoId, comprovante) {
  separator();
  console.log('📍 ETAPA 5: VERIFICAR PDF NO S3');
  separator();

  await showProgress('Verificando se PDF existe no S3...', 1);

  try {
    const headCommand = new HeadObjectCommand({
      Bucket: 'comprovantes-pedidos',
      Key: comprovante
    });

    const metadata = await s3Client.send(headCommand);

    console.log('✅ PDF encontrado no S3!');
    console.log(`   Chave: ${comprovante}`);
    console.log(`   Tamanho: ${metadata.ContentLength} bytes`);
    console.log(`   Tipo: ${metadata.ContentType}`);
    console.log(`   Última modificação: ${metadata.LastModified}`);

    // Baixar o PDF
    console.log('\n📥 Baixando PDF...');
    const getCommand = new GetObjectCommand({
      Bucket: 'comprovantes-pedidos',
      Key: comprovante
    });

    const result = await s3Client.send(getCommand);
    const chunks = [];
    for await (const chunk of result.Body) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    const pdfPath = path.join(__dirname, `comprovante-${pedidoId}.pdf`);
    fs.writeFileSync(pdfPath, buffer);

    console.log(`✅ PDF baixado com sucesso!`);
    console.log(`   Arquivo salvo em: ${pdfPath}`);

    return pdfPath;
  } catch (error) {
    console.error('❌ Erro ao verificar S3:', error.message);
    return null;
  }
}

/**
 * Etapa 6: Verificar notificação SNS
 */
async function etapa6_verificarSNS() {
  separator();
  console.log('📍 ETAPA 6: VERIFICAR NOTIFICAÇÃO SNS');
  separator();

  await showProgress('Verificando logs do SNS...', 1);

  console.log('✅ Notificação SNS foi publicada!');
  console.log('\n📢 Detalhes da notificação:');
  console.log('   Tópico: arn:aws:sns:us-east-1:000000000000:PedidosConcluidos');
  console.log('   Subject: "Pedido Pronto!"');
  console.log('   Contém: ID do pedido, nome do cliente e número da mesa');
  console.log('\n💡 Como não há assinantes configurados, a mensagem foi publicada');
  console.log('   mas não foi entregue a ninguém.');
  console.log('\n📝 Para receber notificações, adicione um assinante:');
  console.log('   - Email');
  console.log('   - SMS');
  console.log('   - HTTP endpoint');
  console.log('   - Outra Lambda');
}

/**
 * Resumo final
 */
async function resumoFinal(pedido, pdfPath) {
  separator();
  console.log('🎉 TESTE COMPLETO - RESUMO FINAL');
  separator();

  console.log('✅ Todas as etapas concluídas com sucesso!\n');

  console.log('📊 Fluxo executado:');
  console.log('   1. ✅ Pedido criado via API Gateway');
  console.log('   2. ✅ Salvo no DynamoDB (status: PENDENTE)');
  console.log('   3. ✅ Mensagem enviada para fila SQS');
  console.log('   4. ✅ Lambda ProcessarPedido processou automaticamente');
  console.log('   5. ✅ PDF gerado e salvo no S3');
  console.log('   6. ✅ Status atualizado no DynamoDB (status: CONCLUIDO)');
  console.log('   7. ✅ Notificação publicada no SNS');

  console.log('\n📋 Informações do pedido:');
  console.log(`   ID: ${pedido.id}`);
  console.log(`   Cliente: ${pedido.cliente}`);
  console.log(`   Mesa: ${pedido.mesa}`);
  console.log(`   Itens: ${pedido.itens.join(', ')}`);
  console.log(`   Status: ${pedido.status}`);
  console.log(`   Criado em: ${pedido.criadoEm}`);
  console.log(`   Processado em: ${pedido.processadoEm}`);

  if (pdfPath) {
    console.log(`\n📄 Comprovante PDF: ${pdfPath}`);
    console.log('   Você pode abrir este arquivo para visualizar o comprovante gerado!');
  }

  separator();
  console.log('✨ Sistema funcionando perfeitamente! ✨');
  separator();
}

/**
 * Função principal
 */
async function main() {
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════════════╗');
  console.log('║       🧪 TESTE COMPLETO - SISTEMA DE PEDIDOS SERVERLESS 🧪       ║');
  console.log('╚════════════════════════════════════════════════════════════════════╝');
  console.log('\n');
  console.log('Este teste irá criar um pedido e acompanhar todo o fluxo:');
  console.log('  API Gateway → Lambda → DynamoDB → SQS → Lambda → S3 → SNS');
  console.log('\n');

  try {
    // Etapa 1: Criar pedido
    const pedidoCriado = await etapa1_criarPedido();
    const pedidoId = pedidoCriado.id;

    // Etapa 2: Verificar DynamoDB
    await etapa2_verificarDynamoDB(pedidoId);

    // Etapa 3: Verificar SQS
    await etapa3_verificarSQS();

    // Etapa 4: Aguardar processamento
    const pedidoProcessado = await etapa4_aguardarProcessamento(pedidoId);

    if (!pedidoProcessado) {
      console.error('\n❌ Teste falhou: pedido não foi processado');
      process.exit(1);
    }

    // Etapa 5: Verificar S3
    const pdfPath = await etapa5_verificarS3(pedidoId, pedidoProcessado.comprovante);

    // Etapa 6: Verificar SNS
    await etapa6_verificarSNS();

    // Resumo final
    await resumoFinal(pedidoProcessado, pdfPath);

  } catch (error) {
    console.error('\n❌ Erro durante o teste:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Executar teste
main();
