const { LambdaClient, CreateFunctionCommand, CreateEventSourceMappingCommand, GetFunctionCommand } = require('@aws-sdk/client-lambda');
const { IAMClient, CreateRoleCommand, GetRoleCommand } = require('@aws-sdk/client-iam');
const { SQSClient, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const archiver = require('archiver');

const execPromise = promisify(exec);

// Configuração do LocalStack
const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const lambdaClient = new LambdaClient(localstackConfig);
const iamClient = new IAMClient(localstackConfig);
const sqsClient = new SQSClient(localstackConfig);

const QUEUE_URL = 'http://localhost:4566/000000000000/FilaPedidos';

/**
 * Cria o role IAM para as Lambdas
 */
async function criarRoleIAM() {
  console.log('🔐 Criando role IAM para as Lambdas...');

  const roleName = 'lambda-execution-role';

  try {
    // Tentar obter o role existente
    await iamClient.send(new GetRoleCommand({ RoleName: roleName }));
    console.log('✅ Role IAM já existe, reutilizando...\n');
    return `arn:aws:iam::000000000000:role/${roleName}`;
  } catch (error) {
    // Role não existe, criar novo
    const trustPolicy = {
      Version: '2012-10-17',
      Statement: [{
        Effect: 'Allow',
        Principal: { Service: 'lambda.amazonaws.com' },
        Action: 'sts:AssumeRole'
      }]
    };

    const createRoleCommand = new CreateRoleCommand({
      RoleName: roleName,
      AssumeRolePolicyDocument: JSON.stringify(trustPolicy)
    });

    await iamClient.send(createRoleCommand);
    console.log('✅ Role IAM criado com sucesso!\n');
    return `arn:aws:iam::000000000000:role/${roleName}`;
  }
}

/**
 * Cria um pacote ZIP da função Lambda usando archiver
 */
async function criarZipLambda(lambdaPath, zipName) {
  console.log(`📦 Criando pacote ZIP para ${zipName}...`);

  const zipPath = path.join(__dirname, '..', 'dist', zipName);
  const distDir = path.join(__dirname, '..', 'dist');

  // Criar diretório dist se não existir
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  // Copiar node_modules para a pasta da lambda
  const nodeModulesSource = path.join(__dirname, '..', 'node_modules');
  const nodeModulesTarget = path.join(lambdaPath, 'node_modules');

  if (!fs.existsSync(nodeModulesTarget)) {
    console.log('   Copiando node_modules...');
    if (process.platform === 'win32') {
      await execPromise(`xcopy "${nodeModulesSource}" "${nodeModulesTarget}" /E /I /Q /Y`);
    } else {
      await execPromise(`cp -r "${nodeModulesSource}" "${nodeModulesTarget}"`);
    }
  }

  // Criar ZIP usando archiver
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', {
      zlib: { level: 9 }
    });

    output.on('close', () => {
      console.log(`✅ ZIP criado: ${zipPath} (${archive.pointer()} bytes)\n`);
      resolve(zipPath);
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);

    // Adicionar todos os arquivos do diretório da Lambda
    archive.directory(lambdaPath, false);

    archive.finalize();
  });
}

/**
 * Cria ou atualiza uma função Lambda
 */
async function criarLambda(functionName, zipPath, roleArn, handler, description) {
  console.log(`🚀 Criando função Lambda: ${functionName}...`);

  const zipContent = fs.readFileSync(zipPath);

  try {
    // Tentar obter a função existente
    await lambdaClient.send(new GetFunctionCommand({ FunctionName: functionName }));
    console.log(`⚠️  Função ${functionName} já existe. Pule ou delete manualmente.\n`);
  } catch (error) {
    // Função não existe, criar nova
    const createFunctionCommand = new CreateFunctionCommand({
      FunctionName: functionName,
      Runtime: 'nodejs18.x',
      Role: roleArn,
      Handler: handler,
      Code: {
        ZipFile: zipContent
      },
      Description: description,
      Timeout: 30,
      Environment: {
        Variables: {
          // No LocalStack, Lambdas dentro do container precisam usar host.docker.internal
          AWS_ENDPOINT: 'http://host.docker.internal:4566',
          QUEUE_URL: 'http://host.docker.internal:4566/000000000000/FilaPedidos'
        }
      }
    });

    await lambdaClient.send(createFunctionCommand);
    console.log(`✅ Função Lambda ${functionName} criada com sucesso!\n`);
  }
}

/**
 * Configura o mapeamento de eventos SQS para Lambda
 */
async function configurarEventSourceMapping() {
  console.log('🔗 Configurando mapeamento de eventos SQS -> Lambda...');

  // Obter ARN da fila
  const getQueueAttrsCommand = new GetQueueAttributesCommand({
    QueueUrl: QUEUE_URL,
    AttributeNames: ['QueueArn']
  });
  const queueAttrs = await sqsClient.send(getQueueAttrsCommand);
  const queueArn = queueAttrs.Attributes.QueueArn;

  const createMappingCommand = new CreateEventSourceMappingCommand({
    EventSourceArn: queueArn,
    FunctionName: 'ProcessarPedidoFunction',
    BatchSize: 10,
    Enabled: true
  });

  try {
    await lambdaClient.send(createMappingCommand);
    console.log('✅ Mapeamento de eventos configurado com sucesso!\n');
  } catch (error) {
    if (error.name === 'ResourceConflictException') {
      console.log('⚠️  Mapeamento de eventos já existe.\n');
    } else {
      throw error;
    }
  }
}

/**
 * Função principal de deploy
 */
async function deploy() {
  console.log('🚀 Iniciando deploy das funções Lambda...\n');

  try {
    // 1. Criar role IAM
    const roleArn = await criarRoleIAM();

    // 2. Criar ZIPs das Lambdas
    const criarPedidoZip = await criarZipLambda(
      path.join(__dirname, '..', 'lambdas', 'criar-pedido'),
      'criar-pedido.zip'
    );

    const processarPedidoZip = await criarZipLambda(
      path.join(__dirname, '..', 'lambdas', 'processar-pedido'),
      'processar-pedido.zip'
    );

    // 3. Criar funções Lambda
    await criarLambda(
      'CriarPedidoFunction',
      criarPedidoZip,
      roleArn,
      'index.handler',
      'Função para criar novos pedidos'
    );

    await criarLambda(
      'ProcessarPedidoFunction',
      processarPedidoZip,
      roleArn,
      'index.handler',
      'Função para processar pedidos da fila SQS'
    );

    // 4. Configurar mapeamento de eventos SQS
    await configurarEventSourceMapping();

    console.log('🎉 Deploy concluído com sucesso!');
    console.log('\n📝 Funções Lambda criadas:');
    console.log('   - CriarPedidoFunction');
    console.log('   - ProcessarPedidoFunction');

  } catch (error) {
    console.error('❌ Erro durante o deploy:', error.message);
    console.error(error);
    process.exit(1);
  }
}

deploy();
