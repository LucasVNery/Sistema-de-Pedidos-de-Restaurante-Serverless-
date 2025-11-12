const axios = require('axios');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { S3Client, ListObjectsV2Command, GetObjectCommand } = require('@aws-sdk/client-s3');
const { SNSClient, SubscribeCommand, ListSubscriptionsByTopicCommand } = require('@aws-sdk/client-sns');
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
  forcePathStyle: true  // Necessário para LocalStack
});
const snsClient = new SNSClient(localstackConfig);

/**
 * Aguarda alguns segundos
 */
function sleep(seconds) {
  return new Promise(resolve => setTimeout(resolve, seconds * 1000));
}

/**
 * Testa a criação de um pedido via API Gateway
 */
async function testarCriacaoPedido(apiUrl) {
  console.log('📤 Testando criação de pedido via API Gateway...');

  const pedido = {
    cliente: 'João Silva',
    itens: ['Pizza Margherita', 'Refrigerante', 'Sobremesa'],
    mesa: 5
  };

  console.log('   Enviando pedido:', pedido);

  try {
    const response = await axios.post(apiUrl, pedido, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Pedido criado com sucesso!');
    console.log('   Status:', response.status);
    console.log('   Resposta:', JSON.stringify(response.data, null, 2));

    return response.data.pedido.id;
  } catch (error) {
    console.error('❌ Erro ao criar pedido:', error.message);
    if (error.response) {
      console.error('   Resposta:', error.response.data);
    }
    throw error;
  }
}

/**
 * Verifica se o pedido foi salvo no DynamoDB
 */
async function verificarPedidoDynamoDB(pedidoId) {
  console.log('\n📊 Verificando pedido no DynamoDB...');

  try {
    const getCommand = new GetCommand({
      TableName: 'Pedidos',
      Key: { id: pedidoId }
    });

    const result = await docClient.send(getCommand);

    if (result.Item) {
      console.log('✅ Pedido encontrado no DynamoDB!');
      console.log('   Dados:', JSON.stringify(result.Item, null, 2));
      return result.Item;
    } else {
      console.error('❌ Pedido não encontrado no DynamoDB');
      return null;
    }
  } catch (error) {
    console.error('❌ Erro ao buscar pedido:', error.message);
    throw error;
  }
}

/**
 * Aguarda e verifica o processamento do pedido
 */
async function aguardarProcessamento(pedidoId, maxTentativas = 10) {
  console.log('\n⏳ Aguardando processamento do pedido (via SQS)...');

  for (let i = 1; i <= maxTentativas; i++) {
    console.log(`   Tentativa ${i}/${maxTentativas}...`);

    const pedido = await verificarPedidoDynamoDB(pedidoId);

    if (pedido && pedido.status === 'CONCLUIDO') {
      console.log('✅ Pedido processado com sucesso!');
      return pedido;
    }

    await sleep(2);
  }

  console.error('⚠️  Timeout: Pedido não foi processado no tempo esperado');
  return null;
}

/**
 * Verifica se o comprovante PDF foi gerado no S3
 */
async function verificarComprovanteS3(pedidoId) {
  console.log('\n🪣 Verificando comprovante no S3...');

  try {
    const s3Key = `comprovantes/pedido-${pedidoId}.pdf`;

    // Listar objetos no bucket
    const listCommand = new ListObjectsV2Command({
      Bucket: 'comprovantes-pedidos',
      Prefix: 'comprovantes/'
    });

    const listResult = await s3Client.send(listCommand);

    if (listResult.Contents && listResult.Contents.length > 0) {
      console.log('✅ Comprovante(s) encontrado(s) no S3:');
      listResult.Contents.forEach(obj => {
        console.log(`   - ${obj.Key} (${obj.Size} bytes)`);
      });

      // Verificar se o comprovante específico existe
      const comprovante = listResult.Contents.find(obj => obj.Key === s3Key);
      if (comprovante) {
        console.log(`\n✅ Comprovante do pedido ${pedidoId} encontrado!`);

        // Baixar o PDF para verificação (opcional)
        const getCommand = new GetObjectCommand({
          Bucket: 'comprovantes-pedidos',
          Key: s3Key
        });

        const getResult = await s3Client.send(getCommand);
        const pdfBuffer = await streamToBuffer(getResult.Body);

        const pdfPath = path.join(__dirname, '..', 'test-comprovante.pdf');
        fs.writeFileSync(pdfPath, pdfBuffer);
        console.log(`📄 Comprovante baixado para: ${pdfPath}`);

        return true;
      }
    }

    console.error('❌ Comprovante não encontrado no S3');
    return false;
  } catch (error) {
    console.error('❌ Erro ao verificar S3:', error.message);
    throw error;
  }
}

/**
 * Converte stream para buffer
 */
async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Inscrever endpoint de teste no SNS
 */
async function verificarSNS() {
  console.log('\n📢 Verificando tópico SNS...');

  try {
    const topicArn = 'arn:aws:sns:us-east-1:000000000000:PedidosConcluidos';

    // Listar inscrições existentes
    const listCommand = new ListSubscriptionsByTopicCommand({
      TopicArn: topicArn
    });

    const listResult = await snsClient.send(listCommand);

    console.log('✅ Tópico SNS configurado!');
    console.log(`   ARN: ${topicArn}`);
    console.log(`   Inscrições: ${listResult.Subscriptions?.length || 0}`);

    if (listResult.Subscriptions && listResult.Subscriptions.length > 0) {
      console.log('   Lista de inscrições:');
      listResult.Subscriptions.forEach((sub, index) => {
        console.log(`   ${index + 1}. ${sub.Protocol} - ${sub.Endpoint}`);
      });
    }

    return true;
  } catch (error) {
    console.error('❌ Erro ao verificar SNS:', error.message);
    return false;
  }
}

/**
 * Exibe estatísticas finais
 */
async function exibirEstatisticas() {
  console.log('\n📊 Estatísticas do Sistema:');

  try {
    // Contar pedidos no DynamoDB
    const scanCommand = new ScanCommand({
      TableName: 'Pedidos'
    });
    const scanResult = await docClient.send(scanCommand);

    console.log(`   Total de pedidos: ${scanResult.Items.length}`);

    const pedidosPendentes = scanResult.Items.filter(p => p.status === 'PENDENTE').length;
    const pedidosConcluidos = scanResult.Items.filter(p => p.status === 'CONCLUIDO').length;

    console.log(`   Pedidos pendentes: ${pedidosPendentes}`);
    console.log(`   Pedidos concluídos: ${pedidosConcluidos}`);

    // Contar PDFs no S3
    const listCommand = new ListObjectsV2Command({
      Bucket: 'comprovantes-pedidos'
    });
    const listResult = await s3Client.send(listCommand);

    console.log(`   Comprovantes gerados: ${listResult.Contents?.length || 0}`);

  } catch (error) {
    console.error('⚠️  Não foi possível obter estatísticas:', error.message);
  }
}

/**
 * Função principal de teste
 */
async function testarSistema() {
  console.log('🧪 Iniciando testes do Sistema de Pedidos\n');
  console.log('='.repeat(50));

  try {
    // Carregar configuração da API
    const configPath = path.join(__dirname, '..', 'api-config.json');

    if (!fs.existsSync(configPath)) {
      console.error('❌ Arquivo api-config.json não encontrado!');
      console.error('   Execute "npm run setup-api" primeiro.');
      process.exit(1);
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const apiUrl = config.apiUrl;

    console.log(`🌐 URL da API: ${apiUrl}\n`);
    console.log('='.repeat(50));

    // 1. Criar pedido via API
    const pedidoId = await testarCriacaoPedido(apiUrl);

    // 2. Verificar no DynamoDB
    await verificarPedidoDynamoDB(pedidoId);

    // 3. Aguardar processamento via SQS
    const pedidoProcessado = await aguardarProcessamento(pedidoId);

    if (pedidoProcessado) {
      // 4. Verificar comprovante no S3
      await verificarComprovanteS3(pedidoId);

      // 5. Verificar SNS
      await verificarSNS();
    }

    // 6. Exibir estatísticas
    await exibirEstatisticas();

    console.log('\n='.repeat(50));
    console.log('🎉 Testes concluídos com sucesso!');
    console.log('='.repeat(50));

  } catch (error) {
    console.error('\n❌ Erro durante os testes:', error.message);
    console.error(error);
    process.exit(1);
  }
}

testarSistema();
