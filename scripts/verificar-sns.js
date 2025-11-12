const { SNSClient, ListTopicsCommand, ListSubscriptionsByTopicCommand, GetTopicAttributesCommand } = require('@aws-sdk/client-sns');

const localstackConfig = {
  endpoint: 'http://localhost:4566',
  region: 'us-east-1',
  credentials: {
    accessKeyId: 'test',
    secretAccessKey: 'test'
  }
};

const snsClient = new SNSClient(localstackConfig);

async function verificarSNS() {
  console.log('📢 Verificando SNS...\n');

  try {
    // 1. Listar todos os tópicos
    console.log('1️⃣ Tópicos SNS existentes:');
    const listTopicsCommand = new ListTopicsCommand({});
    const topics = await snsClient.send(listTopicsCommand);

    if (!topics.Topics || topics.Topics.length === 0) {
      console.log('   Nenhum tópico encontrado.\n');
      return;
    }

    for (const topic of topics.Topics) {
      console.log(`   📌 ${topic.TopicArn}`);

      // 2. Buscar atributos do tópico
      try {
        const getAttrsCommand = new GetTopicAttributesCommand({
          TopicArn: topic.TopicArn
        });
        const attrs = await snsClient.send(getAttrsCommand);

        console.log(`      DisplayName: ${attrs.Attributes.DisplayName || 'N/A'}`);
        console.log(`      Mensagens publicadas: ${attrs.Attributes.MessagesPublished || '0'}`);
      } catch (e) {
        console.log(`      Erro ao buscar atributos: ${e.message}`);
      }

      // 3. Listar assinaturas do tópico
      try {
        const listSubsCommand = new ListSubscriptionsByTopicCommand({
          TopicArn: topic.TopicArn
        });
        const subs = await snsClient.send(listSubsCommand);

        console.log(`      Assinaturas: ${subs.Subscriptions?.length || 0}`);

        if (subs.Subscriptions && subs.Subscriptions.length > 0) {
          subs.Subscriptions.forEach((sub, idx) => {
            console.log(`        ${idx + 1}. ${sub.Protocol} → ${sub.Endpoint}`);
            console.log(`           Status: ${sub.SubscriptionArn === 'PendingConfirmation' ? 'Pendente' : 'Confirmado'}`);
          });
        } else {
          console.log('        Nenhuma assinatura configurada.');
          console.log('        💡 As mensagens estão sendo publicadas mas não há assinantes para recebê-las.');
        }
      } catch (e) {
        console.log(`      Erro ao listar assinaturas: ${e.message}`);
      }

      console.log();
    }

    console.log('ℹ️  Sobre o SNS neste projeto:');
    console.log('   • A Lambda ProcessarPedido publica notificações no tópico quando um pedido é concluído');
    console.log('   • As mensagens contêm: ID do pedido, nome do cliente e número da mesa');
    console.log('   • Como não há assinantes configurados, as mensagens são publicadas mas não são entregues');
    console.log('   • Para receber notificações, você pode adicionar assinantes (email, SMS, HTTP, Lambda)');
    console.log();
    console.log('📝 Como adicionar um assinante de email:');
    console.log('   aws sns subscribe \\');
    console.log('     --topic-arn arn:aws:sns:us-east-1:000000000000:PedidosConcluidos \\');
    console.log('     --protocol email \\');
    console.log('     --notification-endpoint seu-email@exemplo.com \\');
    console.log('     --endpoint-url http://localhost:4566 \\');
    console.log('     --region us-east-1');

  } catch (error) {
    console.error('❌ Erro ao verificar SNS:', error.message);
    throw error;
  }
}

verificarSNS();
