# Guia do KuroLayer

O **PC** guarda os dados da empresa. O **iPhone** se conecta a ele. Os dois são aplicativos.

## 1. Instalar no PC

1. Abra `instalador\KuroLayer-Instalador-1.7.2.exe`. Se já usa uma versão anterior, saia do KuroLayer antes (botão direito no ícone perto do relógio, **Sair**). Seus dados continuam, e uma cópia deles é guardada antes da atualização.
2. O Windows pode mostrar "O Windows protegeu o computador", porque o app não tem assinatura paga. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. Quando o Firewall perguntar, permita em **redes privadas**. Sem isso, o iPhone não encontra o PC.
4. Crie a conta do dono e guarde os 8 códigos reserva fora do PC.
5. Em **Configurações**, coloque seus contatos, a chave Pix e confira energia, desgaste e margem. Os valores que já vêm lá são só exemplo.

Fechar a janela não desliga o KuroLayer: ele fica perto do relógio para o iPhone continuar conectado. Para fechar de vez, clique com o botão direito no ícone e escolha **Sair**. Com o PC desligado ou suspenso, o iPhone não conecta.

## 2. Montar o app do iPhone no GitHub

O GitHub empresta um Mac pela internet, então você não precisa ter um.

### Enviar o projeto (só na primeira vez)

1. Crie uma conta em https://github.com, se ainda não tiver.
2. Instale o GitHub Desktop: https://desktop.github.com. Entre com a sua conta.
3. **File > Add local repository**, escolha esta pasta (`Craude impressao`). Ele vai dizer que ainda não é um repositório: clique em **create a repository** e depois em **Create repository**.
4. Clique em **Publish repository** e deixe marcado **Keep this code private**.

Seus dados, senhas e o instalador não vão junto: ficam fora do envio.

### Montar

1. Abra o repositório no site do GitHub e clique na aba **Actions**.
2. Se aparecer um pedido para habilitar os workflows, aceite.
3. À esquerda, clique em **App do iPhone**. À direita, **Run workflow** e depois no botão verde.
4. Espere ficar com o sinal verde. Clique na execução e, no fim da página, em **Artifacts**, baixe **KuroLayer-iPhone**.
5. Extraia o zip. Dentro está o `KuroLayer.ipa`.

Repositórios privados têm uma cota gratuita de minutos por mês, e os Macs gastam essa cota mais rápido. Por isso o app só é montado quando você clica.

Se der vermelho, baixe **registro-do-erro** no mesmo lugar e me mande.

### Instalar no iPhone

O arquivo sai sem assinatura, e o iPhone só aceita apps assinados. Há dois caminhos:

| | Grátis | Conta Apple Developer |
|---|---|---|
| Como | Sideloadly (https://sideloadly.io) no PC, com o iPhone no cabo | TestFlight |
| Validade | 7 dias, depois precisa reinstalar | 90 dias por versão no TestFlight |
| Bom para | testar e uso próprio | equipe e clientes |

**Caminho grátis:** abra o Sideloadly, arraste o `KuroLayer.ipa`, coloque seu Apple ID e clique em **Start**. É um programa de terceiros que pede seu Apple ID: se preferir, use um Apple ID separado. No iPhone:

1. **Ajustes > Geral > VPN e Gerenciamento de Dispositivo**, toque no seu Apple ID e em **Confiar**.
2. **Ajustes > Privacidade e Segurança > Modo de Desenvolvedor**, ligue e reinicie.

**Conta paga:** quando você tiver a conta, me peça para adicionar a assinatura e o envio ao TestFlight. É uma mudança no arquivo `.github/workflows/iphone.yml`.

## 3. Conectar o iPhone ao PC

1. Deixe os dois no mesmo Wi-Fi e o KuroLayer aberto no PC.
2. No PC: **Minha conta > Conectar iPhone**, digite sua senha. Aparece um QR code.
3. No iPhone: abra o KuroLayer, toque em **Ler QR code** e permita câmera e rede local.

O iPhone precisa ter senha ou Face ID ativado, senão ele não mostra os códigos de login.

### Fora de casa

O **Tailscale** cria uma ligação particular e criptografada entre o PC e o iPhone. Funciona pelo 4G ou por outro Wi-Fi.

1. No PC, instale o Tailscale (https://tailscale.com/download/windows) e entre com uma conta sua.
2. No iPhone, instale o Tailscale pela App Store, entre com a **mesma conta**, permita a VPN e deixe ligado.
3. No PC, em **Minha conta > Usar o iPhone fora de casa**, clique em **Já liguei, conferir**. Deve aparecer "Pronto neste PC".
4. Ainda no Wi-Fi de casa, abra o KuroLayer do iPhone uma vez. Ele aprende o caminho sozinho, sem QR code novo.
5. Teste: desligue o Wi-Fi do iPhone e abra o KuroLayer pelo 4G.

O PC precisa ficar ligado, com internet e com o KuroLayer aberto. Se ele entrar em suspensão, o iPhone não alcança.

**Preço:** o plano grátis do Tailscale (Personal) é só para uso **não comercial**. Para empresa, o plano Standard custava US$ 8 por usuário por mês em dezembro de 2026. Confira em https://tailscale.com/pricing.

**Atualize o PC primeiro.** O app do iPhone 1.7.2 só fala com o KuroLayer 1.7.2 ou mais novo no PC.

### Como a conexão é protegida

- **Pelo Tailscale**, tudo vai criptografado do iPhone até o PC, inclusive nos dados móveis.
- **O PC prova quem é.** Antes de mandar qualquer coisa, o iPhone confere se é mesmo o seu PC. Outro aparelho com o mesmo endereço não recebe nada.
- **Sua chave de acesso não viaja a cada uso.** Depois do primeiro login, cada pedido vai assinado e vale uma vez só.
- **Quem vem da internet aberta é recusado**, mesmo que a porta seja aberta por engano.

O que depende de você:

- Ligue a verificação em duas etapas na conta usada para entrar no Tailscale.
- Leia o QR code e faça logins novos só no seu Wi-Fi ou com o Tailscale ligado.
- **Não abra a porta 4780 no roteador** e não ligue o recurso Funnel do Tailscale.
- Perdeu o iPhone? No PC, vá em **Minha conta > Onde você está conectado > Desconectar** e remova o aparelho também no painel do Tailscale.

Sem o Tailscale, dentro do seu Wi-Fi, a conversa não é criptografada pelo KuroLayer: quem protege é a senha do Wi-Fi.

## 4. Como funciona o login

Usuário e senha não bastam. Todo login novo pede um código de 6 números que aparece no **seu iPhone**, e ele só mostra depois do Face ID ou da senha do aparelho. O código vale 5 minutos e uma vez só. O app precisa estar aberto no iPhone para o código aparecer.

- Quem você cadastrar recebe o código de você. Se a pessoa já tiver o app no iPhone, vê o próprio código lá.
- Enquanto você não conectar um iPhone, o código aparece no PC onde você já está.
- Perdeu o celular? Entre com um código reserva e desconecte o aparelho em **Minha conta**.

| | Dono | Equipe | Cliente |
|---|---|---|---|
| Loja | sim | sim | sim |
| Pedidos e tickets | todos | todos | só os seus |
| Avaliações | responde | responde | só as suas |
| Caixa e estoque | sim | sim, sem custos | não |
| Projetos e impressoras | sim | sim, sem custos | não |
| Calculadora, lucro, site, usuários, ajustes | sim | não | não |
| Criador de Conteúdo | sim | não | não |

Quem só opera o caixa não precisa de usuário: veja **Caixa e operadores**.

## 5. Lucro e caixa

- **Lucro**: o que você recebeu, menos o custo do que imprimiu, contas e perdas. O filamento só conta quando é usado.
- **Caixa**: o que entrou menos o que saiu do bolso. O filamento conta no dia da compra, e as parcelas de equipamentos no dia em que você paga.

**Taxas:** em **Dinheiro > Canais e taxas**, coloque a comissão que aparece no seu painel da Shopee e do Mercado Livre. Elas vêm zeradas, porque mudam por categoria e tipo de anúncio.

O filamento sai do estoque quando o pedido vai para **Pronto**. Se o rolo aberto acabar, o app abre um fechado sozinho.

O dinheiro vai direto para o seu Pix ou para a sua conta do Mercado Pago. O KuroLayer não guarda dinheiro e não emite nota fiscal.

## 6. Calculadora e Bambu Studio

1. No Bambu Studio, abra a peça e clique em **Fatiar**.
2. No KuroLayer, abra **Calculadora**. A placa aparece sozinha em alguns segundos, com peso, tempo e preço.
3. Confira o rolo escolhido e clique em **Salvar no catálogo** ou **Virar proposta**.

Se não aparecer, exporte o arquivo fatiado do Bambu e solte na Calculadora. Também dá para soltar um STL ou 3MF sem fatiar: o KuroLayer pede ao Bambu para fatiar com a impressora e a qualidade escolhidas em **Ligação com o Bambu**. Arquivos já fatiados no Orca, PrusaSlicer e Cura também funcionam.

### Acompanhar a Bambu Lab ao vivo

Mostra progresso, tempo, temperatura e câmera dentro do app, pela sua rede. O PC e a impressora precisam estar no mesmo Wi-Fi.

1. Na tela da impressora, abra as configurações de rede e anote o **endereço IP** e o **código de acesso**.
2. No app, abra **Impressoras**, clique em **Impressora** (ou nos ajustes de uma que já existe) e ligue **Acompanhar ao vivo**.
3. Digite os dois e salve. O número de série só é preciso se o app pedir.

Ler os dados costuma funcionar direto. Para **pausar e retomar** pelo app, a impressora pode pedir o **Modo LAN** e o **Modo Desenvolvedor**, ligados na tela dela. O Modo LAN desliga o acesso pelo Bambu Handy fora de casa, então só ligue se quiser essa troca. A câmera funciona com as linhas A1 e P1.

O **Bambu Connect** não resolve isso: a Bambu só deixa outros programas abrirem nele um arquivo para imprimir, sem comandos de pausar ou retomar. Quem tem esses comandos sem o Modo LAN é o **Bambu Local Server**, que exige pedir acesso à Bambu e esperar aprovação: https://wiki.bambulab.com/en/software/third-party-integration

Sem essa ligação, o app mostra o progresso **estimado** pelo tempo do pedido, e você avisa quando a peça ficou pronta.

## 7. Caixa e operadores

1. Em **Usuários > Operadores do caixa**, cadastre cada pessoa com um PIN de 4 a 6 números.
2. No aparelho do balcão, entre com a sua conta e clique em **Usar este aparelho no balcão**. A partir daí ele só abre o caixa, com PIN.
3. Para voltar ao app completo: **Sou o gestor** e a sua senha.

O fechamento é cego: a pessoa conta e digita os valores sem ver quanto devia ter. Você compara em **Dinheiro > Turnos do caixa**. Leitor de código de barras USB funciona sem configurar: ele digita o código e aperta Enter. O código de cada peça fica no cadastro do projeto.

## 8. Seu site

O modelo **Loja** tem busca, categorias, sua divulgação em cima e as peças embaixo. O site que você já publicou continua como está. Para usar o visual novo, vá em **Meu site > Estilo > Recomeçar com um modelo > Loja** e depois publique. Isso troca o que você montou antes.

Em **Meu site**, monte as páginas arrastando textos, botões, imagens e vetores. O rascunho salva sozinho, e o público só vê o que você **Publicar**.

### Testar na internet (grátis)

1. No editor, abra **Internet** e clique em **Instalar o cloudflared**. É o programa gratuito da Cloudflare que cria o endereço com cadeado. Aceite os termos na janela que abrir.
2. Volte, clique em **Já instalei** e em **Colocar no ar**.

O endereço de teste muda toda vez que liga. Serve para experimentar, não para divulgar.

### Usar um endereço seu

1. Registre um domínio (os `.com.br` são em https://registro.br, com pagamento anual) e adicione a uma conta grátis em https://dash.cloudflare.com.
2. No painel da Cloudflare, procure por **Tunnels** e crie um túnel do tipo **Cloudflared**. Copie a chave: é o texto longo que aparece no comando de instalação. Não precisa rodar o comando.
3. No mesmo túnel, adicione o seu endereço público apontando para `http://localhost:4800`. O editor mostra o número certo se ele for diferente.
4. No KuroLayer, em **Internet > Endereço meu**, cole o endereço e a chave e clique em **Colocar no ar**.

A chave dá acesso ao túnel: não mande para ninguém.

**O site só fica no ar com o PC ligado, com internet e o KuroLayer aberto.** Desligue a suspensão automática do Windows se quiser o site disponível à noite. Por ele só passam as páginas e os pedidos de orçamento: login, custos e dados internos ficam fora.

## 9. Clientes e a loja

O cadastro dos clientes é seu. Em **Clientes**, no menu Produção 3D, você cria, edita e abre cada um para ver todos os pedidos dele.

- **O telefone identifica a pessoa.** Em **Novo pedido**, digite o número: se já for cliente, nome, e-mail e endereço se preenchem. Se não for, o cadastro nasce junto com o pedido.
- **Login:** ninguém cria conta sozinho. Abra o cliente, clique em **Criar login** e passe o usuário e a senha para ele. A equipe edita cadastros, mas só o dono cria login. No primeiro acesso, o código aparece para você, no iPhone ou no PC.
- **Pedidos do site:** quem usa um telefone já cadastrado é ligado ao cliente certo, mas o site nunca mostra os dados guardados. O pedido só aparece na conta da pessoa depois que você aprova.

Qualquer pessoa pode ver a loja e pedir sem conta. Quem tem conta acompanha tudo.

Hoje isso funciona nos apps conectados ao seu PC. Se ligar **Loja na sua rede** em Configurações, quem estiver no seu Wi-Fi também abre pelo navegador. Para clientes de qualquer lugar, use **Meu site**.

## 10. Cópias de segurança

O app faz uma cópia do banco por dia e guarda as últimas 14. Abra em **Configurações > Abrir cópias de segurança** e copie de vez em quando para um pendrive ou nuvem: as cópias ficam no mesmo PC. As fotos ficam na pasta `fotos`, ao lado da pasta `copias`, e precisam ser copiadas também.

O programa já se chamou Camada, e a pasta dos dados guarda esse nome de propósito.

Para restaurar: saia do KuroLayer, copie o arquivo escolhido para a pasta `dados` com o nome `camada.db` e apague `camada.db-wal` e `camada.db-shm`, se existirem.

## 11. Pedido, aprovação, Pix e cartão

1. O cliente pede pelo site e recebe um link só dele para acompanhar.
2. O pedido aparece em **Pedidos** como **Esperando resposta**. Clique em **Aprovar pedido**, com frete e prazo, ou em **Recusar**, com o motivo.
3. Só depois do seu sim aparecem o **QR code do Pix**, já com o valor, e o botão do cartão.
4. Se era um orçamento sem preço, você manda o valor e o cliente aprova no link antes de pagar.

O link não chega sozinho ao cliente: ele fica com quem fez o pedido, e você pode mandar de novo pelo botão **Avisar cliente** dentro do pedido.

### Pix

Em **Configurações > Pagamentos**, coloque chave, nome e cidade. Faça um Pix de teste de valor baixo antes de divulgar. O dinheiro cai direto na sua conta, e por isso o KuroLayer não sabe quando caiu: confira no banco e clique em **Registrar pagamento**.

### Cartão pelo Mercado Pago (opcional)

1. Entre em https://www.mercadopago.com.br/developers/panel/app com a sua conta e crie uma aplicação do tipo **Checkout Pro**.
2. Em **Credenciais de produção**, copie o **Access Token**.
3. Cole em **Configurações > Pagamentos** e clique em **Ligar cartão**.

Não tem mensalidade: o Mercado Pago desconta uma taxa de cada venda. Veja a sua em **Seu negócio > Custos**, no app deles. O cliente digita o cartão na página do Mercado Pago, nunca no seu site, e o KuroLayer anota o pagamento e a taxa sozinho em alguns minutos. O token dá acesso à sua conta: não mande para ninguém.

## 12. Criador de Conteúdo

O app abre com dois cartões, **Impressão 3D** e **Criador de Conteúdo**, e mostra o que está esperando em cada um. Para trocar depois, use o seletor em cima do menu (no iPhone, no topo da tela). **Início** volta à tela inicial, e **Ctrl+K** busca qualquer tela, pedido, peça ou filamento.

Tudo aqui é separado por perfil: contas, ideias, calendário, horários e números. Troque de perfil na barra de cima.

- **Criar:** **Perfis > Criar perfil**. Escolha nome, cor, foto e os assuntos. As ideias usam os assuntos.
- **Editar ou remover:** **Perfis > Editar**. O perfil removido sai das telas, mas dá para trazer de volta na mesma página.

1. Em **Contas**, adicione os canais do perfil que está aberto.
2. Em **Roteiros & Ideias**, clique em **Gerar ideias**, guarde as boas e leve cada uma de etapa em etapa.
3. Agende no **Cronograma**. Na hora, o KuroLayer avisa, com o app aberto. Quem publica é você, na plataforma.
4. Em **Melhores horários**, veja o mapa de cada plataforma. Com 10 posts seus, ele começa a seguir o seu público.

| | O que vem sozinho | O que falta |
|---|---|---|
| YouTube | últimos vídeos e visualizações | inscritos e buscas pedem uma chave grátis |
| Twitch | nada sem chave | a chave grátis traz gravações e jogos em alta |
| TikTok e Instagram | nada | você anota os números; o app leva até a página oficial de tendências |

O passo a passo das chaves está em **Contas**.

**Gravação:** abre o roteiro no teleprompter e guarda no PC o vídeo gravado pelo iPhone. **Assets & Modelos:** cinco pastas dentro de `Vídeos\3D Ashiko` no PC. O que você colocar nelas pelo Windows também aparece no app. O app ainda não publica nem edita vídeos.

## 13. Deixar com a sua cara

O app vem com o tema **3D Ashiko**, bem escuro. Se ele cansar ou embaçar a vista, escolha **Cinza macio**, que é mais claro e tem menos contraste. Para um tema claro, escolha **Dia claro**.

Em **Configurações > Aparência**: cores, letra dos títulos, logo e ícone do programa. O ícone do iPhone só muda quando o app é montado de novo no GitHub.

## 14. Kuro, o assistente

O Kuro é o botão com a garra no canto inferior direito. Clique nele e fale, ou escreva o pedido.

### Ensinar a sua voz

1. Vá em **Configurações > Kuro**.
2. Em **Microfone**, escolha o aparelho que ele deve ouvir e faça o teste.
3. Em **Sua voz**, grave as 7 frases num lugar silencioso e confirme com a sua senha.
4. Ligue **Atender quando eu disser "Ei, Kuro!"**.

A partir daí ele só obedece a você. Se ele não reconhecer você, use o rigor **Tolerante** ou grave de novo. Uma gravação da sua voz pode enganar o Kuro, por isso ele nunca substitui a senha.

### O que pedir

- **Abrir telas:** "abre a lista de clientes", "vai para o estoque", "me mostra a aparência". Vale para todas as telas, para as abas de Dinheiro, Estoque e Configurações e para os filtros de Pedidos. "Volta" retorna à tela anterior.
- **Ouvir listas:** "me diz a lista de clientes", "quais são os pedidos atrasados?", "quais entregas tenho hoje?". Ele lê de cinco em cinco; responda "mais" para continuar.
- **Abrir algo novo:** "cria um projeto novo", "cadastra um filamento", "abre um ticket".
- "Quais telas você abre?" faz ele dizer todas.
- "Ei, Kuro! Registre um novo pedido para o cliente Fulano Silva."
- "Ei, Kuro! O pedido 12 ficou pronto." Ele pergunta antes de mudar; responda "sim".
- "Quanto tem de PLA azul?", "Mostra os pedidos atrasados", "Anota uma ideia: vídeo do vaso".

Se houver dois clientes com o mesmo nome, ele abre **Clientes** com a busca pronta e espera o seu clique. Pagamentos, senhas, acessos e o que apaga também ficam só no seu clique. Lucro, telefone e endereço ele mostra na tela, mas não fala.

### Voz e jeito

Em **Jeito dele** você escolhe voz **Masculina**, **Neutra** ou **Feminina**, o timbre, a velocidade e a cor. Em **Suas frases** você cria apelidos para os pedidos. O primeiro botão da página liga ou desliga o Kuro naquele aparelho.

### No iPhone

O som vai do iPhone para o seu PC, pela sua rede, e é entendido lá. Por isso o PC precisa estar ligado e o app aberto na tela. Permita o microfone quando o iPhone pedir. Se PC e iPhone estiverem no mesmo cômodo, deixe o "Ei, Kuro!" ligado em um só, senão os dois respondem.

As partes de voz são gratuitas e rodam no PC, sem internet. Os créditos e licenças estão em `voz/CREDITOS.txt`.

## Para quem for mexer no código

```powershell
npm install
npm run iniciar   # abre o app
npm run teste     # roda os testes
npm run exe       # gera o instalador
```

As regras de visual estão em [DESIGN.md](DESIGN.md).

`server/` regras e banco, `src/` telas, `electron/` app do Windows, `ios/` e `plugins/` app do iPhone.

A pasta `voz/` (modelos do Kuro) fica fora do GitHub porque passa do limite de tamanho de lá. O app do iPhone não precisa dela, mas o instalador do PC precisa: guarde uma cópia da pasta do projeto inteira.
