// Fonte dos textos de interface. O `en.ts` é tipado a partir daqui: chave
// faltando lá quebra o `npm run check`. Fatos sobre o Gustavo ficam no conteúdo
// (src/content), não aqui.
const pt = {
  meta: {
    siteName: "Gustavo França",
    jobTitle: "Desenvolvedor full-stack",
    // Depois do nome, no título da home: é o que aparece no resultado da busca.
    homeTitle: "Desenvolvedor full-stack em Guarapuava, PR",
    homeDescription:
      "Desenvolvedor full-stack em Guarapuava, Paraná. Sites, sistemas web e IA aplicada, com projetos no ar e estudos de caso.",
    projectsDescription:
      "Projetos de Gustavo França com estudo de caso: contexto, arquitetura, desafios e resultado.",
    aboutDescription:
      "Quem é Gustavo França, desenvolvedor full-stack em Guarapuava, PR: formação, trajetória, idiomas e a stack que usa nos projetos.",
    nowDescription:
      "O que Gustavo França está estudando neste momento: arquitetura de software, estruturas de dados e inteligência artificial.",
    contactDescriptionNoForm:
      "Fale com Gustavo França, desenvolvedor full-stack em Guarapuava, PR: e-mail e GitHub.",
    privacyDescriptionNoForm:
      "Como o site de Gustavo França trata os seus dados: não há formulário, e o site não grava cookies.",
    contactDescription:
      "Fale com Gustavo França, desenvolvedor full-stack em Guarapuava, PR: formulário de contato, e-mail e GitHub.",
    privacyDescription:
      "Como o site de Gustavo França trata os seus dados: o formulário envia e não guarda nada, e o site não grava cookies.",
    // Texto alternativo da imagem Open Graph. {title} é o título completo da página.
    ogImageAlt: "Cartão de compartilhamento: {title}",
  },
  a11y: {
    skipToContent: "Pular para o conteúdo",
    mainNav: "Navegação principal",
    homeLink: "Gustavo França, página inicial",
  },
  nav: {
    home: "Início",
    projects: "Projetos",
    about: "Sobre",
    contact: "Contato",
  },
  language: {
    switchLabel: "Mudar idioma",
    pt: "Português",
    en: "English",
  },
  hero: {
    // Cabe em uma linha no celular: com duas, a frase de cima sobe para o rubi.
    available: "Guarapuava, PR. Aberto a oportunidades.",
    // "full-stack" não quebra no hífen: o Hero o embrulha em nowrap.
    role: "Desenvolvedor full-stack: web, APIs, mobile e IA.",
    seeProjects: "Ver projetos",
    downloadCv: "Baixar CV",
    talkToMe: "Falar comigo",
  },
  home: {
    allProjects: "Todos os projetos",
    fullStack: "Ver stack completa",
    fullTimeline: "Trajetória completa",
    present: "atual",
    contactText: "Tem uma vaga ou um projeto em mente? Me escreva.",
    moreAbout: "Mais sobre mim",
    // Dica do cursor sobre o rubi.
    drag: "Arraste",
    // Embaixo do rubi, só se o 3D demorar a ficar pronto.
    loadingGem: "Lapidando o rubi…",
  },
  // A história do rubi na home: a ideia chega bruta e sai lapidada.
  story: {
    title: "Da ideia ao projeto",
    box: "sua ideia",
    steps: [
      {
        word: "ideia",
        title: "Você teve uma ideia.",
        text: "Ela ainda está fechada: sem tela, sem prazo, sem forma. Mas tem valor, e é daí que eu começo.",
      },
      {
        word: "bruta",
        title: "Eu recebi.",
        text: "Abro com você e olho de perto: que problema ela resolve, para quem, e o que pode ficar para depois.",
      },
      {
        word: "corte",
        title: "Aí eu lapido.",
        text: "Um corte de cada vez. Você vê cada parte ficar pronta, testa e diz o que mudar.",
      },
      {
        word: "rubi",
        title: "E ela brilha.",
        text: "No ar, rápida e fácil de usar. E, quando a ideia crescer, dá para lapidar de novo.",
      },
    ],
  },
  sections: {
    howIWork: "Como eu trabalho",
    timeline: "Trajetória",
    allProjects: "Projetos",
    languages: "Idiomas",
    links: "Fale direto comigo",
    courses: "Cursos",
  },
  stack: {
    // Título da seção de stack (home e Sobre).
    title: "Com o que eu trabalho",
    usedIn: "usado em",
    // Nível de conhecimento: a barra de nível tem este texto oculto ao lado, e a
    // legenda mostra os três (cor não pode ser o único meio, WCAG 1.4.1).
    levelLegend: "Legenda dos níveis de conhecimento",
    // {level} é trocado pelo nome do nível. Entre parênteses: o leitor de tela lê
    // "React (nível: avançado)", sem vírgula solta depois do espaço do nome.
    levelOf: "(nível: {level})",
    levels: {
      basic: "básico",
      intermediate: "intermediário",
      advanced: "avançado",
    },
  },
  now: {
    soon: "Em breve.",
    title: "Agora",
    updated: "Atualizado em",
    studying: "Estudando",
    building: "Construindo",
    reading: "Lendo",
  },
  about: {
    title: "Sobre mim",
    // Uma data de término no futuro vira "previsão" (formatura, por exemplo).
    expected: "previsão",
    kinds: {
      work: "Trabalho",
      education: "Formação",
      incubator: "Incubadora",
      venture: "Negócio próprio",
    },
  },
  projects: {
    title: "Projetos",
    intro:
      "Estudos de caso do que construí: contexto, decisões de arquitetura e resultado.",
    all: "Todos",
    filterLabel: "Filtrar projetos",
    kindLabel: "Tipo",
    stackLabel: "Tecnologia",
    kinds: { web: "Web", api: "API", mobile: "Mobile" },
    // {shown} e {total} são trocados no navegador.
    shown: "Mostrando {shown} de {total}",
    meta: {
      kind: "Tipo",
      role: "Papel",
      period: "Período",
      status: "Situação",
    },
    offline: "fora do ar",
    archived: "arquivado",
    links: "Links do projeto",
    diagramScroll: "Diagrama de arquitetura, role para os lados",
    stackList: "Tecnologias usadas",
    viewCaseStudy: "Ver estudo de caso",
    nextProject: "Próximo projeto",
    demo: "Demo",
    app: "Acessar o app",
    code: "Código",
    live: "no ar",
    inTeam: "em equipe",
    solo: "solo",
    empty: "Nenhum projeto com esse filtro.",
  },
  contact: {
    title: "Vamos conversar",
    introNoForm:
      "Tem uma vaga, um projeto ou uma dúvida? Me escreva por e-mail.",
    intro:
      "Tem uma vaga, um projeto ou uma dúvida? Escreva aqui e eu respondo por e-mail.",
    form: {
      label: "Formulário de contato",
      name: "Nome",
      email: "E-mail",
      message: "Mensagem",
      messageHint: "De 10 a 4000 caracteres.",
      // Campo-isca escondido: só robô preenche.
      honeypot: "Deixe este campo vazio",
      send: "Enviar mensagem",
      sending: "Enviando…",
      success: "Mensagem enviada. Respondo em breve.",
      // {email} é trocado pelo e-mail de contato (src/lib/site.ts).
      errors: {
        nameRequired: "Informe seu nome.",
        nameTooLong: "Use no máximo 80 caracteres no nome.",
        nameInvalid: "Tire a quebra de linha ou o caractere especial do nome.",
        emailInvalid: "Informe um e-mail válido, como nome@exemplo.com.",
        messageTooShort: "Escreva pelo menos 10 caracteres.",
        messageTooLong: "Use no máximo 4000 caracteres.",
        invalid:
          "Confira os campos: nome, e-mail válido e mensagem de 10 a 4000 caracteres.",
        captchaPending:
          "Espere a verificação anti-spam terminar e envie de novo.",
        captcha:
          "Não deu para confirmar que você é uma pessoa. A verificação precisa de JavaScript: recarregue a página e tente de novo, ou escreva para {email}.",
        tooManyRequests: "Muitas tentativas. Tente de novo em alguns minutos.",
        generic:
          "Não foi possível enviar agora. Tente de novo ou escreva para {email}.",
      },
    },
    copyEmail: "Copiar e-mail",
    emailCopied: "E-mail copiado",
    copyFailed: "Não consegui copiar. Selecione o e-mail acima.",
    github: "GitHub",
    whatsapp: "Conversar no WhatsApp",
  },
  // Página de privacidade. {email} é trocado pelo e-mail de contato.
  privacy: {
    title: "Privacidade",
    intro:
      "O que acontece com os seus dados neste site. A página é curta porque o site coleta pouco.",
    sections: [
      {
        heading: "Formulário de contato",
        paragraphs: [
          "Quando você envia o formulário, o nome, o e-mail e a mensagem vão por e-mail para {email}. O site não guarda nada em banco de dados: envia e esquece.",
          "No caminho, a mensagem passa por dois serviços: o Brevo, que faz o envio, e o ImprovMX, que a encaminha para a minha caixa de entrada. Cada um segue a própria política de privacidade.",
          "A mensagem fica na minha caixa de entrada, como qualquer e-mail que você me mandasse, e uso o seu endereço só para responder.",
        ],
      },
      {
        heading: "Proteção contra spam",
        paragraphs: [
          "Para barrar robôs, o formulário usa o Cloudflare Turnstile. Para fazer essa verificação, o Cloudflare recebe dados técnicos do seu navegador e o seu endereço IP, conforme a política de privacidade do Turnstile.",
          "O seu IP também fica na memória do servidor durante a janela de uma hora que limita cada endereço a 5 envios; ela é apagada no máximo um minuto depois de vencer. Ele não é gravado em disco.",
        ],
      },
      {
        heading: "Registros",
        paragraphs: [
          "O servidor registra só um identificador aleatório de cada envio e o resultado (enviado ou bloqueado). Nome, e-mail, mensagem e IP não entram nesses registros.",
        ],
      },
      {
        heading: "Cookies",
        paragraphs: [
          "Este site não grava cookies e não guarda nada no seu navegador. O Turnstile, do Cloudflare, é um serviço de terceiro que carrega só na página de contato e segue a política de privacidade dele.",
        ],
      },
      {
        heading: "Seus direitos",
        paragraphs: [
          "Pela LGPD, você pode pedir uma cópia ou a exclusão de uma mensagem que me enviou. Escreva para {email}.",
        ],
      },
    ],
    // Site sem formulário (PUBLIC_CONTACT_FORM=false).
    noFormSections: [
      {
        heading: "Contato por e-mail",
        paragraphs: [
          "Este site não tem formulário. Se você me escrever para {email}, a mensagem fica na minha caixa de entrada, como qualquer e-mail, e uso o seu endereço só para responder.",
        ],
      },
      {
        heading: "Cookies",
        paragraphs: [
          "Este site não grava cookies e não guarda nada no seu navegador.",
        ],
      },
      {
        heading: "Seus direitos",
        paragraphs: [
          "Pela LGPD, você pode pedir uma cópia ou a exclusão de uma mensagem que me enviou. Escreva para {email}.",
        ],
      },
    ],
    turnstilePolicy: "Política de privacidade do Cloudflare Turnstile",
  },
  notFound: {
    title: "Página não encontrada",
    description: "Essa página não existe ou mudou de lugar.",
    backHome: "Voltar ao início",
  },
  palette: {
    open: "Abrir paleta de comandos",
    placeholder: "Digite um comando ou busque…",
    label: "Paleta de comandos",
    loadError: "Não consegui carregar a paleta.",
    retry: "Tentar de novo",
    copied: "E-mail copiado",
    copyFailed: "Não foi possível copiar. O e-mail é",
    empty: "Nada encontrado.",
    groups: {
      navigate: "Navegar",
      projects: "Projetos",
      actions: "Ações",
    },
    actions: {
      switchLanguage: "Mudar para English",
      copyEmail: "Copiar e-mail",
      hireMe: "Contratar o Gustavo",
    },
  },
  footer: {
    now: "Agora",
    place: "Guarapuava, PR.",
    rights: "Todos os direitos reservados.",
    privacy: "Privacidade",
    builtWith: "Feito com Astro e React.",
  },
};

export type Dictionary = typeof pt;

export default pt;
