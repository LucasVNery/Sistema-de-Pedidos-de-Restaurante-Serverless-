const { LambdaClient, DeleteFunctionCommand, ListFunctionsCommand } = require('@aws-sdk/client-lambda');

const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const lambdaClient = new LambdaClient(localstackConfig);

async function cleanup() {
  console.log('🗑️  Limpando Lambdas antigas...\n');

  try {
    // Listar todas as funções
    const listCommand = new ListFunctionsCommand({});
    const functions = await lambdaClient.send(listCommand);

    if (functions.Functions.length === 0) {
      console.log('✅ Nenhuma Lambda encontrada para deletar.');
      return;
    }

    console.log(`Encontradas ${functions.Functions.length} Lambdas:`);
    functions.Functions.forEach(fn => {
      console.log(`   - ${fn.FunctionName}`);
    });

    console.log('\nDeletando...');

    // Deletar cada função
    for (const fn of functions.Functions) {
      try {
        const deleteCommand = new DeleteFunctionCommand({
          FunctionName: fn.FunctionName
        });
        await lambdaClient.send(deleteCommand);
        console.log(`   ✅ ${fn.FunctionName} deletada`);
      } catch (error) {
        console.log(`   ⚠️  Erro ao deletar ${fn.FunctionName}: ${error.message}`);
      }
    }

    console.log('\n✅ Limpeza concluída!');

  } catch (error) {
    console.error('❌ Erro durante limpeza:', error.message);
    process.exit(1);
  }
}

cleanup();
