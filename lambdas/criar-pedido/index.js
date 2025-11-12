const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const { v4: uuidv4 } = require('uuid');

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
const sqsClient = new SQSClient(localstackConfig);

// Usar host.docker.internal quando executando no LocalStack (dentro do Docker)
const QUEUE_URL = process.env.QUEUE_URL || 'http://host.docker.internal:4566/000000000000/FilaPedidos';

/**
 * Valida os dados do pedido
 */
function validarPedido(pedido) {
  const errors = [];

  if (!pedido.cliente || typeof pedido.cliente !== 'string' || pedido.cliente.trim() === '') {
    errors.push('Campo "cliente" é obrigatório e deve ser uma string não vazia');
  }

  if (!pedido.itens || !Array.isArray(pedido.itens) || pedido.itens.length === 0) {
    errors.push('Campo "itens" é obrigatório e deve ser um array não vazio');
  }

  if (!pedido.mesa || typeof pedido.mesa !== 'number') {
    errors.push('Campo "mesa" é obrigatório e deve ser um número');
  }

  return errors;
}

/**
 * Handler da Lambda
 */
exports.handler = async (event) => {
  console.log('Evento recebido:', JSON.stringify(event, null, 2));

  try {
    // Parse do body se vier do API Gateway
    let pedido;
    if (typeof event.body === 'string') {
      pedido = JSON.parse(event.body);
    } else {
      pedido = event;
    }

    // 1. Validar o pedido
    const validationErrors = validarPedido(pedido);
    if (validationErrors.length > 0) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          error: 'Dados inválidos',
          details: validationErrors
        })
      };
    }

    // 2. Criar o pedido com ID único e status inicial
    const pedidoId = uuidv4();
    const pedidoCompleto = {
      id: pedidoId,
      cliente: pedido.cliente,
      itens: pedido.itens,
      mesa: pedido.mesa,
      status: 'PENDENTE',
      criadoEm: new Date().toISOString()
    };

    // 3. Salvar no DynamoDB
    console.log('Salvando pedido no DynamoDB:', pedidoCompleto);
    const putCommand = new PutCommand({
      TableName: 'Pedidos',
      Item: pedidoCompleto
    });
    await docClient.send(putCommand);
    console.log('Pedido salvo com sucesso no DynamoDB');

    // 4. Enviar mensagem para a fila SQS
    console.log('Enviando mensagem para SQS...');
    const sendMessageCommand = new SendMessageCommand({
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify({
        pedidoId: pedidoId,
        cliente: pedido.cliente,
        mesa: pedido.mesa
      })
    });
    await sqsClient.send(sendMessageCommand);
    console.log('Mensagem enviada para SQS com sucesso');

    // 5. Retornar resposta de sucesso
    return {
      statusCode: 201,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: 'Pedido criado com sucesso',
        pedido: pedidoCompleto
      })
    };

  } catch (error) {
    console.error('Erro ao processar pedido:', error);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        error: 'Erro interno ao processar pedido',
        details: error.message
      })
    };
  }
};
