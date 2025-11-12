const axios = require('axios');

/**
 * Verifica se o LocalStack está rodando e pronto
 */
async function checkLocalStack() {
  console.log('🔍 Verificando LocalStack...\n');

  try {
    // Verificar endpoint de saúde
    const response = await axios.get('http://localhost:4566/_localstack/health', {
      timeout: 5000
    });

    console.log('✅ LocalStack está rodando!\n');
    console.log('📊 Status dos Serviços:\n');

    const services = response.data.services;

    // Serviços necessários para o projeto
    const requiredServices = [
      'dynamodb',
      'sqs',
      's3',
      'sns',
      'lambda',
      'apigateway',
      'iam'
    ];

    let allRunning = true;

    requiredServices.forEach(service => {
      const status = services[service];
      const icon = status === 'running' || status === 'available' ? '✅' : '❌';
      console.log(`${icon} ${service.toUpperCase()}: ${status}`);

      if (status !== 'running' && status !== 'available') {
        allRunning = false;
      }
    });

    console.log('\n' + '='.repeat(50));

    if (allRunning) {
      console.log('🎉 Todos os serviços necessários estão rodando!');
      console.log('\nPróximos passos:');
      console.log('1. npm run setup      # Configurar infraestrutura');
      console.log('2. npm run deploy     # Deploy das Lambdas');
      console.log('3. npm run setup-api  # Configurar API Gateway');
      console.log('4. npm test           # Testar o sistema');
    } else {
      console.log('⚠️  Alguns serviços não estão disponíveis ainda.');
      console.log('Aguarde alguns segundos e tente novamente.');
    }

    console.log('='.repeat(50));

  } catch (error) {
    console.error('❌ LocalStack não está acessível!');
    console.error('\nPossíveis soluções:');
    console.error('1. Verifique se o Docker está rodando: docker ps');
    console.error('2. Inicie o LocalStack: docker-compose up -d');
    console.error('3. Aguarde 10-15 segundos após iniciar o LocalStack');
    console.error('\nErro:', error.message);
    process.exit(1);
  }
}

checkLocalStack();
