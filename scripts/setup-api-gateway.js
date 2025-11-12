const {
  APIGatewayClient,
  CreateRestApiCommand,
  GetResourcesCommand,
  CreateResourceCommand,
  PutMethodCommand,
  PutIntegrationCommand,
  PutMethodResponseCommand,
  PutIntegrationResponseCommand,
  CreateDeploymentCommand
} = require('@aws-sdk/client-api-gateway');

// Configuração do LocalStack
const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const apiGatewayClient = new APIGatewayClient(localstackConfig);

const LAMBDA_ARN = 'arn:aws:lambda:us-east-1:000000000000:function:CriarPedidoFunction';

/**
 * Configura o API Gateway
 */
async function setupApiGateway() {
  console.log('🌐 Configurando API Gateway...\n');

  try {
    // 1. Criar API REST
    console.log('📝 Criando API REST...');
    const createApiCommand = new CreateRestApiCommand({
      name: 'PedidosAPI',
      description: 'API para gerenciar pedidos do restaurante',
      endpointConfiguration: {
        types: ['REGIONAL']
      }
    });
    const apiResult = await apiGatewayClient.send(createApiCommand);
    const apiId = apiResult.id;
    console.log(`✅ API criada: ${apiId}\n`);

    // 2. Obter o recurso raiz
    console.log('📂 Obtendo recurso raiz...');
    const getResourcesCommand = new GetResourcesCommand({
      restApiId: apiId
    });
    const resourcesResult = await apiGatewayClient.send(getResourcesCommand);
    const rootResourceId = resourcesResult.items.find(r => r.path === '/').id;
    console.log(`✅ Recurso raiz: ${rootResourceId}\n`);

    // 3. Criar recurso /pedidos
    console.log('📂 Criando recurso /pedidos...');
    const createResourceCommand = new CreateResourceCommand({
      restApiId: apiId,
      parentId: rootResourceId,
      pathPart: 'pedidos'
    });
    const resourceResult = await apiGatewayClient.send(createResourceCommand);
    const pedidosResourceId = resourceResult.id;
    console.log(`✅ Recurso criado: /pedidos (${pedidosResourceId})\n`);

    // 4. Criar método POST
    console.log('🔨 Criando método POST...');
    const putMethodCommand = new PutMethodCommand({
      restApiId: apiId,
      resourceId: pedidosResourceId,
      httpMethod: 'POST',
      authorizationType: 'NONE',
      requestParameters: {}
    });
    await apiGatewayClient.send(putMethodCommand);
    console.log('✅ Método POST criado\n');

    // 5. Configurar integração com Lambda
    console.log('🔗 Configurando integração com Lambda...');
    const putIntegrationCommand = new PutIntegrationCommand({
      restApiId: apiId,
      resourceId: pedidosResourceId,
      httpMethod: 'POST',
      type: 'AWS_PROXY',
      integrationHttpMethod: 'POST',
      uri: `arn:aws:apigateway:us-east-1:lambda:path/2015-03-31/functions/${LAMBDA_ARN}/invocations`
    });
    await apiGatewayClient.send(putIntegrationCommand);
    console.log('✅ Integração configurada\n');

    // 6. Configurar resposta do método
    console.log('📤 Configurando respostas...');
    const putMethodResponseCommand = new PutMethodResponseCommand({
      restApiId: apiId,
      resourceId: pedidosResourceId,
      httpMethod: 'POST',
      statusCode: '200',
      responseParameters: {
        'method.response.header.Content-Type': true
      }
    });
    await apiGatewayClient.send(putMethodResponseCommand);

    const putIntegrationResponseCommand = new PutIntegrationResponseCommand({
      restApiId: apiId,
      resourceId: pedidosResourceId,
      httpMethod: 'POST',
      statusCode: '200',
      responseParameters: {
        'method.response.header.Content-Type': "'application/json'"
      }
    });
    await apiGatewayClient.send(putIntegrationResponseCommand);
    console.log('✅ Respostas configuradas\n');

    // 7. Fazer deploy da API
    console.log('🚀 Fazendo deploy da API...');
    const createDeploymentCommand = new CreateDeploymentCommand({
      restApiId: apiId,
      stageName: 'prod',
      description: 'Deploy inicial da API de pedidos'
    });
    await apiGatewayClient.send(createDeploymentCommand);
    console.log('✅ Deploy realizado com sucesso!\n');

    // 8. Exibir URL da API
    const apiUrl = `http://localhost:4566/restapis/${apiId}/prod/_user_request_/pedidos`;
    console.log('🎉 API Gateway configurado com sucesso!');
    console.log('\n📝 Informações da API:');
    console.log(`   API ID: ${apiId}`);
    console.log(`   Endpoint: POST ${apiUrl}`);
    console.log('\n💡 Exemplo de uso:');
    console.log(`   curl -X POST ${apiUrl} \\`);
    console.log(`     -H "Content-Type: application/json" \\`);
    console.log(`     -d '{"cliente":"João","itens":["Pizza","Refri"],"mesa":5}'`);

    // Salvar informações em arquivo
    const fs = require('fs');
    const path = require('path');
    const configPath = path.join(__dirname, '..', 'api-config.json');
    fs.writeFileSync(configPath, JSON.stringify({
      apiId: apiId,
      apiUrl: apiUrl,
      stage: 'prod'
    }, null, 2));
    console.log(`\n📄 Configuração salva em: api-config.json`);

  } catch (error) {
    console.error('❌ Erro ao configurar API Gateway:', error.message);
    console.error(error);
    process.exit(1);
  }
}

setupApiGateway();
