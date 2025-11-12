const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const PDFDocument = require('pdfkit');

// Configuração do LocalStack
const localstackConfig = {
  endpoint: process.env.AWS_ENDPOINT || 'http://localhost:4566',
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

const BUCKET_NAME = 'comprovantes-pedidos';
const SNS_TOPIC_ARN = 'arn:aws:sns:us-east-1:000000000000:PedidosConcluidos';

/**
 * Gera um PDF do comprovante do pedido
 */
async function gerarComprovantePDF(pedido) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument();
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Cabeçalho
      doc.fontSize(20).text('COMPROVANTE DE PEDIDO', { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text('Restaurante Local', { align: 'center' });
      doc.moveDown(2);

      // Informações do pedido
      doc.fontSize(14).text(`Pedido ID: ${pedido.id}`);
      doc.moveDown();
      doc.fontSize(12).text(`Cliente: ${pedido.cliente}`);
      doc.text(`Mesa: ${pedido.mesa}`);
      doc.text(`Status: ${pedido.status}`);
      doc.text(`Data: ${new Date(pedido.criadoEm).toLocaleString('pt-BR')}`);
      doc.moveDown();

      // Itens do pedido
      doc.fontSize(14).text('Itens do Pedido:');
      doc.moveDown(0.5);
      doc.fontSize(12);
      pedido.itens.forEach((item, index) => {
        doc.text(`${index + 1}. ${item}`);
      });

      doc.moveDown(2);
      doc.fontSize(10).text('Obrigado pela preferência!', { align: 'center' });
      doc.text('Volte sempre!', { align: 'center' });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Handler da Lambda
 */
exports.handler = async (event) => {
  console.log('Evento SQS recebido:', JSON.stringify(event, null, 2));

  // Processar cada mensagem do batch
  for (const record of event.Records) {
    try {
      const mensagem = JSON.parse(record.body);
      const pedidoId = mensagem.pedidoId;

      console.log(`Processando pedido: ${pedidoId}`);

      // 1. Buscar dados completos do pedido no DynamoDB
      console.log('Buscando pedido no DynamoDB...');
      const getCommand = new GetCommand({
        TableName: 'Pedidos',
        Key: { id: pedidoId }
      });
      const result = await docClient.send(getCommand);

      if (!result.Item) {
        console.error(`Pedido ${pedidoId} não encontrado no DynamoDB`);
        continue;
      }

      const pedido = result.Item;
      console.log('Pedido encontrado:', pedido);

      // 2. Gerar comprovante em PDF
      console.log('Gerando comprovante PDF...');
      const pdfBuffer = await gerarComprovantePDF(pedido);
      console.log(`PDF gerado com sucesso (${pdfBuffer.length} bytes)`);

      // 3. Salvar PDF no S3
      console.log('Salvando PDF no S3...');
      const s3Key = `comprovantes/pedido-${pedidoId}.pdf`;
      const putObjectCommand = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
        Body: pdfBuffer,
        ContentType: 'application/pdf'
      });
      await s3Client.send(putObjectCommand);
      console.log(`PDF salvo no S3: ${s3Key}`);

      // 4. Atualizar status do pedido no DynamoDB
      console.log('Atualizando status do pedido...');
      const updateCommand = new UpdateCommand({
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
      });
      await docClient.send(updateCommand);
      console.log('Status atualizado para CONCLUIDO');

      // 5. Publicar notificação no SNS (Bônus)
      console.log('Publicando notificação no SNS...');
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
      const snsResult = await snsClient.send(publishCommand);
      console.log('Notificação publicada no SNS:', snsResult.MessageId);

      console.log(`✅ Pedido ${pedidoId} processado com sucesso!`);

    } catch (error) {
      console.error('Erro ao processar mensagem:', error);
      // Em produção, você pode querer mover mensagens com falha para uma DLQ
      throw error;
    }
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Mensagens processadas com sucesso',
      processedCount: event.Records.length
    })
  };
};
