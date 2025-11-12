const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand } = require('@aws-sdk/lib-dynamodb');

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

async function verPedidos() {
  console.log('📋 Listando todos os pedidos...\n');

  try {
    const scanCommand = new ScanCommand({
      TableName: 'Pedidos'
    });

    const result = await docClient.send(scanCommand);

    if (!result.Items || result.Items.length === 0) {
      console.log('❌ Nenhum pedido encontrado.');
      return;
    }

    console.log(`✅ Total de pedidos: ${result.Items.length}\n`);

    // Separar por status
    const pendentes = result.Items.filter(p => p.status === 'PENDENTE');
    const concluidos = result.Items.filter(p => p.status === 'CONCLUIDO');

    console.log('📊 Estatísticas:');
    console.log(`   Pendentes: ${pendentes.length}`);
    console.log(`   Concluídos: ${concluidos.length}\n`);

    // Mostrar pedidos pendentes
    if (pendentes.length > 0) {
      console.log('⏳ PEDIDOS PENDENTES:');
      pendentes.forEach((pedido, idx) => {
        console.log(`\n${idx + 1}. ID: ${pedido.id}`);
        console.log(`   Cliente: ${pedido.cliente}`);
        console.log(`   Mesa: ${pedido.mesa}`);
        console.log(`   Itens: ${pedido.itens.join(', ')}`);
        console.log(`   Criado em: ${pedido.criadoEm}`);
      });
      console.log();
    }

    // Mostrar pedidos concluídos
    if (concluidos.length > 0) {
      console.log('✅ PEDIDOS CONCLUÍDOS:');
      concluidos.forEach((pedido, idx) => {
        console.log(`\n${idx + 1}. ID: ${pedido.id}`);
        console.log(`   Cliente: ${pedido.cliente}`);
        console.log(`   Mesa: ${pedido.mesa}`);
        console.log(`   Itens: ${pedido.itens.join(', ')}`);
        console.log(`   Criado em: ${pedido.criadoEm}`);
        console.log(`   Processado em: ${pedido.processadoEm}`);
        console.log(`   Comprovante S3: ${pedido.comprovante}`);
      });
      console.log();
    }

    // Verificar se há pedidos pendentes há muito tempo
    const agora = new Date();
    const pedidosAntigos = pendentes.filter(p => {
      const criado = new Date(p.criadoEm);
      const diferenca = (agora - criado) / 1000; // segundos
      return diferenca > 30; // mais de 30 segundos
    });

    if (pedidosAntigos.length > 0) {
      console.log('⚠️  ATENÇÃO: Pedidos pendentes há mais de 30 segundos:');
      pedidosAntigos.forEach(p => {
        console.log(`   • ${p.id} (${p.cliente}, mesa ${p.mesa})`);
      });
      console.log('\n💡 Isso pode indicar problema no processamento via SQS.');
      console.log('   Verifique: docker logs localstack-pedidos');
    }

  } catch (error) {
    console.error('❌ Erro ao buscar pedidos:', error.message);
    throw error;
  }
}

verPedidos();
