const { LambdaClient, InvokeCommand, ListFunctionsCommand } = require('@aws-sdk/client-lambda');
const axios = require('axios');

const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const lambdaClient = new LambdaClient(localstackConfig);

async function diagnosticar() {
  console.log('🔍 DIAGNÓSTICO DO SISTEMA\n');
  console.log('='.repeat(60));

  try {
    // 1. Verificar Lambdas existentes
    console.log('\n1️⃣ Verificando Lambdas...');
    const listCommand = new ListFunctionsCommand({});
    const functions = await lambdaClient.send(listCommand);

    console.log(`   Lambdas encontradas: ${functions.Functions.length}`);
    functions.Functions.forEach(fn => {
      console.log(`   - ${fn.FunctionName} (${fn.Runtime})`);
    });

    // 2. Testar Lambda diretamente
    console.log('\n2️⃣ Testando Lambda CriarPedidoFunction diretamente...');

    const testPayload = {
      body: JSON.stringify({
        cliente: 'Test User',
        itens: ['Pizza Test'],
        mesa: 99
      })
    };

    console.log('   Payload:', JSON.stringify(testPayload, null, 2));

    const invokeCommand = new InvokeCommand({
      FunctionName: 'CriarPedidoFunction',
      Payload: JSON.stringify(testPayload)
    });

    const lambdaResponse = await lambdaClient.send(invokeCommand);
    const responsePayload = JSON.parse(Buffer.from(lambdaResponse.Payload).toString());

    console.log('   ✅ Lambda respondeu!');
    console.log('   Status Code:', responsePayload.statusCode);
    console.log('   Resposta:', JSON.stringify(responsePayload, null, 2));

    if (lambdaResponse.FunctionError) {
      console.log('   ⚠️ Erro na Lambda:', lambdaResponse.FunctionError);
    }

    // 3. Testar via API Gateway
    console.log('\n3️⃣ Testando via API Gateway...');

    const fs = require('fs');
    const path = require('path');
    const configPath = path.join(__dirname, '..', 'api-config.json');

    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      const apiUrl = config.apiUrl;

      console.log(`   URL: ${apiUrl}`);

      const pedidoTest = {
        cliente: 'Test API Gateway',
        itens: ['Item Test'],
        mesa: 88
      };

      try {
        const apiResponse = await axios.post(apiUrl, pedidoTest, {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        });

        console.log('   ✅ API Gateway respondeu!');
        console.log('   Status:', apiResponse.status);
        console.log('   Dados:', JSON.stringify(apiResponse.data, null, 2));
      } catch (apiError) {
        console.log('   ❌ Erro na API Gateway:');
        console.log('   Status:', apiError.response?.status || 'N/A');
        console.log('   Mensagem:', apiError.message);
        if (apiError.response?.data) {
          console.log('   Dados:', JSON.stringify(apiError.response.data, null, 2));
        }
      }
    } else {
      console.log('   ⚠️ api-config.json não encontrado');
    }

    // 4. Verificar logs da Lambda no LocalStack
    console.log('\n4️⃣ Dicas de troubleshooting:');
    console.log('   - Verifique os logs do Docker: docker logs localstack-pedidos');
    console.log('   - Execute: npm run deploy (para redeployar as Lambdas)');
    console.log('   - Execute: npm run setup-api (para reconfigurar API Gateway)');

    console.log('\n' + '='.repeat(60));
    console.log('✅ Diagnóstico concluído!');

  } catch (error) {
    console.error('\n❌ Erro durante diagnóstico:', error.message);
    console.error(error);
    process.exit(1);
  }
}

diagnosticar();
