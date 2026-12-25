import type { Pages } from './legal.en.ts'

const pt: Pages = {
  updated: 'Atualizado em 25 de dezembro de 2026.',
  privacy: [
    'Privacidade',
    [
      [
        'Quem somos',
        'O denovo é mantido por uma pessoa no Brasil, não por uma empresa. Essa pessoa decide como seus dados são usados e é a controladora deles pela LGPD. Para qualquer assunto sobre seus dados, inclusive pedidos ao encarregado pela proteção de dados, use /contact. Não precisa ter conta.',
      ],
      [
        'O que guardamos',
        'Seu ID e nome de usuário do Discord, quando você entrou pela primeira e pela última vez, e quando confirmou ter 18 anos ou mais.\nCom quem você formou duo, em qual jogo e servidor, e como isso aconteceu.\nSuas respostas ao "jogar de novo?", o que você tocou sobre como a pessoa jogou, os horários que você sugeriu ou combinou e os links de convite.\nSe você salva uma busca: jogo, servidor, modo, elo, função, idiomas, microfone, fuso horário e a frase que escreveu, e também horários, filtros e plataforma, se você escolher. Também guardamos quais partes dela outros jogadores atendem.\nQuem você chamou para jogar, quem chamou você, para quando e como terminou. Quem você escondeu da sua lista.\nNos duos que formamos, o quanto vocês dois se parecem em elo, microfone e idioma, e o quanto cada um atende ao que o outro pediu, em números. Usamos isso para melhorar o pareamento.\nSe você liga as notificações, o endereço que seu navegador nos dá para enviá-las.\nO nome no jogo que você digitou para um duo ou convite, se escondeu seu Discord.\nDenúncias que você envia ou recebe, com o texto escrito nelas.\nMensagens enviadas por /contact, com o contato para resposta, se você informar um, e sua conta, se você estiver conectado.\nQuantas vezes as coisas acontecem no site: uma visita, um login, um convite, uma busca e se ela achou alguém, uma entrada na fila, um duo formado, uma saída sem duo e quanto tempo a pessoa esperou. Cada registro tem a hora e, quando for o caso, o jogo, o servidor e o modo. Se você veio de um link que publicamos, tem uma palavra que indica qual. Nunca tem seu nome, sua conta, seu IP nem nada que você escreveu.\n\nO login é feito pelo Discord. Não guardamos sua senha nem sua chave de acesso do Discord, e não pedimos seu e-mail, amigos, servidores ou mensagens.',
      ],
      [
        'Como formamos os duos',
        'Usamos jogo, servidor, modo, elo, função, idioma e microfone, junto com o que duos anteriores disseram sobre você e o que você disse sobre os seus. A fila ao vivo descarta esses dados quando você sai.\nUma busca salva também usa seus horários, seus filtros e sua frase, e funciona enquanto você está fora. O código lê na frase os elos, funções, horários, microfone, modo e plataforma, e transforma isso em filtros que você pode mudar. Se você procura quem está online, a fila ao vivo usa a mesma busca. Ela termina depois de 14 dias, quando você a apaga ou quando mantém um duo naquele jogo. Aí apagamos a frase.\nUm modelo de IA que roda na Cloudflare lê sua frase ao lado das de até 20 jogadores que poderiam jogar com você. Ele recebe as frases e o que duos anteriores disseram, sem nomes, elos ou contas. Ele diz quais partes combinam. Não dá nota a ninguém, e quem decide a ordem é o código.\nNão escolhemos por gênero, idade, nacionalidade, cor da pele, religião, sexualidade, saúde ou aparência. Não escreva essas coisas, nem sobre você. Se você pedir uma delas, mostramos a parte que ignoramos.',
      ],
      [
        'Por que podemos usar',
        'Para entregar o serviço que você pediu: login, pareamento, buscas, respostas, convites, horários e as notificações que você ligou.\nPor interesse legítimo nosso e dos outros jogadores em um site seguro: denúncias, banimentos, pausas na fila, a contagem de quem jogaria de novo, o que duos anteriores dizem, avisos sobre denúncias confirmadas ou contas novas do Discord, não juntar as mesmas duas pessoas duas vezes e proteção contra abuso. Também contar como o site é usado, para melhorar.\nPara cumprir a lei: pedidos de privacidade, denúncias sobre menores e ordens legais.\n\nNão pedimos consentimento para isso e não usamos seus dados para anúncios.',
      ],
      [
        'O que os outros veem',
        'Antes de os dois aceitarem, um possível duo vê seu elo, se você informou, função, microfone, os idiomas que os dois falam e horários em que os dois podem jogar. Nunca vê sua frase. Vê quais partes da frase dela você atende, contraria ou não mencionou, então pode deduzir parte do que você escreveu. Vê também o ano em que sua conta do Discord foi criada, ou a idade dela em dias, se tiver menos de 30.\nDepois de cinco respostas sobre você, vê em quantas delas a pessoa jogaria com você de novo. Quando três duos diferentes tocam a mesma coisa sobre como você jogou, vê isso também, sem nomes.\nSe uma pessoa leu uma denúncia sobre você e confirmou, vê o motivo por seis meses. Você também vê, na página inicial, e pode recorrer em /contact.\nDepois que os dois aceitam, vê seu nome de usuário do Discord e o link do seu perfil. Se você ligou "Esconder meu Discord", vê o nome no jogo que você digitou, até você escolher mostrar seu Discord a ela.\nQuem abre seu link de convite vê esse mesmo nome, o jogo e o servidor.\nSe você entra em um duo como terceira pessoa, o duo de quem convidou vê esse nome primeiro. Depois decide se você vê o dele.\nSe você chama alguém para jogar, a pessoa vê que alguém chamou, o horário e esses mesmos dados, sem seu nome. Se você recusa um pedido ou esconde alguém da sua lista, não avisamos a outra pessoa. Quem você escondeu ainda pode chamar você para jogar.\n\nNunca mostramos quem respondeu, tocou ou denunciou o quê.',
      ],
      [
        'O que é automático',
        'O pareamento é automático. Os filtros dos dois decidem quem pode aparecer. A ordem depende de elo, horários, microfone, idioma, o que cada um pediu, o que duos anteriores disseram e quantos pedidos a pessoa já recebeu. Você pode pedir em /contact que uma pessoa olhe um resultado.\nSe três pessoas diferentes que juntamos com você denunciarem você em 30 dias, seu acesso à fila e às buscas é pausado sozinho. Ele também é pausado com uma única denúncia de que você pode ter menos de 18 anos, até uma pessoa revisar. Você pode pedir em /contact que uma pessoa revise.\nSe uma denúncia tem texto, escondemos os links, e-mails, telefones, arrobas e Riot IDs que conseguimos detectar. Alguns detalhes, como nomes, podem passar. Depois, um modelo de IA que roda na Cloudflare ajuda a ordenar a fila de análise. Quem decide é uma pessoa.',
      ],
      [
        'Quem mais recebe dados',
        'A Cloudflare hospeda o site, o banco de dados e o modelo de IA. Ela processa seu endereço IP para entregar e proteger o site e para limitar spam e excesso de acessos. Nós não guardamos seu IP.\nO Discord faz o login. O Google recebe o horário da partida só se você tocar em "Pôr no Google Agenda".\nSe você liga as notificações, elas passam pelo serviço do seu navegador, que é do Google, da Mozilla, da Microsoft ou da Apple. Ele fica sabendo que o denovo enviou algo e quando, não o que diz. O Ko-fi cuida das doações pelas regras dele.\nAutoridades recebem dados quando a lei exige, inclusive sinais de abuso ou aliciamento de criança.\n\nNão vendemos dados. Não há anúncios, e nada segue você pelo site nem em outros sites.',
      ],
      [
        'Outros países',
        'Estamos no Brasil. A Cloudflare e o Discord são empresas dos Estados Unidos e podem processar dados lá e em outros países. Enviamos os dados só para o site funcionar. A União Europeia reconhece que o Brasil oferece proteção de dados adequada.',
      ],
      [
        'Por quanto tempo',
        'Conta, duos e respostas: até você apagar a conta, ou depois de 24 meses sem entrar.\nBuscas: no máximo 14 dias.\nPedidos para jogar e quem você escondeu: 44 dias. Os dados da outra pessoa saem quando o pedido termina, ou em até um dia depois de ele vencer.\nO endereço para notificações: até você sair da conta naquele navegador, ou o navegador cancelar.\nDenúncias: 12 meses. Uma denúncia de que você pode ter menos de 18 anos fica por mais tempo se nenhuma pessoa a revisou ainda.\nMensagens de contato: 6 meses.\nRegistros de quantas vezes as coisas acontecem no site: 3 meses.\nSe você foi banido, ou disse ter menos de 18 anos: uma cópia embaralhada do seu ID do Discord, para a mesma conta não entrar de novo. Ela fica enquanto o banimento valer, ou por 12 meses depois da resposta sobre idade.\nLinks de convite param de funcionar em 24 horas e depois são removidos.\nDados apagados podem ficar em cópias de segurança do banco por até 30 dias.\n\nPodemos guardar algo por mais tempo se uma lei, uma ordem ou uma disputa na Justiça exigir.',
      ],
      [
        'Apagar a conta',
        '"Apagar minha conta", no seu perfil, remove sua conta, buscas, pedidos, duos, respostas, convites e as denúncias que você enviou. Dois tipos ficam, sem os dados da sua conta: a denúncia de que alguém pode ter menos de 18 anos, se nenhuma pessoa a revisou ainda, e a denúncia que marcamos como prova. A primeira fica até alguém revisar, e depois pelo mesmo prazo das outras denúncias. A segunda não tem data certa para ser apagada. Denúncias que outras pessoas fizeram sobre você ficam por até 12 meses, sem os dados da sua conta. Se o denovo fechar, apagamos os dados, salvo o que a lei mandar guardar.',
      ],
      [
        'Seus direitos',
        'Você pode pedir para ver, copiar, corrigir ou apagar seus dados, saber quem os recebeu, se opor a um uso ou limitar ele, e pedir revisão de algo automático. Use /contact. Podemos pedir que você mostre que a conta é sua. Respondemos em até 15 dias.\nVocê também pode reclamar à autoridade de proteção de dados. No Brasil, é a ANPD.',
      ],
      [
        'Cookies e dados no navegador',
        'Um cookie mantém você conectado por 30 dias. Outro dura 10 minutos durante o login com o Discord. Seu navegador também guarda o idioma da página, os idiomas que você fala, as escolhas da fila, a frase e os horários da sua busca, os nomes no jogo que você digitou e se você já viu a animação de abertura. Até você fechar a aba ou sair da conta, ele guarda também a última tela, para a página não piscar ao recarregar. Tudo isso serve para o que você pede ao site. Nada rastreia você.',
      ],
      [
        'Mudanças',
        'Quando esta página mudar, atualizamos a data. Mudanças importantes são avisadas no site antes de valerem.',
      ],
    ],
  ],
  terms: [
    'Termos',
    [
      [
        'O serviço',
        'O denovo ajuda duas pessoas a se encontrarem para jogar Valorant, League of Legends, TFT ou Overwatch. É mantido por uma pessoa no Brasil. Ao usar, você concorda com estes termos.',
      ],
      [
        'Só para 18+',
        'Você precisa ter 18 anos ou mais. Perguntamos sua data de nascimento uma vez e não guardamos. Não conferimos documentos, então contamos com a sua resposta e com as denúncias. Removemos contas de quem for mais novo. Se você acha que alguém tem menos de 18, denuncie ou escreva em /contact.',
      ],
      [
        'Como se comportar',
        'Sem assédio, ameaças, ódio ou mensagens sexuais.\nSem trapaça, elojob, venda ou compartilhamento de conta.\nSem vendas, propaganda ou golpes.\nSem elo falso, nome falso no jogo, denúncia falsa ou conta nova para fugir de banimento.\nSiga as regras do Discord e do seu jogo.',
      ],
      [
        'Quem você conhece',
        'Nós apresentamos jogadores. Não conferimos quem são e não acompanhamos suas chamadas ou conversas. Você escolhe com quem falar e jogar. Não passe senhas, documentos, dinheiro ou seu endereço. Se alguém estiver em perigo, chame a polícia. Abuso contra crianças também pode ser denunciado no Disque 100.',
      ],
      [
        'Denúncias e banimentos',
        'Uma denúncia desfaz o duo. Se três pessoas diferentes que juntamos com você denunciarem você em 30 dias, a fila e as buscas são pausadas até uma pessoa liberar ou as denúncias passarem de 30 dias. Uma única denúncia de que alguém pode ter menos de 18 anos também pausa a conta até uma pessoa revisar. Se uma pessoa confirma uma denúncia, os jogadores que caem com você veem o motivo por seis meses. Uma pessoa também pode banir uma conta que quebre estes termos. Peça o motivo ou recorra em /contact. Quem responde é uma pessoa.',
      ],
      ['Custo', 'O denovo é gratuito. Doações são opcionais, ajudam a manter o site e não dão vantagem.'],
      [
        'Mudanças e encerramento',
        'Você pode parar e apagar sua conta quando quiser. Podemos mudar ou fechar o site. Vamos tentar avisar no site antes. Quando estes termos mudarem, atualizamos a data e avisamos as mudanças importantes antes de valerem.',
      ],
      [
        'Responsabilidade',
        'Não prometemos que você vai achar um duo, que todo mundo é honesto ou que o site estará sempre no ar. Não controlamos o que as pessoas fazem ou dizem fora daqui. Continuamos responsáveis sempre que a lei disser, e nada aqui tira seus direitos de consumidor.',
      ],
      [
        'Lei e foro',
        'Vale a lei brasileira. Como consumidor, você pode entrar com ação onde mora. Se o seu país garante proteções das quais não dá para abrir mão, elas continuam valendo.',
      ],
      [
        'Contato',
        'Use /contact para dúvidas, recursos, pedidos de privacidade e avisos sobre menores de idade.',
      ],
    ],
  ],
}

export default pt
