const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function fazerPedido() {
  try {
    // Ler a URL da API do arquivo de configuração
    const configPath = path.join(__dirname, 'api-config.json');

    if (!fs.existsSync(configPath)) {
      console.error('❌ Arquivo api-config.json não encontrado!');
      console.error('   Execute: npm run setup-api');
      process.exit(1);
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const apiUrl = config.apiUrl;

    // Dados do pedido
    const pedido = {
      cliente: "João Silva",
      itens: ["Pizza Margherita", "Refrigerante", "Sobremesa"],
      mesa: 5
    };

    console.log('📤 Enviando pedido...');
    console.log('URL:', apiUrl);
    console.log('Dados:', JSON.stringify(pedido, null, 2));
    console.log();

    // Fazer requisição
    const response = await axios.post(apiUrl, pedido, {
      headers: { 'Content-Type': 'application/json' }
    });

    console.log('✅ Pedido criado com sucesso!');
    console.log('Status HTTP:', response.status);
    console.log('\n📋 Resposta:');
    console.log(JSON.stringify(response.data, null, 2));

    if (response.data.pedido) {
      console.log('\n📝 Informações do Pedido:');
      console.log('   ID:', response.data.pedido.id);
      console.log('   Cliente:', response.data.pedido.cliente);
      console.log('   Mesa:', response.data.pedido.mesa);
      console.log('   Status:', response.data.pedido.status);
      console.log('   Criado em:', response.data.pedido.criadoEm);
    }

  } catch (error) {
    console.error('\n❌ Erro ao criar pedido!');
    console.error('Mensagem:', error.message);

    if (error.response) {
      console.error('Status HTTP:', error.response.status);
      console.error('Dados:', JSON.stringify(error.response.data, null, 2));
    }

    process.exit(1);
  }
}

// Executar
fazerPedido();
