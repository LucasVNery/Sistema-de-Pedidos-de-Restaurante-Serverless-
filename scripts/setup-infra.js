const { DynamoDBClient, CreateTableCommand } = require('@aws-sdk/client-dynamodb');
const { SQSClient, CreateQueueCommand, GetQueueUrlCommand } = require('@aws-sdk/client-sqs');
const { S3Client, CreateBucketCommand } = require('@aws-sdk/client-s3');
const { SNSClient, CreateTopicCommand } = require('@aws-sdk/client-sns');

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
const sqsClient = new SQSClient(localstackConfig);
const s3Client = new S3Client({
  ...localstackConfig,
  forcePathStyle: true  // Necessário para LocalStack
});
const snsClient = new SNSClient(localstackConfig);

async function setupInfrastructure() {
  console.log('🚀 Iniciando configuração da infraestrutura no LocalStack...\n');

  try {
    // 1. Criar tabela DynamoDB
    console.log('📊 Criando tabela DynamoDB: Pedidos...');
    try {
      const createTableCommand = new CreateTableCommand({
        TableName: 'Pedidos',
        KeySchema: [
          { AttributeName: 'id', KeyType: 'HASH' }
        ],
        AttributeDefinitions: [
          { AttributeName: 'id', AttributeType: 'S' }
        ],
        BillingMode: 'PAY_PER_REQUEST'
      });
      await dynamoClient.send(createTableCommand);
      console.log('✅ Tabela DynamoDB criada com sucesso!\n');
    } catch (error) {
      if (error.name === 'ResourceInUseException') {
        console.log('⚠️  Tabela já existe, reutilizando...\n');
      } else {
        throw error;
      }
    }

    // 2. Criar fila SQS
    console.log('📬 Criando fila SQS: FilaPedidos...');
    try {
      const createQueueCommand = new CreateQueueCommand({
        QueueName: 'FilaPedidos'
      });
      const queueResult = await sqsClient.send(createQueueCommand);
      console.log('✅ Fila SQS criada com sucesso!');
      console.log(`   URL: ${queueResult.QueueUrl}\n`);
    } catch (error) {
      if (error.name === 'QueueAlreadyExists' || error.message.includes('already exists')) {
        console.log('⚠️  Fila já existe, reutilizando...\n');
      } else {
        throw error;
      }
    }

    // 3. Criar bucket S3
    console.log('🪣 Criando bucket S3: comprovantes-pedidos...');
    try {
      const createBucketCommand = new CreateBucketCommand({
        Bucket: 'comprovantes-pedidos'
      });
      await s3Client.send(createBucketCommand);
      console.log('✅ Bucket S3 criado com sucesso!\n');
    } catch (error) {
      if (error.name === 'BucketAlreadyExists' || error.name === 'BucketAlreadyOwnedByYou') {
        console.log('⚠️  Bucket já existe, reutilizando...\n');
      } else {
        throw error;
      }
    }

    // 4. Criar tópico SNS (Bônus)
    console.log('📢 Criando tópico SNS: PedidosConcluidos...');
    try {
      const createTopicCommand = new CreateTopicCommand({
        Name: 'PedidosConcluidos'
      });
      const topicResult = await snsClient.send(createTopicCommand);
      console.log('✅ Tópico SNS criado com sucesso!');
      console.log(`   ARN: ${topicResult.TopicArn}\n`);
    } catch (error) {
      if (error.name === 'TopicAlreadyExists' || error.message.includes('already exists')) {
        console.log('⚠️  Tópico já existe, reutilizando...\n');
      } else {
        throw error;
      }
    }

    console.log('🎉 Infraestrutura configurada com sucesso!');
    console.log('\n📝 Resumo dos recursos criados:');
    console.log('   - Tabela DynamoDB: Pedidos');
    console.log('   - Fila SQS: FilaPedidos');
    console.log('   - Bucket S3: comprovantes-pedidos');
    console.log('   - Tópico SNS: PedidosConcluidos');

  } catch (error) {
    console.error('❌ Erro ao configurar infraestrutura:', error.message);
    process.exit(1);
  }
}

setupInfrastructure();
