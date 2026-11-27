import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// Configuração do projeto Firebase (irmaos-dovahkins)
const firebaseConfig = {
  apiKey: "AIzaSyBrjONCcGOeQ28JP5fmLkd4yI7sSWEUAv4",
  authDomain: "irmaos-dovahkins.firebaseapp.com",
  projectId: "irmaos-dovahkins",
  storageBucket: "irmaos-dovahkins.firebasestorage.app",
  messagingSenderId: "634987461665",
  appId: "1:634987461665:web:8df3befc7fa9205aadb760",
  measurementId: "G-2ZRS44E7NL"
};

// Hash SHA-256 da chave de acesso combinada (não armazena a senha em texto puro)
const EXPECTED_PIN_HASH = "a09d1c0617fd0ec735cea350467c3ff28c9a7c7acbd2bda57076cca0d1c96c5e";
const SESSION_KEY = "mesa_criacao_pin_hash_v1";
const CACHE_KEY = "mesa_criacao_cache_v1";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Fallback determinístico SHA-256 para ambientes sem crypto.subtle (ex: file://)
function sha256Fallback(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? 0 : "") + b.toString(16);
    }
  }
  return result;
}

async function hashPin(pin) {
  const normalized = pin.trim().toLowerCase();
  if (window.crypto && window.crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(normalized);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256Fallback(unescape(encodeURIComponent(normalized)));
}

function nowFormatted() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function uid(prefix = "item") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultChecklist() {
  return [
    {
      id: "step-01",
      num: "01",
      shortTitle: "Universo",
      title: "Universo e referências",
      intro: "Antes das regras, imaginem o mundo que vocês querem explorar.",
      tip: "Escolham referências pelo que elas inspiram. Misturar universos é permitido; descrevam o que torna a combinação coerente.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Qual é o universo do nosso jogo?",
          answer: "",
          chips: ["Cyberpunk", "Fantasia medieval", "Apocalipse zumbi", "Contemporâneo", "Ficção científica"],
          hint: "Use as sugestões ou escreva outra ideia. Vocês podem combinar opções."
        },
        {
          id: "q2",
          label: "Qual será o tom da experiência?",
          answer: "",
          chips: ["Sombrio", "Sério", "Divertido", "Acolhedor", "Misterioso"],
          hint: "Use as sugestões ou escreva outra ideia. Vocês podem combinar opções."
        },
        {
          id: "q3",
          label: "Quais duas referências nos inspiram e o que queremos aproveitar de cada uma?",
          answer: "",
          chips: [],
          hint: ""
        }
      ]
    },
    {
      id: "step-02",
      num: "02",
      shortTitle: "Propósito",
      title: "Propósito e dedicação",
      intro: "Definam por que estão criando este projeto e qual compromisso cabe na rotina de vocês.",
      tip: "Propósito e tamanho vêm antes de aprofundar mecânicas para evitar que o escopo cresça sem controle.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Queremos aprender, testar uma mecânica, terminar um pequeno jogo ou criar algo para vender?",
          answer: "",
          chips: ["Aprender C# e Unity", "Testar uma mecânica", "Terminar um pequeno jogo", "Publicar/vender"],
          hint: "Alinhem o objetivo principal desta primeira versão."
        },
        {
          id: "q2",
          label: "Quem deve jogar: apenas nós, amigos convidados ou público em geral?",
          answer: "",
          chips: ["Apenas nós dois", "Amigos convidados", "Público em geral"],
          hint: ""
        },
        {
          id: "q3",
          label: "Quanto tempo por semana podemos dedicar e por quantos meses queremos trabalhar antes de revisar o plano?",
          answer: "",
          chips: ["2 a 4h por semana", "5 a 8h por semana", "Revisão em 1 mês", "Revisão em 3 meses"],
          hint: ""
        }
      ]
    },
    {
      id: "step-03",
      num: "03",
      shortTitle: "Experiência",
      title: "Experiência do jogador",
      intro: "Descrevam o que torna jogar este projeto interessante na prática.",
      tip: "Escolham uma experiência central para orientar as decisões. Outras ações entram como apoio.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "O que o jogador fará na maior parte do tempo?",
          answer: "",
          chips: ["Explorar ambientes", "Agir em furtividade", "Coordenar comandos com o cão", "Gerenciar recursos"],
          hint: ""
        },
        {
          id: "q2",
          label: "Qual será o foco: sobrevivência, combate tático, furtividade, exploração, puzzles ou outro?",
          answer: "",
          chips: ["Sobrevivência", "Combate tático", "Furtividade", "Exploração", "Puzzles"],
          hint: ""
        },
        {
          id: "q3",
          label: "Qual será a atividade principal e quais serão apenas complementares?",
          answer: "",
          chips: ["Furtividade + cão no centro", "Combate como último recurso", "Exploração como base"],
          hint: ""
        }
      ]
    },
    {
      id: "step-04",
      num: "04",
      shortTitle: "Formato",
      title: "Formato e controle",
      intro: "Combinem como o jogo será visto, controlado e executado.",
      tip: "A câmera e a perspectiva devem favorecer aquilo que o jogador precisa enxergar para tomar decisões.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Será 2D, 2.5D ou 3D?",
          answer: "",
          chips: ["2D", "2.5D", "3D"],
          hint: ""
        },
        {
          id: "q2",
          label: "A câmera será lateral, de cima, isométrica, primeira ou terceira pessoa?",
          answer: "",
          chips: ["De cima (top-down)", "Isométrica", "Lateral", "Primeira pessoa", "Terceira pessoa"],
          hint: ""
        },
        {
          id: "q3",
          label: "O jogador controlará o quê? Será uma experiência solo ou multiplayer?",
          answer: "",
          chips: ["Soldado + comandos ao cão", "Solo (1 jogador)", "Cooperativo"],
          hint: ""
        },
        {
          id: "q4",
          label: "Em qual plataforma queremos que funcione primeiro?",
          answer: "",
          chips: ["PC (Windows)", "Navegador (WebGL)", "Celular"],
          hint: ""
        }
      ]
    },
    {
      id: "step-05",
      num: "05",
      shortTitle: "Tamanho",
      title: "Tamanho da primeira experiência",
      intro: "Delimitem o espaço e a duração da primeira entrega jogável.",
      tip: "Uma experiência curta e bem resolvida vale mais do que um mundo grande inacabado.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Teremos uma arena, fases, missões, áreas conectadas ou um mundo aberto?",
          answer: "",
          chips: ["Mapa pequeno de teste", "Missões curtas", "Áreas conectadas", "Mundo aberto"],
          hint: ""
        },
        {
          id: "q2",
          label: "Nossa primeira entrega terá quanto conteúdo e aproximadamente quanto tempo de jogo?",
          answer: "",
          chips: ["5 a 10 minutos", "15 a 30 minutos", "1 área jogável"],
          hint: ""
        },
        {
          id: "q3",
          label: "Ela terá começo e fim ou será uma experiência de partidas repetidas?",
          answer: "",
          chips: ["Começo e fim", "Partidas repetidas", "Sandbox exploratório"],
          hint: ""
        }
      ]
    },
    {
      id: "step-06",
      num: "06",
      shortTitle: "Limites",
      title: "O que realmente precisa existir",
      intro: "Separem o essencial da primeira versão daquilo que ficará para depois.",
      tip: "Novas ideias vão para 'Ideias para depois'. Para entrar agora, avaliem o impacto no prazo.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Quais são as três mecânicas mais importantes?",
          answer: "",
          chips: ["Movimento e mira", "Seguir e comandar cão", "Detecção de perigos/inimigos", "Furtividade"],
          hint: ""
        },
        {
          id: "q2",
          label: "Qual delas faz essa ideia valer a pena?",
          answer: "",
          chips: ["Sincronia soldado-cão", "Atmosfera e exploração"],
          hint: ""
        },
        {
          id: "q3",
          label: "Quais ideias legais deixaremos explicitamente para depois?",
          answer: "",
          chips: ["Sistema de lealdade/skills", "Múltiplas armas", "Campanha longa", "Rotinas complexas de NPCs"],
          hint: ""
        }
      ]
    },
    {
      id: "step-07",
      num: "07",
      shortTitle: "Primeiro teste",
      title: "Primeiro teste jogável",
      intro: "Definam o menor experimento prático para validar a ideia no Unity.",
      tip: "Usem formas provisórias no início. O objetivo é testar se a interação central funciona e diverte.",
      agreed: false,
      opinionGabriel: "",
      opinionJeferson: "",
      questions: [
        {
          id: "q1",
          label: "Qual é a menor situação jogável capaz de mostrar a experiência principal?",
          answer: "",
          chips: ["1 mapa pequeno + soldado + cão + 1 perigo + objetivo"],
          hint: ""
        },
        {
          id: "q2",
          label: "O que queremos descobrir com esse teste?",
          answer: "",
          chips: ["Se comandar o cão é intuitivo", "Se a furtividade é clara"],
          hint: ""
        },
        {
          id: "q3",
          label: "O que precisa acontecer para decidirmos continuar, ajustar ou simplificar?",
          answer: "",
          chips: ["Alguém jogar sem precisar de explicação", "Comandos responderem sem travar"],
          hint: ""
        }
      ]
    }
  ];
}

// Dados completos migrados fielmente da Mesa de Criação original
function createInitialData() {
  const dovakinsChecklist = createDefaultChecklist();
  dovakinsChecklist[0].questions[0].answer = "Favela / Pós – apocalíptico";
  dovakinsChecklist[0].questions[1].answer = "Tática, companion cachorro, construindo sua história, mundo aberto, eventos aleatórios, apocalíptico. Misterioso, suspense.";
  dovakinsChecklist[0].questions[2].answer = "Project Zomboid";

  return {
    version: "2.0",
    updatedAt: "17/11/2026, 21:45:00",
    projects: [
      {
        id: "dovakins-brasileiros",
        name: "Dovakins Brasileiros",
        description: "Uma ideia em construção. Abram o projeto para começar a definir a direção.",
        stage: "Em exploração",
        archived: false,
        tone: 0,
        duplaNotes: "Dupla: Gabriel e Jeferson.\nFerramentas: Unity, C#, VS Code e GitHub (repositório DovakinsBrasileiros).\nRegra de organização: exercícios de estudo ficam na pasta Laboratorio, fora de Assets, até serem validados para entrar no jogo.",
        checklist: dovakinsChecklist,
        references: [
          {
            id: "ref-pz",
            title: "Project Zomboid",
            type: "Jogo",
            tags: ["visual", "atmosfera", "exploração"],
            link: "",
            attention: "Referência citada para a aparência do jogo e para os estudos de uma favela pós-apocalíptica, com perspectiva isométrica e atmosfera sombria.",
            contribution: "Orientar a exploração visual da favela, a sensação de abandono e a leitura do ambiente. A inspiração não define automaticamente câmera final ou todas as mecânicas de sobrevivência.",
            excerpt: "",
            connections: ["idea-favela"],
            blocks: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:31:57"
          },
          {
            id: "ref-skyrim",
            title: "Skyrim",
            type: "Jogo",
            tags: ["NPCs", "mundo vivo"],
            link: "",
            attention: "Nas conversas, foi citado como inspiração para NPCs com casas, ocupações, relações e rotinas, tornando o mundo mais vivo.",
            contribution: "Explorar como habitantes e suas reações podem dar continuidade e personalidade ao mundo. A escala e os sistemas concretos permanecem em discussão.",
            excerpt: "",
            connections: ["idea-mundo-vivo"],
            blocks: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:32:24"
          },
          {
            id: "ref-mgsv",
            title: "Metal Gear Solid V — D-Dog",
            type: "Jogo",
            tags: ["cão", "tática", "furtividade"],
            link: "",
            attention: "Na proposta inicial, o cão foi lembrado por atacar e identificar inimigos no ambiente, apoiando a abordagem tática.",
            contribution: "Investigar uma parceria soldado–cão mais sincronizada, com comandos acessíveis e identificação de itens e armadilhas. A lealdade foi levantada como possibilidade própria do projeto.",
            excerpt: "",
            connections: ["idea-soldado-cao"],
            blocks: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:32:35"
          },
          {
            id: "ref-hotline",
            title: "Hotline Miami",
            type: "Jogo",
            tags: ["concepção inicial", "câmera", "visual"],
            link: "",
            attention: "Citado na ideia inicial como referência de jogo de tiro com câmera de cima e visual simples, com possibilidade de pixel art.",
            contribution: "Servir como ponto de partida visual para imaginar o jogo. A proposta própria enfatiza planejamento, furtividade e coordenação com o cão; não houve decisão de reproduzir o ritmo ou todos os sistemas dessa referência.",
            excerpt: "",
            connections: ["idea-soldado-cao"],
            blocks: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:32:44"
          }
        ],
        ideas: [
          {
            id: "idea-favela",
            title: "Favela pós-apocalíptica: identidade e atmosfera",
            tags: ["em exploração", "universo", "direção visual"],
            blocks: [
              {
                id: "b-fav-1",
                type: "text",
                content: "Síntese das conversas do projeto.\n\nA ambientação explorada é uma favela brasileira em um cenário pós-apocalíptico, com mistério e suspense. Nos estudos visuais, foram usadas vielas e estruturas de uma favela do Rio, preservando sua identidade e transformando a atmosfera.",
                url: "",
                checked: false
              }
            ],
            questions: "Qual aspecto da favela deve tornar o mundo reconhecível? Qual será a causa do colapso? Haverá zumbis ou outros perigos? Qual câmera favorece exploração e comando do cão?",
            connections: ["ref-pz"],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 19:23:13"
          },
          {
            id: "idea-soldado-cao",
            title: "Soldado e cão: parceria tática",
            tags: ["em exploração", "cão", "combate", "furtividade"],
            blocks: [
              {
                id: "b-cao-1",
                type: "text",
                content: "Síntese da proposta inicial discutida na pasta Programar um Jogo; ainda em exploração.\n\nO jogador controla um soldado acompanhado por um cão de combate. O diferencial imaginado é a sincronia entre os dois, com comandos fáceis de aprender e ações coordenadas.",
                url: "",
                checked: false
              }
            ],
            questions: "Quais comandos realmente tornam a dupla interessante? O que o cão percebe sozinho e o que depende de uma ordem? Como comunicar perigos de forma clara? A lealdade acrescenta escolhas ou apenas progressão?",
            connections: ["ref-mgsv", "ref-hotline"],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:31:10"
          },
          {
            id: "idea-mundo-vivo",
            title: "Mundo vivo, NPCs e histórias do jogador",
            tags: ["em exploração", "NPCs", "exploração"],
            blocks: [
              {
                id: "b-npc-1",
                type: "text",
                content: "Propostas recuperadas das conversas, sem compromisso de escopo.\n\nExplorar um mundo aberto em que o jogador constrói sua história, com eventos variados e aleatórios. Skyrim apareceu como referência para dar vida aos NPCs: casas, ocupações, relações e rotinas, com reações persistentes ao que acontece.",
                url: "",
                checked: false
              }
            ],
            questions: "Que acontecimentos podem dar vida ao mundo? Quais relações e rotinas têm impacto na experiência? Quanto de mundo aberto cabe no projeto? Que modificações geram escolhas interessantes?",
            connections: ["ref-skyrim"],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:31:37"
          },
          {
            id: "idea-lancamento",
            title: "Intenção de lançamento e alcance do projeto",
            tags: ["em exploração", "propósito", "publicação"],
            blocks: [
              {
                id: "b-lan-1",
                type: "text",
                content: "Registro da intenção inicial: desenvolver um jogo em dupla com auxílio de IA, com vontade de um dia publicá-lo na Steam. Foi citado informalmente um preço na faixa de R$ 20 e divulgação em grupos, WhatsApp, cartazes e adesivos.\n\nSão aspirações da conversa inicial, não preço, orçamento, prazo ou estratégia comercial aprovados. O propósito e o tamanho do projeto devem ser combinados antes de aprofundar todas as mecânicas.",
                url: "",
                checked: false
              }
            ],
            questions: "O primeiro resultado será uma demonstração de mecânicas ou um jogo para outras pessoas jogarem? Qual tempo a dupla pode dedicar? O que precisa existir para considerar a primeira versão concluída?",
            connections: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 19:23:13"
          }
        ]
      },
      {
        id: "apocalipse-z",
        name: "Apocalipse Z",
        description: "# Ideia de jogo — Apocalipse desde o início\n\nPodemos criar uma experiência de apocalipse desde o início.\n\nPor exemplo, na maior parte dos jogos, quando você começa a história, tudo já aconteceu, os zumbis já existem.\n\nA ideia seria criar uma experiência desde o momento em que anunciam um surto na televisão.\n\nA partir daí, começa uma contagem de dias. Durante esse período, o jogador precisa escolher o que vai fazer no mapa, quais lugares vai visitar e como vai se preparar.\n\nPor exemplo, o governo começa a dar orientações para a população: estocar comida, água e outros suprimentos. O jogador terá esse tempo de preparação.\n\nDepois de alguns dias, começa um toque de recolher. O exército sai às ruas e ordena que todos permaneçam dentro de suas casas.\n\nEnquanto isso, o jogador acompanha os ataques que estão acontecendo e recebe informações pela televisão.\n\nAté que, em determinado momento, a televisão para de funcionar. Todas as comunicações são interrompidas: internet, televisão e outros meios de comunicação.\n\nOs suprimentos começam a acabar, mas os toques de recolher não terminam.\n\nA atmosfera mudou completamente.\n\nAntes havia movimento nas ruas, carros circulando e pessoas caminhando. Agora está tudo parado, silencioso e fechado.\n\nVocê não sabe se seus vizinhos ainda estão dentro de casa, se fugiram ou se aconteceu alguma coisa com eles.\n\nSeus suprimentos continuam acabando.\n\nÉ nesse momento que começa uma nova experiência de sobrevivência: **o jogador precisa sair de casa pela primeira vez.**\n\nO que vai utilizar como ferramenta? O que vai utilizar como armadura? O que vai procurar suprimentos? Vai começar invadindo a casa dos vizinhos? Para onde vai?\n\nComo será a interação com aquilo que o governo, o exército e as autoridades determinaram? Quais serão os impactos das decisões e ações do jogador?\n\nE, a partir desse ponto zero, como a experiência de sobrevivência vai se desenvolver?\n\n**Conceito central:** viver a transformação gradual de uma sociedade funcional em um cenário de sobrevivência.",
        stage: "Ideia",
        archived: false,
        tone: 1,
        duplaNotes: "Conceito exploratório separado para avaliação da dupla.",
        checklist: createDefaultChecklist(),
        references: [],
        ideas: [
          {
            id: "apoc-01",
            title: "01 — O surto e os dias de preparação",
            tags: ["em exploração", "início do surto", "preparação"],
            blocks: [
              {
                id: "b-apoc-1",
                type: "text",
                content: "Síntese da proposta de Apocalipse Z, já descrita na apresentação deste projeto.\n\nConceito central: viver a transformação gradual de uma sociedade funcional em um cenário de sobrevivência a partir do anúncio inicial do surto na televisão e da contagem de dias para estocar comida, água e suprimentos.",
                url: "",
                checked: false
              }
            ],
            questions: "Como o jogador escolhe quais lugares visitar no mapa durante os dias de preparação? Como as orientações do governo influenciam as escolhas iniciais?",
            connections: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:33:11"
          },
          {
            id: "apoc-02",
            title: "02 — Toque de recolher e silêncio das comunicações",
            tags: ["em exploração", "atmosfera", "colapso"],
            blocks: [
              {
                id: "b-apoc-2",
                type: "text",
                content: "Síntese da proposta de Apocalipse Z.\n\nDepois de alguns dias, começa um toque de recolher. O exército ocupa as ruas e orienta as pessoas a permanecer em casa. A televisão continua transmitindo informações até o momento em que todas as comunicações são interrompidas e o silêncio toma conta da vizinhança.",
                url: "",
                checked: false
              }
            ],
            questions: "Como transmitir a passagem do tempo e a mudança de atmosfera dentro de casa? O que o jogador pode observar pelas janelas e pela TV antes do corte total?",
            connections: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:33:12"
          },
          {
            id: "apoc-03",
            title: "03 — A primeira saída de casa",
            tags: ["em exploração", "sobrevivência", "escolhas"],
            blocks: [
              {
                id: "b-apoc-3",
                type: "text",
                content: "Síntese da proposta de Apocalipse Z.\n\nQuando os suprimentos ficam escassos e a comunicação desaparece, o jogador precisa sair de casa pela primeira vez. A vizinhança conhecida agora é incerta, exigindo improvisar ferramentas, decidir se entra na casa dos vizinhos e lidar com as determinações das autoridades.",
                url: "",
                checked: false
              }
            ],
            questions: "O que o jogador pode improvisar dentro de casa antes de sair? Quais consequências surgem ao invadir casas vizinhas ou desobedecer ordens do exército?",
            connections: [],
            comments: [],
            favorite: false,
            status: "active",
            updatedAt: "13/11/2026, 02:33:30"
          }
        ]
      }
    ]
  };
}

// ==================== WORLDBUILDING (8 PILARES), MECÂNICAS E GALERIA ====================
const PILLAR_STATUSES = ["Em aberto", "Em exploração", "Consolidado", "Não se aplica"];
const MECHANIC_SCOPES = ["Em estudo", "Protótipo funcional", "Para depois"];
const GALLERY_CATEGORIES = ["Cenários", "Personagens", "Atmosfera", "Interface"];

const WORLDBUILDING_PILLARS = [
  {
    id: "p1",
    num: "01",
    layer: "Clássica",
    shortTitle: "Geografia e Clima",
    title: "Geografia, Clima e Biomas",
    summary: "Relevo, circulação, condições climáticas, recursos naturais e escassez.",
    defaultNeighbors: ["p2", "p5", "p7"],
    questions: [
      { id: "wq1", label: "Qual é o relevo, terreno e fluxo de circulação principal deste lugar?", placeholder: "Vielas estreitas, morros, áreas alagadas, passagens elevadas..." },
      { id: "wq2", label: "Como o clima, a luz e a visibilidade afetam quem explora este ambiente?", placeholder: "Chuva forte que abafa passos, neblina noturna, calor intenso..." },
      { id: "wq3", label: "Quais recursos naturais existem aqui e o que é escasso ou disputado?", placeholder: "Água limpa, pontos altos de observação, abrigo seco, sucata..." }
    ]
  },
  {
    id: "p2",
    num: "02",
    layer: "Clássica",
    shortTitle: "Arquitetura e Transporte",
    title: "Arquitetura e Transporte",
    summary: "Construções, adaptações urbanas, barricadas, rede elétrica e meios de locomoção.",
    defaultNeighbors: ["p1", "p3", "p8"],
    questions: [
      { id: "wq1", label: "Como são as construções originais e quais adaptações/barricadas surgiram?", placeholder: "Lajes conectadas por tábuas, portões reforçados, pontos de vigia..." },
      { id: "wq2", label: "Como funciona (ou falhou) a infraestrutura de energia, água e abrigo?", placeholder: "Geradores improvisados, gatos de energia intermitentes, cisternas..." },
      { id: "wq3", label: "Quais rotas, atalhos e meios de locomoção conectam ou bloqueiam o mapa?", placeholder: "Passagens internas, carros abandonados, escadarias bloqueadas..." }
    ]
  },
  {
    id: "p3",
    num: "03",
    layer: "Clássica",
    shortTitle: "Política e Economia",
    title: "Política e Economia",
    summary: "Quem detém o poder, controle de suprimentos, moeda de troca e leis não escritas.",
    defaultNeighbors: ["p4", "p6", "p2"],
    questions: [
      { id: "wq1", label: "Quem detém o poder ou controla o acesso a suprimentos nesta região?", placeholder: "Lideranças locais, milícias, grupos de moradores, restos do exército..." },
      { id: "wq2", label: "O que funciona como moeda de troca e como acontecem as negociações?", placeholder: "Remédios, pilhas, munição, água potável, favores ou informação..." },
      { id: "wq3", label: "Quais leis não escritas, pedágios ou proibições regem a convivência?", placeholder: "Toque de silêncio, zonas neutras de troca, punições por saque..." }
    ]
  },
  {
    id: "p4",
    num: "04",
    layer: "Clássica",
    shortTitle: "Cultura, História e Fé",
    title: "Cultura, História e Fé",
    summary: "Eventos passados, boatos, símbolos nos muros, espiritualidade cotidiana e tabus.",
    defaultNeighbors: ["p3", "p6", "p8"],
    questions: [
      { id: "wq1", label: "Quais acontecimentos passados marcaram a memória coletiva deste lugar?", placeholder: "O dia do apagão, uma evacuação fracassada, um cerco antigo..." },
      { id: "wq2", label: "Que boatos, símbolos nos muros, rituais ou crenças circulam no cotidiano?", placeholder: "Sinais de proteção, lendas sobre zonas proibidas, orações de rádio..." },
      { id: "wq3", label: "Quais tabus, valores ou códigos culturais aproximam ou dividem as pessoas?", placeholder: "Não entrar em certas casas, respeito a memoriais, desconfiança de forasteiros..." }
    ]
  },
  {
    id: "p5",
    num: "05",
    layer: "Jogo",
    shortTitle: "Estados do Mundo",
    title: "Estados do Mundo",
    summary: "Linha do tempo mostrando como o mesmo local muda (normalidade, crise, colapso).",
    defaultNeighbors: ["p1", "p2", "p8"],
    questions: [
      { id: "wq1", label: "Como este local funcionava na normalidade antes da ruptura?", placeholder: "Comércio ativo, fluxo de moradores, iluminação e rotina diária..." },
      { id: "wq2", label: "O que muda durante a crise (alertas, racionamento, toque de recolher)?", placeholder: "Filas, presença militar, janelas fechadas, comunicação instável..." },
      { id: "wq3", label: "Como o mesmo espaço aparece no colapso e quais marcas físicas restam?", placeholder: "Silêncio, vegetação avançando, barricadas abandonadas, perigos ativos..." }
    ]
  },
  {
    id: "p6",
    num: "06",
    layer: "Jogo",
    shortTitle: "Facções e NPCs",
    title: "Facções e Rede de NPCs",
    summary: "Grupos, líderes, moradores com rotinas próprias, interesses e conflitos entre si.",
    defaultNeighbors: ["p3", "p4", "p7"],
    questions: [
      { id: "wq1", label: "Quem são os grupos, líderes ou moradores-chave e o que desejam?", placeholder: "Sobreviventes isolados, patrulhas, coletivo médico, saqueadores..." },
      { id: "wq2", label: "Que rotinas, territórios e conflitos internos tornam essa rede viva?", placeholder: "Turnos de vigia, rotas de coleta, rivalidades por blocos ou suprimentos..." },
      { id: "wq3", label: "Como esses NPCs reagem às escolhas, presença ou fama do jogador?", placeholder: "Abertura de atalhos, alerta a aliados, desconfiança ou ajuda..." }
    ]
  },
  {
    id: "p7",
    num: "07",
    layer: "Jogo",
    shortTitle: "Perigos e Fauna",
    title: "Ecologia de Perigos e Fauna",
    summary: "Como ameaças e animais reagem a barulho, cheiro, luz, clima e presença do jogador.",
    defaultNeighbors: ["p1", "p6", "p8"],
    questions: [
      { id: "wq1", label: "Quais ameaças, criaturas ou animais habitam ou circulam por esta área?", placeholder: "Infectados, patrulhas hostis, cães selvagens, armadilhas improvisadas..." },
      { id: "wq2", label: "Como reagem a barulho, cheiro, luz, clima e à presença do jogador/cão?", placeholder: "Atraídos por som metálico, dispersos por chuva, farejados pelo cão..." },
      { id: "wq3", label: "Que padrões observáveis permitem ao jogador prever ou contornar o perigo?", placeholder: "Rotas previsíveis, sinais sonoros antes do ataque, vulnerabilidade à distração..." }
    ]
  },
  {
    id: "p8",
    num: "08",
    layer: "Jogo",
    shortTitle: "Narrativa Ambiental",
    title: "Sinais e Narrativa Ambiental",
    summary: "Elementos que contam a história sem diálogo: rádios, marcas de giz, cartazes e objetos.",
    defaultNeighbors: ["p2", "p4", "p5", "p7"],
    questions: [
      { id: "wq1", label: "Quais vestígios visuais ou sonoros (rádios, giz, cartazes, objetos) existem aqui?", placeholder: "Marcas de evacuação nas portas, transmissões em loop, bilhetes rasgados..." },
      { id: "wq2", label: "O que o jogador entende apenas observando o cenário, sem diálogo?", placeholder: "Quem fugiu às pressas, onde houve confronto, qual rota é segura..." },
      { id: "wq3", label: "Como esses sinais orientam exploração, alertas de perigo ou curiosidade?", placeholder: "Setas de giz indicando abrigo, latas penduradas avisando armadilha..." }
    ]
  }
];

const ENTITY_META = {
  wb: { label: "Worldbuilding", short: "Mundo", icon: "🌍", color: "#4f6bd4", bg: "#edf1fd", tab: "worldbuilding" },
  mech: { label: "Mecânica", short: "Mecânica", icon: "⚙", color: "#c97a16", bg: "#fef5e6", tab: "mechanics" },
  gallery: { label: "Galeria Visual", short: "Galeria", icon: "🖼", color: "#0e869c", bg: "#e8f7fa", tab: "gallery" },
  ref: { label: "Referência", short: "Referência", icon: "📄", color: "#3d8578", bg: "#ebf5f3", tab: "references" },
  idea: { label: "Ideia", short: "Ideia", icon: "💡", color: "#7c5cbf", bg: "#f3eefb", tab: "ideas" }
};

function getPillarDef(pillarId) {
  return WORLDBUILDING_PILLARS.find((p) => p.id === pillarId) || WORLDBUILDING_PILLARS[0];
}

function pillarStatusSlug(status) {
  if (status === "Consolidado") return "done";
  if (status === "Em exploração") return "exploring";
  if (status === "Não se aplica") return "na";
  return "open";
}

function mechScopeSlug(scope) {
  if (scope === "Protótipo funcional") return "proto";
  if (scope === "Para depois") return "later";
  return "study";
}

function createDefaultWorldbuilding() {
  const pillars = {};
  WORLDBUILDING_PILLARS.forEach((p) => {
    pillars[p.id] = { status: "Em aberto" };
  });
  return { pillars, entries: [] };
}

function createGuidedAnswersForPillar(pillarId) {
  const def = getPillarDef(pillarId);
  return def.questions.map((q) => ({
    id: q.id,
    label: q.label,
    placeholder: q.placeholder || "",
    answer: ""
  }));
}

function ensureProjectSchema(proj) {
  if (!proj) return proj;
  if (!Array.isArray(proj.checklist)) proj.checklist = createDefaultChecklist();
  if (!Array.isArray(proj.references)) proj.references = [];
  if (!Array.isArray(proj.ideas)) proj.ideas = [];
  if (!proj.worldbuilding || typeof proj.worldbuilding !== "object") {
    proj.worldbuilding = createDefaultWorldbuilding();
  }
  if (!proj.worldbuilding.pillars || typeof proj.worldbuilding.pillars !== "object") {
    proj.worldbuilding.pillars = createDefaultWorldbuilding().pillars;
  }
  WORLDBUILDING_PILLARS.forEach((p) => {
    if (!proj.worldbuilding.pillars[p.id]) {
      proj.worldbuilding.pillars[p.id] = { status: "Em aberto" };
    }
  });
  if (!Array.isArray(proj.worldbuilding.entries)) proj.worldbuilding.entries = [];
  if (!Array.isArray(proj.mechanics)) proj.mechanics = [];
  if (!Array.isArray(proj.gallery)) proj.gallery = [];
  return proj;
}

function ensureDataSchema(data) {
  if (!data || !Array.isArray(data.projects)) return data;
  data.projects.forEach((p) => ensureProjectSchema(p));
  return data;
}

// Estado da interface
const state = {
  unlocked: false,
  syncStatus: "connecting", // connecting | synced | saving | offline
  data: null,
  // Hub state
  hubTab: "active", // active | archived
  hubSearch: "",
  // Project state
  projectId: null,
  projectTab: "checklist", // checklist | worldbuilding | mechanics | gallery | references | ideas | graph | archived | trash | search
  checklistView: "step", // step | later | summary | dupla
  stepIndex: 0,
  // Filters
  refSearch: "",
  refType: "all",
  refTag: "all",
  refFavOnly: false,
  ideaSearch: "",
  ideaTag: "all",
  ideaFavOnly: false,
  wbPillarFilter: "all",
  wbSearch: "",
  wbFavOnly: false,
  mechScopeFilter: "all",
  mechSearch: "",
  mechFavOnly: false,
  galleryCategoryFilter: "all",
  gallerySearch: "",
  galleryFavOnly: false,
  projectSearch: "",
  // Visual graph
  graphFilter: "all",
  graphIsolatedOnly: false,
  graphSelectedId: null,
  graphSearch: "",
  // Active editor
  editingRefId: null,
  editingIdeaId: null,
  editingWbId: null,
  editingMechId: null,
  editingGalleryId: null
};

function clearActiveEditors() {
  state.editingRefId = null;
  state.editingIdeaId = null;
  state.editingWbId = null;
  state.editingMechId = null;
  state.editingGalleryId = null;
  hideMentionPopover();
}

let saveTimer = null;
let isSaving = false;
let unsubscribeSnapshot = null;

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 200);
  }, 2600);
}

function saveLocalCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(state.data));
  } catch (e) {
    console.warn("Cache local indisponível:", e);
  }
}

function loadLocalCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function scheduleSave(immediate = false) {
  if (!state.data) return;
  state.data.updatedAt = nowFormatted();
  saveLocalCache();
  state.syncStatus = "saving";
  updateSyncIndicator();

  clearTimeout(saveTimer);
  const runSave = async () => {
    isSaving = true;
    try {
      const mesaRef = doc(db, "mesas", EXPECTED_PIN_HASH);
      await setDoc(mesaRef, state.data);
      state.syncStatus = "synced";
    } catch (err) {
      console.error("Erro ao sincronizar com Firebase:", err);
      state.syncStatus = "offline";
    } finally {
      isSaving = false;
      updateSyncIndicator();
    }
  };

  if (immediate) {
    runSave();
  } else {
    saveTimer = setTimeout(runSave, 550);
  }
}

function updateSyncIndicator() {
  document.querySelectorAll("[data-sync-pill]").forEach((pill) => {
    pill.className = "sync-pill";
    let label = "Sincronizado na nuvem";
    if (state.syncStatus === "saving") {
      pill.classList.add("saving");
      label = "Salvando...";
    } else if (state.syncStatus === "connecting") {
      pill.classList.add("saving");
      label = "Conectando...";
    } else if (state.syncStatus === "offline") {
      pill.classList.add("offline");
      label = "Salvo localmente";
    }
    pill.innerHTML = `<span class="sync-dot"></span><span>${label}</span>`;
  });
}

async function initFirestoreSync() {
  const cached = loadLocalCache();
  if (cached && cached.projects) {
    state.data = ensureDataSchema(cached);
  } else {
    state.data = ensureDataSchema(createInitialData());
  }
  render();

  const mesaRef = doc(db, "mesas", EXPECTED_PIN_HASH);
  try {
    const snap = await getDoc(mesaRef);
    if (!snap.exists()) {
      await setDoc(mesaRef, state.data);
      state.syncStatus = "synced";
    } else {
      const remoteData = snap.data();
      if (remoteData && Array.isArray(remoteData.projects)) {
        state.data = ensureDataSchema(remoteData);
        saveLocalCache();
      }
      state.syncStatus = "synced";
    }
    render();

    if (unsubscribeSnapshot) unsubscribeSnapshot();
    unsubscribeSnapshot = onSnapshot(
      mesaRef,
      (docSnap) => {
        if (isSaving || saveTimer !== null && state.syncStatus === "saving") return;
        if (docSnap.exists()) {
          const incoming = docSnap.data();
          if (incoming && Array.isArray(incoming.projects)) {
            const activeTag = document.activeElement?.tagName;
            const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
            state.data = ensureDataSchema(incoming);
            saveLocalCache();
            state.syncStatus = "synced";
            if (!isTyping) {
              render();
            } else {
              updateSyncIndicator();
            }
          }
        }
      },
      (err) => {
        console.warn("Listener em tempo real pausado:", err);
        state.syncStatus = "offline";
        updateSyncIndicator();
      }
    );
  } catch (err) {
    console.error("Falha na conexão inicial com Firestore:", err);
    state.syncStatus = "offline";
    render();
  }
}

function lockMesa() {
  localStorage.removeItem(SESSION_KEY);
  if (unsubscribeSnapshot) {
    unsubscribeSnapshot();
    unsubscribeSnapshot = null;
  }
  state.unlocked = false;
  document.getElementById("app").hidden = true;
  document.getElementById("pin-gate").hidden = false;
  const input = document.getElementById("pin-input");
  if (input) {
    input.value = "";
    input.focus();
  }
}

function unlockMesa() {
  state.unlocked = true;
  document.getElementById("pin-gate").hidden = true;
  document.getElementById("app").hidden = false;
  initFirestoreSync();
}

function setupPinGate() {
  const savedHash = localStorage.getItem(SESSION_KEY);
  if (savedHash === EXPECTED_PIN_HASH) {
    unlockMesa();
  }

  const form = document.getElementById("pin-form");
  const input = document.getElementById("pin-input");
  const toggle = document.getElementById("pin-toggle");
  const errorEl = document.getElementById("pin-error");

  toggle.addEventListener("click", () => {
    input.type = input.type === "password" ? "text" : "password";
    input.focus();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const entered = input.value || "";
    const digest = await hashPin(entered);
    if (digest === EXPECTED_PIN_HASH) {
      errorEl.hidden = true;
      localStorage.setItem(SESSION_KEY, digest);
      unlockMesa();
    } else {
      errorEl.hidden = false;
      input.select();
    }
  });
}

// Helpers de dados
function getActiveProject() {
  return state.data?.projects.find((p) => p.id === state.projectId) || null;
}

function stageClass(stage) {
  if (stage === "Em exploração") return "stage-exploring";
  if (stage === "Protótipo") return "stage-prototype";
  if (stage === "Em desenvolvimento") return "stage-development";
  return "";
}

function renderBrandLogo() {
  return `
    <span class="logo" aria-hidden="true">
      <img src="./icon 1.png" alt="" />
    </span>
  `;
}

function renderSyncPill() {
  let cls = "sync-pill";
  let label = "Sincronizado na nuvem";
  if (state.syncStatus === "saving") {
    cls += " saving";
    label = "Salvando...";
  } else if (state.syncStatus === "connecting") {
    cls += " saving";
    label = "Conectando...";
  } else if (state.syncStatus === "offline") {
    cls += " offline";
    label = "Salvo localmente";
  }
  return `<span class="${cls}" data-sync-pill><span class="sync-dot"></span><span>${label}</span></span>`;
}

// ==================== RENDERIZAÇÃO DO HUB ====================
function renderHub() {
  const projects = state.data.projects || [];
  const activeProjects = projects.filter((p) => !p.archived);
  const archivedProjects = projects.filter((p) => p.archived);
  const totalAgreed = activeProjects.reduce(
    (acc, p) => acc + (p.checklist || []).filter((s) => s.agreed).length,
    0
  );

  const list = (state.hubTab === "active" ? activeProjects : archivedProjects).filter((p) => {
    if (!state.hubSearch.trim()) return true;
    const q = state.hubSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.description || "").toLowerCase().includes(q) ||
      (p.stage || "").toLowerCase().includes(q)
    );
  });

  return `
    <header class="hub-header">
      <a href="#projetos" class="brand" data-action="go-hub">
        ${renderBrandLogo()}
        <div>
          Mesa de criação
          <small>IDEIAS QUE GANHAM FORMA</small>
        </div>
      </a>
      <div class="hub-right">
        <span class="hub-shared">Um espaço compartilhado para criar juntos</span>
        ${renderSyncPill()}
        <button type="button" class="btn-lock" data-action="lock-mesa" title="Bloquear acesso com senha">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          Bloquear
        </button>
      </div>
    </header>

    <main class="hub-main">
      <div class="hub-hero">
        <div>
          <div class="eyebrow">NOSSA MESA, MUITAS POSSIBILIDADES</div>
          <h1>Nossos projetos<span class="title-dot">.</span></h1>
          <p class="intro">Cada ideia tem seu espaço. Escolham uma para explorar e construam a próxima etapa juntos.</p>
        </div>
        <button type="button" class="primary new-project" data-action="open-new-project">+ Novo projeto</button>
      </div>

      <div class="hub-stats">
        <div>
          <span class="stat-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
              <polyline points="2 17 12 22 22 17"></polyline>
              <polyline points="2 12 12 17 22 12"></polyline>
            </svg>
          </span>
          <strong>${activeProjects.length}</strong> ${activeProjects.length === 1 ? "projeto ativo" : "projetos ativos"}
        </div>
        <div>
          <span class="stat-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </span>
          <strong>${totalAgreed}</strong> ${totalAgreed === 1 ? "etapa combinada" : "etapas combinadas"}
        </div>
        <div>
          <span class="stat-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="21 8 21 21 3 21 3 8"></polyline>
              <rect x="1" y="3" width="22" height="5"></rect>
              <line x1="10" y1="12" x2="14" y2="12"></line>
            </svg>
          </span>
          <strong>${archivedProjects.length}</strong> ${archivedProjects.length === 1 ? "arquivado" : "arquivados"}
        </div>
      </div>

      <div class="hub-controls">
        <div class="filter-tabs">
          <button type="button" class="${state.hubTab === "active" ? "selected" : ""}" data-action="hub-tab" data-tab="active">
            Ativos <span>${activeProjects.length}</span>
          </button>
          <button type="button" class="${state.hubTab === "archived" ? "selected" : ""}" data-action="hub-tab" data-tab="archived">
            Arquivados <span>${archivedProjects.length}</span>
          </button>
        </div>

        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="hub-search-input" placeholder="Buscar um projeto..." value="${esc(state.hubSearch)}" />
        </label>
      </div>

      ${
        list.length === 0
          ? `<div class="hub-empty">
              <p>Nenhum projeto encontrado nesta visualização.</p>
              <button type="button" class="outline" data-action="open-new-project">+ Criar novo projeto</button>
            </div>`
          : `<div class="project-grid">
              ${list.map((proj, idx) => renderProjectCard(proj, idx)).join("")}
            </div>`
      }

      <div class="hub-footer-bar">
        <div>
          <p class="hub-footnote">As respostas de cada projeto são independentes. Arquivar guarda a ideia para outro momento.</p>
          <p class="public-note">Mesa protegida por chave de acesso · Sincronizada em tempo real para Gabriel e Jeferson.</p>
        </div>
        <div class="backup-tools">
          <button type="button" class="outline" data-action="export-backup">Exportar backup (.json)</button>
          <button type="button" class="outline" data-action="trigger-import">Importar backup</button>
          <input type="file" id="import-file-input" accept=".json" hidden />
        </div>
      </div>
    </main>
  `;
}

function renderProjectCard(proj, idx) {
  ensureProjectSchema(proj);
  const agreedCount = (proj.checklist || []).filter((s) => s.agreed).length;
  const totalSteps = (proj.checklist || []).length || 7;
  const pct = Math.round((agreedCount / totalSteps) * 100);
  const wbCount = (proj.worldbuilding?.entries || []).filter((e) => e.status === "active").length;
  const mechCount = (proj.mechanics || []).filter((m) => m.status === "active").length;
  const galleryCount = (proj.gallery || []).filter((g) => g.status === "active").length;
  const consolidatedPillars = WORLDBUILDING_PILLARS.filter(
    (p) => proj.worldbuilding?.pillars?.[p.id]?.status === "Consolidado"
  ).length;
  const tone = proj.tone ?? idx % 4;
  const projectIcon = tone % 2 === 1 ? "./icon 3.png" : "./icon 2.png";
  const desc = proj.description || "Sem descrição curta ainda.";

  return `
    <article class="project-card tone-${tone}">
      <div class="card-top">
        <div class="project-symbol">
          <img src="${projectIcon}" alt="" />
        </div>
        <span class="project-stage ${stageClass(proj.stage)}">${esc(proj.stage || "Ideia")}</span>
      </div>

      <button type="button" class="project-title" data-action="open-project" data-id="${esc(proj.id)}">
        <h2>${esc(proj.name)}</h2>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="7" y1="17" x2="17" y2="7"></line>
          <polyline points="7 7 17 7 17 17"></polyline>
        </svg>
      </button>

      <div class="project-description">${esc(desc)}</div>

      <div class="card-meta-pills">
        <span>🌍 ${wbCount} ${wbCount === 1 ? "ficha" : "fichas"} · ${consolidatedPillars}/8 pilares</span>
        <span>⚙ ${mechCount} ${mechCount === 1 ? "mecânica" : "mecânicas"}</span>
        <span>🖼 ${galleryCount} ${galleryCount === 1 ? "imagem" : "imagens"}</span>
      </div>

      <div>
        <div class="card-progress-label">
          <span>Checklist de definição</span>
          <strong>${agreedCount} / ${totalSteps}</strong>
        </div>
        <div class="progress"><span style="width: ${pct}%"></span></div>
      </div>

      <div class="card-actions">
        <button type="button" class="plain" data-action="edit-project" data-id="${esc(proj.id)}">Editar dados</button>
        <button type="button" class="plain" data-action="toggle-archive-project" data-id="${esc(proj.id)}">
          ${proj.archived ? "Reabrir projeto" : "Arquivar"}
        </button>
        <button type="button" class="plain trash-action" data-action="delete-project" data-id="${esc(proj.id)}">Excluir</button>
        <button type="button" class="card-open" data-action="open-project" data-id="${esc(proj.id)}">
          Abrir projeto ↗
        </button>
      </div>
    </article>
  `;
}

// ==================== RENDERIZAÇÃO DO PROJETO ====================
function renderProjectSpace(proj) {
  ensureProjectSchema(proj);
  const activeRefs = (proj.references || []).filter((r) => r.status === "active");
  const activeIdeas = (proj.ideas || []).filter((i) => i.status === "active");
  const activeWb = (proj.worldbuilding?.entries || []).filter((w) => w.status === "active");
  const activeMech = (proj.mechanics || []).filter((m) => m.status === "active");
  const activeGallery = (proj.gallery || []).filter((g) => g.status === "active");

  const countStatus = (st) =>
    (proj.references || []).filter((x) => x.status === st).length +
    (proj.ideas || []).filter((x) => x.status === st).length +
    (proj.worldbuilding?.entries || []).filter((x) => x.status === st).length +
    (proj.mechanics || []).filter((x) => x.status === st).length +
    (proj.gallery || []).filter((x) => x.status === st).length;

  const archivedCount = countStatus("archived");
  const trashCount = countStatus("trash");

  let bodyHtml = "";
  if (state.projectTab === "checklist") {
    bodyHtml = renderChecklistWorkspace(proj);
  } else if (state.projectTab === "worldbuilding") {
    bodyHtml = renderWorldbuildingTab(proj, activeWb);
  } else if (state.projectTab === "mechanics") {
    bodyHtml = renderMechanicsTab(proj, activeMech);
  } else if (state.projectTab === "gallery") {
    bodyHtml = renderGalleryTab(proj, activeGallery);
  } else if (state.projectTab === "references") {
    bodyHtml = renderReferencesTab(proj, activeRefs);
  } else if (state.projectTab === "ideas") {
    bodyHtml = renderIdeasTab(proj, activeIdeas);
  } else if (state.projectTab === "graph") {
    bodyHtml = renderGraphTab(proj);
  } else if (state.projectTab === "archived") {
    bodyHtml = renderArchivedTab(proj);
  } else if (state.projectTab === "trash") {
    bodyHtml = renderTrashTab(proj);
  } else if (state.projectTab === "search") {
    bodyHtml = renderSearchTab(proj);
  }

  return `
    <div class="project-space">
      <div class="space-bar">
        <button type="button" class="space-name" data-action="go-hub" title="Voltar para Nossos projetos">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
          </svg>
          <strong>${esc(proj.name)}</strong>
        </button>

        <div class="space-tabs">
          <button type="button" class="${state.projectTab === "checklist" ? "selected" : ""}" data-action="project-tab" data-tab="checklist">
            ✓ Checklist
          </button>
          <button type="button" class="${state.projectTab === "worldbuilding" ? "selected" : ""}" data-action="project-tab" data-tab="worldbuilding">
            🌍 Worldbuilding${activeWb.length ? ` (${activeWb.length})` : ""}
          </button>
          <button type="button" class="${state.projectTab === "mechanics" ? "selected" : ""}" data-action="project-tab" data-tab="mechanics">
            ⚙ Mecânicas${activeMech.length ? ` (${activeMech.length})` : ""}
          </button>
          <button type="button" class="${state.projectTab === "gallery" ? "selected" : ""}" data-action="project-tab" data-tab="gallery">
            🖼 Galeria${activeGallery.length ? ` (${activeGallery.length})` : ""}
          </button>
          <button type="button" class="${state.projectTab === "references" ? "selected" : ""}" data-action="project-tab" data-tab="references">
            ||| Referências (${activeRefs.length})
          </button>
          <button type="button" class="${state.projectTab === "ideas" ? "selected" : ""}" data-action="project-tab" data-tab="ideas">
            💡 Ideias (${activeIdeas.length})
          </button>
          <button type="button" class="tab-graph ${state.projectTab === "graph" ? "selected" : ""}" data-action="project-tab" data-tab="graph" title="Mapa Visual de Relações">
            🕸 Mapa
          </button>
          <button type="button" class="${state.projectTab === "archived" ? "selected" : ""}" data-action="project-tab" data-tab="archived">
            Arquivados${archivedCount ? ` (${archivedCount})` : ""}
          </button>
          <button type="button" class="${state.projectTab === "trash" ? "selected" : ""}" data-action="project-tab" data-tab="trash">
            Lixeira${trashCount ? ` (${trashCount})` : ""}
          </button>
          <button type="button" class="${state.projectTab === "search" ? "selected" : ""}" data-action="project-tab" data-tab="search">
            🔍 Buscar
          </button>
        </div>

        <div class="space-right">
          ${renderSyncPill()}
          <button type="button" class="btn-lock" data-action="lock-mesa" title="Bloquear acesso">Bloquear</button>
        </div>
      </div>

      ${bodyHtml}
    </div>
  `;
}

// ==================== CHECKLIST & SIDEBAR ====================
function renderChecklistWorkspace(proj) {
  const steps = proj.checklist || [];
  const agreedCount = steps.filter((s) => s.agreed).length;
  const pct = Math.round((agreedCount / (steps.length || 7)) * 100);

  let mainContent = "";
  if (state.checklistView === "later") {
    mainContent = renderIdeasParaDepois(proj);
  } else if (state.checklistView === "summary") {
    mainContent = renderProjectSummary(proj);
  } else if (state.checklistView === "dupla") {
    mainContent = renderNossaDupla(proj);
  } else {
    const step = steps[state.stepIndex] || steps[0];
    mainContent = renderStepContent(proj, step, state.stepIndex, steps.length);
  }

  return `
    <aside class="sidebar">
      <a href="#projetos" class="brand" data-action="go-hub">
        ${renderBrandLogo()}
        <div>
          Mesa de criação
          <small>DO CONCEITO AO PRIMEIRO JOGO</small>
        </div>
      </a>

      <button type="button" class="back-projects" data-action="go-hub">← Nossos projetos</button>

      <div class="project-label">PROJETO ATUAL</div>
      <h3>${esc(proj.name)}</h3>
      <div class="progress"><span style="width: ${pct}%"></span></div>
      <div class="muted" style="margin-top: 8px;">${agreedCount} de ${steps.length} etapas combinadas</div>

      <nav>
        ${steps
          .map(
            (s, i) => `
          <button type="button"
            class="${state.checklistView === "step" && state.stepIndex === i ? "active" : ""} ${s.agreed ? "complete" : ""}"
            data-action="select-step" data-index="${i}">
            <span class="number">${s.agreed ? "✓" : esc(s.num)}</span>
            ${esc(s.shortTitle)}
          </button>
        `
          )
          .join("")}
      </nav>

      <div class="nav-bottom">
        <button type="button" data-action="edit-project" data-id="${esc(proj.id)}">✎ Editar dados do projeto</button>
        <button type="button" class="${state.checklistView === "later" ? "active" : ""}" data-action="checklist-subview" data-view="later">💡 Ideias para depois</button>
        <button type="button" class="${state.checklistView === "summary" ? "active" : ""}" data-action="checklist-subview" data-view="summary">▤ Resumo do projeto</button>
        <button type="button" class="${state.checklistView === "dupla" ? "active" : ""}" data-action="checklist-subview" data-view="dupla">👥 Nossa dupla</button>
      </div>

      <div class="aside-note">
        Uma ideia de cada vez.<br />
        <strong>Um jogo com a cara dos dois.</strong>
      </div>
    </aside>

    <div class="workspace">
      <main>
        ${mainContent}
      </main>
    </div>
  `;
}

function renderStepContent(proj, step, idx, total) {
  return `
    <div class="eyebrow">ETAPA ${esc(step.num)} <span>/ 0${total}</span></div>
    <div class="title-row">
      <h1>${esc(step.title)}</h1>
      <span class="badge ${step.agreed ? "is-agreed" : ""}">
        ${step.agreed ? "Combinado ✓" : "Em discussão"}
      </span>
    </div>
    <p class="intro">${esc(step.intro)}</p>

    <div class="tip">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18h6"></path>
        <path d="M10 22h4"></path>
        <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path>
      </svg>
      <p>${esc(step.tip)}</p>
    </div>

    <div class="section-head">
      <h2>Vamos decidir juntos</h2>
      <span>Respostas da dupla</span>
    </div>

    <div class="questions">
      ${step.questions
        .map(
          (q, qIdx) => `
        <div class="question">
          <div class="question-num">${qIdx + 1}</div>
          <div>
            <label class="field">
              <span>${esc(q.label)}</span>
              <textarea
                data-step-question="${qIdx}"
                placeholder="Escrevam aqui a direção combinada ou ideias em aberto..."
              >${esc(q.answer)}</textarea>
            </label>
            ${
              q.chips && q.chips.length > 0
                ? `<div class="chips">
                    ${q.chips
                      .map((chip) => {
                        const isSelected = (q.answer || "").toLowerCase().includes(chip.toLowerCase());
                        return `<button type="button" class="${isSelected ? "chip-selected" : ""}" data-action="toggle-chip" data-q="${qIdx}" data-chip="${esc(chip)}">+ ${esc(chip)}</button>`;
                      })
                      .join("")}
                  </div>`
                : ""
            }
            ${q.hint ? `<span class="muted">${esc(q.hint)}</span>` : ""}
          </div>
        </div>
      `
        )
        .join("")}
    </div>

    <details class="opinions" ${step.opinionGabriel || step.opinionJeferson ? "open" : ""}>
      <summary>
        👥 Antes do acordo, a ideia de cada um
        <span>Opcional</span>
      </summary>
      <div class="two-cols">
        <label class="field">
          <span>Visão do Gabriel</span>
          <textarea data-step-opinion="gabriel" placeholder="O que o Gabriel imagina para esta etapa...">${esc(step.opinionGabriel || "")}</textarea>
        </label>
        <label class="field">
          <span>Visão do Jeferson</span>
          <textarea data-step-opinion="jeferson" placeholder="O que o Jeferson imagina para esta etapa...">${esc(step.opinionJeferson || "")}</textarea>
        </label>
      </div>
    </details>

    <div class="agreement">
      <div>
        <h3>Chegamos a uma direção?</h3>
        <p>Marcar como combinado não impede mudanças depois.</p>
      </div>
      <button type="button" class="${step.agreed ? "agreed" : "outline"}" data-action="toggle-step-agreed">
        ${step.agreed ? "✓ Etapa combinada" : "✓ Marcar como combinado"}
      </button>
    </div>

    <footer>
      <button type="button" class="plain" ${idx === 0 ? "disabled" : ""} data-action="prev-step">
        ← Anterior
      </button>
      <span>${idx + 1} de ${total}</span>
      <button type="button" class="primary small" ${idx === total - 1 ? "disabled" : ""} data-action="next-step">
        Próxima etapa →
      </button>
    </footer>
  `;
}

function renderIdeasParaDepois(proj) {
  const laterIdeas = (proj.ideas || []).filter(
    (i) => i.status !== "trash" && (i.tags || []).some((t) => t.toLowerCase().includes("depois"))
  );
  return `
    <div class="eyebrow">CONTROLE DE ESCOPO</div>
    <div class="title-row">
      <h1>Ideias para depois<span class="title-dot">.</span></h1>
      <button type="button" class="primary small" data-action="new-later-idea">+ Guardar ideia para depois</button>
    </div>
    <p class="intro">Ideias legais que não entram na versão atual ficam registradas aqui para não inflar o primeiro protótipo.</p>

    ${
      laterIdeas.length === 0
        ? `<div class="hub-empty">
            <p>Nenhuma ideia marcada com a etiqueta <strong>para depois</strong> neste projeto ainda.</p>
            <button type="button" class="outline" data-action="new-later-idea">+ Registrar primeira ideia futura</button>
          </div>`
        : `<div class="content-grid">
            ${laterIdeas.map((idea) => renderIdeaCard(proj, idea, 0, 1, false)).join("")}
          </div>`
    }
  `;
}

function renderProjectSummary(proj) {
  ensureProjectSchema(proj);
  const steps = proj.checklist || [];
  const activeRefs = (proj.references || []).filter((r) => r.status === "active");
  const activeIdeas = (proj.ideas || []).filter((i) => i.status === "active");
  const activeWb = (proj.worldbuilding?.entries || []).filter((w) => w.status === "active");
  const activeMech = (proj.mechanics || []).filter((m) => m.status === "active");
  const activeGallery = (proj.gallery || []).filter((g) => g.status === "active");

  return `
    <div class="eyebrow">VISÃO CONSOLIDADA</div>
    <div class="title-row">
      <h1>Resumo do projeto<span class="title-dot">.</span></h1>
      <button type="button" class="primary small" data-action="copy-summary">Copiar resumo</button>
    </div>
    <p class="intro">Fotografia atual das escolhas do checklist, worldbuilding, mecânicas, galeria visual, ideias e referências de <strong>${esc(proj.name)}</strong>.</p>

    <div class="summary-card">
      <h2>${esc(proj.name)} (${esc(proj.stage)})</h2>
      <p>${esc(proj.description || "Sem descrição.")}</p>
      <p>
        <strong>Worldbuilding:</strong> ${activeWb.length} ·
        <strong>Mecânicas:</strong> ${activeMech.length} ·
        <strong>Galeria Visual:</strong> ${activeGallery.length} ·
        <strong>Referências:</strong> ${activeRefs.length} ·
        <strong>Ideias:</strong> ${activeIdeas.length}
      </p>
    </div>

    <div class="summary-card">
      <h2>Radar de Worldbuilding (8 Pilares)</h2>
      <div class="summary-pillars">
        ${WORLDBUILDING_PILLARS.map((p) => {
          const st = proj.worldbuilding?.pillars?.[p.id]?.status || "Em aberto";
          const count = activeWb.filter((e) => e.pillarId === p.id).length;
          return `<div class="summary-pillar-row"><strong>${p.num}. ${esc(p.title)}</strong> <span class="pillar-status-badge status-${pillarStatusSlug(st)}">${esc(st)}</span> <small>(${count} ${count === 1 ? "ficha" : "fichas"})</small></div>`;
        }).join("")}
      </div>
    </div>

    ${steps
      .map(
        (s) => `
      <div class="summary-card">
        <div class="title-row">
          <h2>${esc(s.num)}. ${esc(s.title)}</h2>
          <span class="badge ${s.agreed ? "is-agreed" : ""}">${s.agreed ? "Combinado ✓" : "Em discussão"}</span>
        </div>
        ${s.questions
          .map(
            (q) => `
          <h4>${esc(q.label)}</h4>
          <p>${esc(q.answer || "Ainda em aberto.")}</p>
        `
          )
          .join("")}
      </div>
    `
      )
      .join("")}
  `;
}

function renderNossaDupla(proj) {
  return `
    <div class="eyebrow">ALINHAMENTO DE TRABALHO</div>
    <div class="title-row">
      <h1>Nossa dupla<span class="title-dot">.</span></h1>
    </div>
    <p class="intro">Combinados de divisão de tarefas, disponibilidade semanal, GitHub e organização entre Gabriel e Jeferson.</p>

    <div class="panel">
      <label class="field">
        <span>Combinados da dupla neste projeto</span>
        <textarea data-project-dupla rows="10" placeholder="Registrem aqui responsabilidades, horários, regras de commits e metas da semana...">${esc(proj.duplaNotes || "")}</textarea>
      </label>
    </div>
  `;
}

// ==================== ABA REFERÊNCIAS ====================
function renderReferencesTab(proj, activeRefs) {
  if (state.editingRefId) {
    const ref = (proj.references || []).find((r) => r.id === state.editingRefId);
    if (ref) return renderReferenceEditor(proj, ref);
    state.editingRefId = null;
  }

  const allTags = Array.from(new Set(activeRefs.flatMap((r) => r.tags || [])));
  const types = ["Jogo", "Filme", "Série", "Música", "Livro", "Imagem", "Vídeo", "Conceito", "Outro"];

  const filtered = activeRefs.filter((r) => {
    if (state.refFavOnly && !r.favorite) return false;
    if (state.refType !== "all" && r.type !== state.refType) return false;
    if (state.refTag !== "all" && !(r.tags || []).includes(state.refTag)) return false;
    if (state.refSearch.trim()) {
      const q = state.refSearch.toLowerCase();
      const hay = `${r.title} ${r.attention} ${r.contribution} ${r.excerpt} ${(r.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <main class="content-main">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Referências<span class="title-dot">.</span></h1>
          <p>Obras que inspiram o projeto — e o que queremos aproveitar de cada uma.</p>
        </div>
        <button type="button" class="primary" data-action="new-reference">+ Nova referência</button>
      </div>

      <div class="content-filters">
        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="ref-search-input" placeholder="Buscar título, texto ou etiqueta..." value="${esc(state.refSearch)}" />
        </label>

        <select id="ref-type-filter">
          <option value="all" ${state.refType === "all" ? "selected" : ""}>Todos os tipos</option>
          ${types.map((t) => `<option value="${t}" ${state.refType === t ? "selected" : ""}>${t}</option>`).join("")}
        </select>

        <select id="ref-tag-filter">
          <option value="all" ${state.refTag === "all" ? "selected" : ""}>Todas as etiquetas</option>
          ${allTags.map((t) => `<option value="${esc(t)}" ${state.refTag === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
        </select>

        <button type="button" class="outline ${state.refFavOnly ? "is-favorite" : ""}" data-action="toggle-ref-fav-filter">
          ☆ Favoritos da dupla
        </button>
      </div>

      ${
        filtered.length === 0
          ? `<div class="hub-empty">
              <p>Nenhuma referência encontrada com os filtros atuais.</p>
              <button type="button" class="outline" data-action="new-reference">+ Adicionar referência</button>
            </div>`
          : `<div class="reference-catalog">
              ${filtered.map((ref, idx) => renderReferenceCard(proj, ref, idx, filtered.length)).join("")}
            </div>`
      }
    </main>
  `;
}

function renderReferenceCard(proj, ref, idx, total) {
  return `
    <article class="content-card reference-card">
      <div class="content-card-top">
        <span class="content-kind">📄 ${esc(ref.type || "Jogo")}</span>
        <button type="button" class="favorite-button ${ref.favorite ? "is-favorite" : ""}" data-action="toggle-ref-fav" data-id="${esc(ref.id)}" title="Favoritar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </button>
        <div class="order-actions">
          <button type="button" ${idx === 0 ? "disabled" : ""} data-action="move-ref" data-id="${esc(ref.id)}" data-dir="-1" title="Mover para cima">↑</button>
          <button type="button" ${idx === total - 1 ? "disabled" : ""} data-action="move-ref" data-id="${esc(ref.id)}" data-dir="1" title="Mover para baixo">↓</button>
        </div>
      </div>

      <button type="button" class="content-title" data-action="open-ref" data-id="${esc(ref.id)}">
        ${esc(ref.title)}
      </button>

      <div class="content-tags">
        ${(ref.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}
      </div>

      <div class="reference-contribution">
        <small>O QUE TRAZ PARA O PROJETO</small>
        <p>${esc(ref.contribution || ref.attention || "Clique em Abrir e editar para detalhar a contribuição desta obra.")}</p>
      </div>

      <div class="entry-date">Atualizado em ${esc(ref.updatedAt || nowFormatted())}</div>

      <div class="entry-actions">
        <button type="button" class="plain" data-action="open-ref" data-id="${esc(ref.id)}">Abrir e editar</button>
        <button type="button" class="plain" data-action="archive-ref" data-id="${esc(ref.id)}">Arquivar</button>
        <button type="button" class="plain trash-action" data-action="trash-ref" data-id="${esc(ref.id)}">Lixeira</button>
      </div>
    </article>
  `;
}

function renderReferenceEditor(proj, ref) {
  const types = ["Jogo", "Filme", "Série", "Música", "Livro", "Imagem", "Vídeo", "Conceito", "Outro"];

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Referências<span class="title-dot">.</span></h1>
          <p>Obras que inspiram o projeto — e o que queremos aproveitar de cada uma.</p>
        </div>
      </div>

      <div class="editor-layout">
        <div class="entry-editor">
          <div class="editor-top">
            <button type="button" class="plain" data-action="close-ref-editor">← Voltar à lista</button>
            <span>Salvo automaticamente · digite <code>[[</code> para citar fichas</span>
            <div class="editor-top-actions">
              <button type="button" class="outline small" data-action="open-mention-modal" title="Inserir menção [[ficha]]">[[ ]] Mencionar</button>
              <button type="button" class="primary small" data-action="save-ref-now">💾 Salvar</button>
            </div>
          </div>

          <label class="field">
            <span>Nome da obra ou referência</span>
            <input type="text" data-ref-field="title" value="${esc(ref.title)}" placeholder="Ex.: Project Zomboid, Skyrim, Blade Runner..." />
          </label>

          <label class="field tags-field">
            <span>Etiquetas <small>Opcional · separadas por vírgula · até 12</small></span>
            <input type="text" data-ref-tags value="${esc((ref.tags || []).join(", "))}" placeholder="visual, atmosfera, exploração" />
          </label>

          <div class="reference-fields">
            <div class="reference-section-title">A obra e sua contribuição</div>

            <label class="field">
              <span>Tipo de referência</span>
              <select data-ref-field="type">
                ${types.map((t) => `<option value="${t}" ${ref.type === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
            </label>

            <label class="field">
              <span>Link ou onde encontrar</span>
              <textarea data-ref-field="link" rows="2" placeholder="Cole um link ou indique onde encontrar a obra.">${esc(ref.link || "")}</textarea>
            </label>

            <label class="field">
              <span>O que chamou nossa atenção?</span>
              <textarea data-ref-field="attention" data-mentionable="ref" rows="3" placeholder="Atmosfera, mecânica, câmera, som, narrativa... Use [[Nome]] para citar fichas.">${esc(ref.attention || "")}</textarea>
            </label>

            <label class="field">
              <span>O que isso traz para nosso projeto?</span>
              <textarea data-ref-field="contribution" data-mentionable="ref" rows="3" placeholder="Explique como essa inspiração ajuda o nosso projeto sem copiar todo o escopo.">${esc(ref.contribution || "")}</textarea>
            </label>

            <label class="field">
              <span>Trecho específico</span>
              <textarea data-ref-field="excerpt" data-mentionable="ref" rows="2" placeholder="Cena, episódio, minuto da música, capítulo...">${esc(ref.excerpt || "")}</textarea>
            </label>
          </div>

          <div class="editor-context-label">
            Anotações complementares
            <small>O conteúdo das páginas anteriores permanece neste espaço.</small>
          </div>

          ${renderBlocksEditor(ref.blocks || [], "ref")}

          <div class="entry-comments">
            <h2>Conversa sobre a referência</h2>
            <p>Comentários ficam separados do conteúdo principal.</p>
            ${renderCommentsSection(ref.comments || [], "ref")}
          </div>
        </div>

        ${renderConnectionsSidebar(proj, "ref", ref)}
      </div>
    </main>
  `;
}

// ==================== ABA IDEIAS ====================
function renderIdeasTab(proj, activeIdeas) {
  if (state.editingIdeaId) {
    const idea = (proj.ideas || []).find((i) => i.id === state.editingIdeaId);
    if (idea) return renderIdeaEditor(proj, idea);
    state.editingIdeaId = null;
  }

  const allTags = Array.from(new Set(activeIdeas.flatMap((i) => i.tags || [])));

  const filtered = activeIdeas.filter((idea) => {
    if (state.ideaFavOnly && !idea.favorite) return false;
    if (state.ideaTag !== "all" && !(idea.tags || []).includes(state.ideaTag)) return false;
    if (state.ideaSearch.trim()) {
      const q = state.ideaSearch.toLowerCase();
      const blocksText = (idea.blocks || []).map((b) => b.content).join(" ");
      const hay = `${idea.title} ${blocksText} ${idea.questions} ${(idea.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <main class="content-main">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Ideias<span class="title-dot">.</span></h1>
          <p>Capture uma possibilidade, desenvolva os caminhos e conversem sobre ela.</p>
        </div>
        <button type="button" class="primary" data-action="new-idea">+ Nova ideia</button>
      </div>

      <div class="content-filters">
        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="idea-search-input" placeholder="Buscar título, texto ou etiqueta..." value="${esc(state.ideaSearch)}" />
        </label>

        <select id="idea-tag-filter">
          <option value="all" ${state.ideaTag === "all" ? "selected" : ""}>Todas as etiquetas</option>
          ${allTags.map((t) => `<option value="${esc(t)}" ${state.ideaTag === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
        </select>

        <button type="button" class="outline ${state.ideaFavOnly ? "is-favorite" : ""}" data-action="toggle-idea-fav-filter">
          ☆ Favoritos da dupla
        </button>
      </div>

      ${
        filtered.length === 0
          ? `<div class="hub-empty">
              <p>Nenhuma ideia encontrada com os filtros atuais.</p>
              <button type="button" class="outline" data-action="new-idea">+ Criar nova ideia</button>
            </div>`
          : `<div class="content-grid idea-grid">
              ${filtered.map((idea, idx) => renderIdeaCard(proj, idea, idx, filtered.length, true)).join("")}
            </div>`
      }
    </main>
  `;
}

function renderIdeaCard(proj, idea, idx, total, allowReorder = true) {
  const fullText = (idea.blocks || []).map((b) => b.content).filter(Boolean).join("\n\n");
  const excerpt = fullText.length > 210 ? fullText.slice(0, 210) + "..." : fullText;

  return `
    <article class="content-card">
      <div class="content-card-top">
        <span class="content-kind">💡 Ideia</span>
        <button type="button" class="favorite-button ${idea.favorite ? "is-favorite" : ""}" data-action="toggle-idea-fav" data-id="${esc(idea.id)}" title="Favoritar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </button>
        ${
          allowReorder
            ? `<div class="order-actions">
                <button type="button" ${idx === 0 ? "disabled" : ""} data-action="move-idea" data-id="${esc(idea.id)}" data-dir="-1" title="Mover para cima">↑</button>
                <button type="button" ${idx === total - 1 ? "disabled" : ""} data-action="move-idea" data-id="${esc(idea.id)}" data-dir="1" title="Mover para baixo">↓</button>
              </div>`
            : ""
        }
      </div>

      <button type="button" class="content-title" data-action="open-idea" data-id="${esc(idea.id)}">
        ${esc(idea.title)}
      </button>

      <p class="content-excerpt">${esc(excerpt || "Clique em Abrir e editar para desenvolver esta ideia.")}</p>

      <div class="content-tags">
        ${(idea.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}
      </div>

      <div class="entry-date">Atualizado em ${esc(idea.updatedAt || nowFormatted())}</div>

      <div class="entry-actions">
        <button type="button" class="plain" data-action="open-idea" data-id="${esc(idea.id)}">Abrir e editar</button>
        <button type="button" class="plain" data-action="archive-idea" data-id="${esc(idea.id)}">Arquivar</button>
        <button type="button" class="plain trash-action" data-action="trash-idea" data-id="${esc(idea.id)}">Lixeira</button>
      </div>
    </article>
  `;
}

function renderIdeaEditor(proj, idea) {
  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Ideias<span class="title-dot">.</span></h1>
          <p>Capture uma possibilidade, desenvolva os caminhos e conversem sobre ela.</p>
        </div>
        <button type="button" class="primary" data-action="new-idea">+ Nova ideia</button>
      </div>

      <div class="editor-layout">
        <div class="entry-editor">
          <div class="editor-top">
            <button type="button" class="plain" data-action="close-idea-editor">← Voltar à lista</button>
            <span>Salvo automaticamente · digite <code>[[</code> para citar fichas</span>
            <div class="editor-top-actions">
              <button type="button" class="outline small" data-action="open-mention-modal" title="Inserir menção [[ficha]]">[[ ]] Mencionar</button>
              <button type="button" class="primary small" data-action="save-idea-now">💾 Salvar</button>
            </div>
          </div>

          <label class="field">
            <span>Título da ideia</span>
            <input type="text" data-idea-field="title" value="${esc(idea.title)}" placeholder="Dê um título claro para a possibilidade..." />
          </label>

          <label class="field tags-field">
            <span>Etiquetas <small>Opcional · separadas por vírgula · até 12</small></span>
            <input type="text" data-idea-tags value="${esc((idea.tags || []).join(", "))}" placeholder="em exploração, universo, combate, para depois" />
          </label>

          <div class="editor-context-label">
            Desenvolvimento livre da ideia
            <small>Comece com uma frase. Títulos, listas e menções [[...]] continuam disponíveis.</small>
          </div>

          <div class="idea-section-tools">
            <span>Se ajudar a pensar:</span>
            <button type="button" class="outline" data-action="insert-idea-template" data-tpl="Alternativas">+ Alternativas</button>
            <button type="button" class="outline" data-action="insert-idea-template" data-tpl="Exemplos">+ Exemplos</button>
            <button type="button" class="outline" data-action="insert-idea-template" data-tpl="Perguntas">+ Perguntas</button>
          </div>

          ${renderBlocksEditor(idea.blocks || [], "idea")}

          <div class="idea-questions">
            <h2>Dúvidas e pontos a explorar</h2>
            <p>Guarde perguntas e caminhos possíveis, sem precisar criar tarefas.</p>
            <label class="field">
              <span>O que queremos investigar?</span>
              <textarea data-idea-field="questions" data-mentionable="idea" rows="3" placeholder="Quais dúvidas precisamos responder antes de fechar esta mecânica ou conceito?">${esc(idea.questions || "")}</textarea>
            </label>
          </div>

          <div class="entry-comments">
            <h2>Conversa sobre a ideia</h2>
            <p>Comentários ficam separados do conteúdo principal.</p>
            ${renderCommentsSection(idea.comments || [], "idea")}
          </div>
        </div>

        ${renderConnectionsSidebar(proj, "idea", idea)}
      </div>
    </main>
  `;
}

// ==================== COMPONENTES DO EDITOR (BLOCOS E COMENTÁRIOS) ====================
function renderBlocksEditor(blocks, ownerKind) {
  return `
    <div class="block-list">
      ${blocks
        .map(
          (b, idx) => `
        <div class="editor-block ${b.type === "heading" ? "block-heading" : ""}">
          <div class="block-toolbar">
            <label>
              Tipo
              <select data-block-type="${idx}" data-owner="${ownerKind}">
                <option value="text" ${b.type === "text" ? "selected" : ""}>Texto</option>
                <option value="heading" ${b.type === "heading" ? "selected" : ""}>Título</option>
                <option value="list" ${b.type === "list" ? "selected" : ""}>Lista</option>
                <option value="checkbox" ${b.type === "checkbox" ? "selected" : ""}>Checkbox</option>
                <option value="link" ${b.type === "link" ? "selected" : ""}>Link</option>
              </select>
            </label>
            <div>
              <button type="button" ${idx === 0 ? "disabled" : ""} data-action="move-block" data-owner="${ownerKind}" data-idx="${idx}" data-dir="-1" title="Subir bloco">↑</button>
              <button type="button" ${idx === blocks.length - 1 ? "disabled" : ""} data-action="move-block" data-owner="${ownerKind}" data-idx="${idx}" data-dir="1" title="Descer bloco">↓</button>
              <button type="button" data-action="remove-block" data-owner="${ownerKind}" data-idx="${idx}" title="Remover bloco">×</button>
            </div>
          </div>

          ${
            b.type === "checkbox"
              ? `<div class="block-input">
                  <input type="checkbox" data-block-checked="${idx}" data-owner="${ownerKind}" ${b.checked ? "checked" : ""} />
                  <textarea data-block-content="${idx}" data-owner="${ownerKind}" data-mentionable="${ownerKind}" placeholder="Item verificável...">${esc(b.content)}</textarea>
                </div>`
              : `<textarea data-block-content="${idx}" data-owner="${ownerKind}" data-mentionable="${ownerKind}" placeholder="${
                  b.type === "heading"
                    ? "Título da seção..."
                    : b.type === "list"
                    ? "Um item por linha..."
                    : b.type === "link"
                    ? "Texto do link..."
                    : "Escreva aqui... (digite [[ para citar outra ficha)"
                }">${esc(b.content)}</textarea>`
          }

          ${
            b.type === "link"
              ? `<input type="url" data-block-url="${idx}" data-owner="${ownerKind}" value="${esc(b.url || "")}" placeholder="https://..." />`
              : ""
          }
        </div>
      `
        )
        .join("")}
    </div>

    <div class="add-blocks">
      <span>Adicionar:</span>
      <button type="button" class="outline" data-action="add-block" data-owner="${ownerKind}" data-type="text">+ Texto</button>
      <button type="button" class="outline" data-action="add-block" data-owner="${ownerKind}" data-type="heading">+ Título</button>
      <button type="button" class="outline" data-action="add-block" data-owner="${ownerKind}" data-type="list">+ Lista</button>
      <button type="button" class="outline" data-action="add-block" data-owner="${ownerKind}" data-type="checkbox">+ Checkbox</button>
      <button type="button" class="outline" data-action="add-block" data-owner="${ownerKind}" data-type="link">+ Link</button>
    </div>

    <details class="preview-blocks">
      <summary>Prévia do conteúdo</summary>
      <div class="rendered-blocks">
        ${blocks
          .map((b) => {
            if (!b.content && !b.url) return "";
            if (b.type === "heading") return `<h2>${esc(b.content)}</h2>`;
            if (b.type === "list") {
              const items = b.content.split("\n").filter(Boolean);
              return `<ul>${items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>`;
            }
            if (b.type === "checkbox") {
              return `<p class="${b.checked ? "checked-line" : ""}">${b.checked ? "☑" : "☐"} ${esc(b.content)}</p>`;
            }
            if (b.type === "link") {
              return `<p><a href="${esc(b.url || "#")}" target="_blank" rel="noopener noreferrer">↗ ${esc(b.content || b.url)}</a></p>`;
            }
            return `<p>${esc(b.content)}</p>`;
          })
          .join("")}
      </div>
    </details>
  `;
}

function renderCommentsSection(comments, ownerKind) {
  return `
    ${
      comments.length === 0
        ? `<p class="muted">Ainda não há comentários.</p>`
        : comments
            .map(
              (c) => `
          <div class="comment">
            <strong>${esc(c.author || "Dupla")}</strong>
            <time>${esc(c.createdAt)}</time>
            <p>${esc(c.text)}</p>
          </div>
        `
            )
            .join("")
    }

    <form class="comment-form" data-comment-form="${ownerKind}">
      <label class="field">
        <span>Seu nome <small>Gabriel ou Jeferson</small></span>
        <input type="text" name="author" placeholder="Como quer se identificar?" required />
      </label>
      <label class="field">
        <span>Comentário</span>
        <textarea name="text" rows="2" placeholder="Compartilhe uma observação ou pergunta..." required></textarea>
      </label>
      <button type="submit" class="primary small">Adicionar comentário</button>
    </form>
  `;
}

// ==================== MOTOR DE CONEXÕES, MENÇÕES [[...]] E REDE ====================
function getEntityCollection(proj, kind) {
  ensureProjectSchema(proj);
  if (kind === "wb") return proj.worldbuilding.entries;
  if (kind === "mech") return proj.mechanics;
  if (kind === "gallery") return proj.gallery;
  if (kind === "ref") return proj.references;
  if (kind === "idea") return proj.ideas;
  return [];
}

function getEditingEntity(proj, ownerKind) {
  ensureProjectSchema(proj);
  if (ownerKind === "idea") return proj.ideas.find((i) => i.id === state.editingIdeaId) || null;
  if (ownerKind === "ref") return proj.references.find((r) => r.id === state.editingRefId) || null;
  if (ownerKind === "wb") return proj.worldbuilding.entries.find((w) => w.id === state.editingWbId) || null;
  if (ownerKind === "mech") return proj.mechanics.find((m) => m.id === state.editingMechId) || null;
  if (ownerKind === "gallery") return proj.gallery.find((g) => g.id === state.editingGalleryId) || null;
  return null;
}

function getCurrentActiveEditorInfo(proj) {
  if (!proj) return null;
  if (state.projectTab === "worldbuilding" && state.editingWbId) {
    const entity = getEditingEntity(proj, "wb");
    return entity ? { kind: "wb", entity } : null;
  }
  if (state.projectTab === "mechanics" && state.editingMechId) {
    const entity = getEditingEntity(proj, "mech");
    return entity ? { kind: "mech", entity } : null;
  }
  if (state.projectTab === "gallery" && state.editingGalleryId) {
    const entity = getEditingEntity(proj, "gallery");
    return entity ? { kind: "gallery", entity } : null;
  }
  if (state.projectTab === "references" && state.editingRefId) {
    const entity = getEditingEntity(proj, "ref");
    return entity ? { kind: "ref", entity } : null;
  }
  if (state.projectTab === "ideas" && state.editingIdeaId) {
    const entity = getEditingEntity(proj, "idea");
    return entity ? { kind: "idea", entity } : null;
  }
  return null;
}

function openEntity(kind, id) {
  clearActiveEditors();
  if (kind === "wb") {
    state.projectTab = "worldbuilding";
    state.editingWbId = id;
  } else if (kind === "mech") {
    state.projectTab = "mechanics";
    state.editingMechId = id;
  } else if (kind === "gallery") {
    state.projectTab = "gallery";
    state.editingGalleryId = id;
  } else if (kind === "ref") {
    state.projectTab = "references";
    state.editingRefId = id;
  } else if (kind === "idea") {
    state.projectTab = "ideas";
    state.editingIdeaId = id;
  }
  render();
  window.scrollTo(0, 0);
}

function getAllProjectEntities(proj, includeArchived = true) {
  ensureProjectSchema(proj);
  const ok = (x) => (includeArchived ? x.status !== "trash" : x.status === "active");
  return [
    ...proj.worldbuilding.entries.filter(ok).map((e) => ({
      id: e.id,
      kind: "wb",
      title: e.title || "Ficha sem título",
      subtitle: `${getPillarDef(e.pillarId).num}. ${getPillarDef(e.pillarId).shortTitle}`,
      status: e.status,
      tags: e.tags || [],
      connections: e.connections || [],
      raw: e
    })),
    ...proj.mechanics.filter(ok).map((m) => ({
      id: m.id,
      kind: "mech",
      title: m.title || "Mecânica sem título",
      subtitle: m.scope || "Em estudo",
      status: m.status,
      tags: m.tags || [],
      connections: m.connections || [],
      raw: m
    })),
    ...proj.gallery.filter(ok).map((g) => ({
      id: g.id,
      kind: "gallery",
      title: g.title || "Imagem sem título",
      subtitle: g.category || "Cenários",
      status: g.status,
      tags: g.tags || [],
      connections: g.connections || [],
      raw: g
    })),
    ...proj.references.filter(ok).map((r) => ({
      id: r.id,
      kind: "ref",
      title: r.title || "Referência sem título",
      subtitle: r.type || "Jogo",
      status: r.status,
      tags: r.tags || [],
      connections: r.connections || [],
      raw: r
    })),
    ...proj.ideas.filter(ok).map((i) => ({
      id: i.id,
      kind: "idea",
      title: i.title || "Ideia sem título",
      subtitle: "Ideia",
      status: i.status,
      tags: i.tags || [],
      connections: i.connections || [],
      raw: i
    }))
  ];
}

function getEntityTextCorpus(kind, raw) {
  const parts = [];
  if (kind === "wb") {
    (raw.guidedAnswers || []).forEach((q) => parts.push(q.answer || ""));
    (raw.blocks || []).forEach((b) => parts.push(b.content || ""));
  } else if (kind === "mech") {
    parts.push(raw.playerAction || "", raw.systemResponse || "", raw.exceptions || "", raw.unityTest || "");
    (raw.blocks || []).forEach((b) => parts.push(b.content || ""));
  } else if (kind === "gallery") {
    parts.push(raw.caption || "");
  } else if (kind === "ref") {
    parts.push(raw.attention || "", raw.contribution || "", raw.excerpt || "");
    (raw.blocks || []).forEach((b) => parts.push(b.content || ""));
  } else if (kind === "idea") {
    parts.push(raw.questions || "");
    (raw.blocks || []).forEach((b) => parts.push(b.content || ""));
  }
  return parts.join("\n");
}

function extractMentionTitles(text) {
  const found = [];
  const seen = new Set();
  const re = /\[\[([^\[\]\n]{1,90})\]\]/g;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) {
    const clean = m[1].trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      found.push(clean);
    }
  }
  return found;
}

function computeProjectGraph(proj, includeArchived = false) {
  const entities = getAllProjectEntities(proj, includeArchived);
  const byId = new Map();
  const byTitleLower = new Map();
  entities.forEach((ent) => {
    byId.set(ent.id, ent);
    const key = (ent.title || "").trim().toLowerCase();
    if (key && !byTitleLower.has(key)) byTitleLower.set(key, ent);
  });

  const edgeSet = new Set();
  const edges = [];
  const incomingMap = new Map();
  const outgoingMap = new Map();
  const unresolvedMap = new Map();
  entities.forEach((ent) => {
    incomingMap.set(ent.id, []);
    outgoingMap.set(ent.id, []);
    unresolvedMap.set(ent.id, []);
  });

  const addEdge = (srcId, dstId, via) => {
    if (!srcId || !dstId || srcId === dstId) return;
    if (!byId.has(srcId) || !byId.has(dstId)) return;
    const key = `${srcId}->${dstId}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push({ source: srcId, target: dstId, via });
    outgoingMap.get(srcId).push({ entity: byId.get(dstId), via });
    incomingMap.get(dstId).push({ entity: byId.get(srcId), via });
  };

  entities.forEach((ent) => {
    (ent.connections || []).forEach((cid) => addEdge(ent.id, cid, "connection"));
    const mentions = extractMentionTitles(getEntityTextCorpus(ent.kind, ent.raw));
    mentions.forEach((title) => {
      const target = byTitleLower.get(title.toLowerCase());
      if (target) {
        addEdge(ent.id, target.id, "mention");
      } else {
        unresolvedMap.get(ent.id).push(title);
      }
    });
  });

  const isolatedIds = new Set(
    entities
      .filter((ent) => incomingMap.get(ent.id).length === 0 && outgoingMap.get(ent.id).length === 0)
      .map((ent) => ent.id)
  );

  return { nodes: entities, edges, byId, incomingMap, outgoingMap, unresolvedMap, isolatedIds };
}

function getLinkedGalleryForEntity(proj, entityId) {
  const graph = computeProjectGraph(proj, true);
  const linkedIds = new Set();
  (graph.incomingMap.get(entityId) || []).forEach((x) => {
    if (x.entity.kind === "gallery") linkedIds.add(x.entity.id);
  });
  (graph.outgoingMap.get(entityId) || []).forEach((x) => {
    if (x.entity.kind === "gallery") linkedIds.add(x.entity.id);
  });
  return Array.from(linkedIds)
    .map((id) => graph.byId.get(id)?.raw)
    .filter((g) => g && g.status !== "trash");
}

function renderLinkedGalleryStrip(proj, entity) {
  const linkedImages = getLinkedGalleryForEntity(proj, entity.id);
  return `
    <div class="linked-gallery-box">
      <div class="linked-gallery-head">
        <div>
          <h3>Referências da Galeria Visual</h3>
          <p>Imagens do moodboard ligadas diretamente a esta ficha.</p>
        </div>
        <button type="button" class="outline small" data-action="new-gallery-for-entity" data-entity-id="${esc(entity.id)}">
          + Vincular imagem
        </button>
      </div>
      ${
        linkedImages.length === 0
          ? `<div class="muted">Nenhuma imagem vinculada ainda. Você pode vincular na barra lateral ou adicionar uma nova aqui.</div>`
          : `<div class="linked-gallery-grid">
              ${linkedImages
                .map(
                  (img) => `
                <button type="button" class="linked-thumb" data-action="jump-item" data-kind="gallery" data-id="${esc(img.id)}" title="${esc(img.title)}">
                  <div class="linked-thumb-img">
                    ${
                      img.imageUrl
                        ? `<img src="${esc(img.imageUrl)}" alt="${esc(img.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><span class="img-fallback" style="display:none;">🖼 Sem prévia</span>`
                        : `<span class="img-fallback">🖼 Sem link</span>`
                    }
                  </div>
                  <div class="linked-thumb-meta">
                    <small>${esc(img.category || "Cenários")}</small>
                    <strong>${esc(img.title)}</strong>
                  </div>
                </button>
              `
                )
                .join("")}
            </div>`
      }
    </div>
  `;
}

function renderConnectionsSidebar(proj, entityKind, entity) {
  const graph = computeProjectGraph(proj, true);
  const incoming = graph.incomingMap.get(entity.id) || [];
  const outgoing = graph.outgoingMap.get(entity.id) || [];
  const unresolved = graph.unresolvedMap.get(entity.id) || [];
  const allOthers = graph.nodes.filter((n) => n.id !== entity.id);

  // Detect open neighboring pillars (for Worldbuilding fichas or fichas linked to a Worldbuilding ficha)
  const neighborPillarIds = new Set();
  if (entityKind === "wb") {
    const pDef = getPillarDef(entity.pillarId);
    const hooks = Array.isArray(entity.radarHooks) && entity.radarHooks.length > 0 ? entity.radarHooks : pDef.defaultNeighbors;
    hooks.forEach((pid) => {
      if (pid !== entity.pillarId) neighborPillarIds.add(pid);
    });
  } else {
    [...incoming, ...outgoing].forEach((x) => {
      if (x.entity.kind === "wb") {
        const pDef = getPillarDef(x.entity.raw.pillarId);
        (pDef.defaultNeighbors || []).forEach((pid) => neighborPillarIds.add(pid));
      }
    });
  }

  const openNeighborPillars = Array.from(neighborPillarIds)
    .map((pid) => getPillarDef(pid))
    .filter((p) => (proj.worldbuilding?.pillars?.[p.id]?.status || "Em aberto") === "Em aberto");

  const renderLinkPill = (item, via) => {
    const meta = ENTITY_META[item.kind] || ENTITY_META.idea;
    return `
      <button type="button" class="conn-pill" data-action="jump-item" data-kind="${item.kind}" data-id="${esc(item.id)}" style="--pill-color:${meta.color};--pill-bg:${meta.bg};">
        <span class="conn-dot"></span>
        <span class="conn-text">
          <strong>${esc(item.title)}</strong>
          <small>${meta.icon} ${esc(item.subtitle)}${via === "mention" ? " · via [[...]]" : ""}</small>
        </span>
        <span class="conn-arrow">↗</span>
      </button>
    `;
  };

  return `
    <aside class="connections-sidebar">
      <div class="conn-side-head">
        <div>
          <div class="eyebrow" style="margin-bottom:4px;">REDE DE IDEIAS</div>
          <h2>Conexões desta ficha</h2>
        </div>
        <button type="button" class="outline small" data-action="open-graph-focus" data-id="${esc(entity.id)}" title="Abrir no Mapa Visual de Relações">
          🕸 Ver no Mapa
        </button>
      </div>

      <div class="conn-group">
        <div class="conn-group-title">
          <span>↙ O que alimenta esta ficha</span>
          <strong>${incoming.length}</strong>
        </div>
        ${
          incoming.length === 0
            ? `<p class="conn-empty">Nenhuma ficha aponta para esta ainda.</p>`
            : `<div class="conn-list">${incoming.map((x) => renderLinkPill(x.entity, x.via)).join("")}</div>`
        }
      </div>

      <div class="conn-group">
        <div class="conn-group-title">
          <span>↗ O que ela afeta</span>
          <strong>${outgoing.length}</strong>
        </div>
        ${
          outgoing.length === 0
            ? `<p class="conn-empty">Conecte outras fichas abaixo ou cite com <code>[[Nome]]</code> no texto.</p>`
            : `<div class="conn-list">${outgoing.map((x) => renderLinkPill(x.entity, x.via)).join("")}</div>`
        }
      </div>

      ${
        unresolved.length > 0
          ? `<div class="conn-group conn-unresolved-box">
              <div class="conn-group-title">
                <span>✨ Menções [[...]] ainda não criadas</span>
                <strong>${unresolved.length}</strong>
              </div>
              <div class="conn-list">
                ${unresolved
                  .map(
                    (title) => `
                  <div class="unresolved-row">
                    <span>[[${esc(title)}]]</span>
                    <button type="button" class="outline small" data-action="create-from-mention" data-title="${esc(title)}" data-source-kind="${entityKind}" data-source-id="${esc(entity.id)}">
                      + Criar ficha
                    </button>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }

      ${
        openNeighborPillars.length > 0
          ? `<div class="conn-group conn-radar-alert">
              <div class="conn-group-title">
                <span>🧭 Pilares vizinhos ainda em aberto</span>
                <strong>${openNeighborPillars.length}</strong>
              </div>
              <div class="conn-list">
                ${openNeighborPillars
                  .map(
                    (p) => `
                  <div class="neighbor-open-row">
                    <div>
                      <strong>${p.num}. ${esc(p.shortTitle)}</strong>
                      <small>${esc(p.layer)} · Em aberto</small>
                    </div>
                    <button type="button" class="outline small" data-action="new-wb-in-pillar" data-pillar="${p.id}" data-link-from="${esc(entity.id)}">
                      + Criar
                    </button>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }

      <div class="conn-group">
        <details>
          <summary class="conn-picker-summary">+ Gerenciar conexões diretas</summary>
          <div class="relation-picker">
            ${
              allOthers.length === 0
                ? `<div style="padding: 12px; color: #8b93a2; font-size: 12px;">Nenhum outro item cadastrado ainda.</div>`
                : allOthers
                    .map((item) => {
                      const meta = ENTITY_META[item.kind] || ENTITY_META.idea;
                      return `
                        <label>
                          <input type="checkbox" data-entity-conn="${esc(item.id)}" data-conn-owner="${entityKind}" ${(entity.connections || []).includes(item.id) ? "checked" : ""} />
                          <div>
                            <strong>${meta.icon} ${esc(item.title)}</strong>
                            <small>${esc(meta.label)} · ${esc(item.subtitle)}</small>
                          </div>
                        </label>
                      `;
                    })
                    .join("")
            }
          </div>
        </details>
      </div>
    </aside>
  `;
}

// ==================== ABA WORLDBUILDING (RADAR 8 PILARES + FICHÁRIO) ====================
function renderWorldbuildingTab(proj, activeWb) {
  ensureProjectSchema(proj);
  if (state.editingWbId) {
    const entry = proj.worldbuilding.entries.find((w) => w.id === state.editingWbId);
    if (entry) return renderWorldbuildingEditor(proj, entry);
    state.editingWbId = null;
  }

  const graph = computeProjectGraph(proj, false);
  const filtered = activeWb.filter((entry) => {
    if (state.wbFavOnly && !entry.favorite) return false;
    if (state.wbPillarFilter !== "all" && entry.pillarId !== state.wbPillarFilter) return false;
    if (state.wbSearch.trim()) {
      const q = state.wbSearch.toLowerCase();
      const pDef = getPillarDef(entry.pillarId);
      const hay = `${entry.title} ${pDef.title} ${getEntityTextCorpus("wb", entry)} ${(entry.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activePillarDef = state.wbPillarFilter !== "all" ? getPillarDef(state.wbPillarFilter) : null;

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">FICHÁRIO & RADAR DE COBERTURA</div>
          <h1>Worldbuilding<span class="title-dot">.</span></h1>
          <p>Construam a história, regras do universo, lugares, culturas e acontecimentos com coesão através dos 8 pilares.</p>
        </div>
        <button type="button" class="primary" data-action="open-new-wb-modal">+ Nova ficha de mundo</button>
      </div>

      ${renderWorldbuildingRadar(proj, activeWb)}

      <div class="wb-fichario-head">
        <div>
          <h2>${activePillarDef ? `Gaveta ${activePillarDef.num} · ${esc(activePillarDef.title)}` : "Todas as fichas de Worldbuilding"}</h2>
          <p>${activePillarDef ? esc(activePillarDef.summary) : "Clique em qualquer pilar do radar acima para filtrar ou criar fichas guiadas."}</p>
        </div>
        ${
          activePillarDef
            ? `<div class="wb-filter-actions">
                <button type="button" class="outline small" data-action="filter-wb-pillar" data-pillar="all">Mostrar todos os pilares</button>
                <button type="button" class="primary small" data-action="new-wb-in-pillar" data-pillar="${activePillarDef.id}">+ Ficha neste pilar</button>
              </div>`
            : ""
        }
      </div>

      <div class="content-filters">
        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="wb-search-input" placeholder="Buscar ficha, pilar, resposta ou etiqueta..." value="${esc(state.wbSearch)}" />
        </label>

        <select id="wb-pillar-select">
          <option value="all" ${state.wbPillarFilter === "all" ? "selected" : ""}>Todos os 8 pilares</option>
          ${WORLDBUILDING_PILLARS.map((p) => `<option value="${p.id}" ${state.wbPillarFilter === p.id ? "selected" : ""}>${p.num}. ${esc(p.title)}</option>`).join("")}
        </select>

        <button type="button" class="outline ${state.wbFavOnly ? "is-favorite" : ""}" data-action="toggle-wb-fav-filter">
          ☆ Favoritos
        </button>
      </div>

      ${
        filtered.length === 0
          ? `<div class="hub-empty">
              <p><strong>${activePillarDef ? `Nenhuma ficha na gaveta "${esc(activePillarDef.shortTitle)}" ainda.` : "Nenhuma ficha de Worldbuilding encontrada."}</strong></p>
              <p>Cada nova ficha já abre com perguntas-guia e ganchos do radar adaptados ao pilar escolhido.</p>
              <button type="button" class="outline" data-action="${activePillarDef ? "new-wb-in-pillar" : "open-new-wb-modal"}" ${activePillarDef ? `data-pillar="${activePillarDef.id}"` : ""}>
                + Criar primeira ficha guiada
              </button>
            </div>`
          : `<div class="content-grid wb-grid">
              ${filtered.map((entry, idx) => renderWorldbuildingCard(proj, entry, idx, filtered.length, graph)).join("")}
            </div>`
      }
    </main>
  `;
}

function renderWorldbuildingRadar(proj, activeWb) {
  const pillarsState = proj.worldbuilding.pillars;
  const counts = { "Consolidado": 0, "Em exploração": 0, "Em aberto": 0, "Não se aplica": 0 };
  WORLDBUILDING_PILLARS.forEach((p) => {
    const st = pillarsState[p.id]?.status || "Em aberto";
    counts[st] = (counts[st] || 0) + 1;
  });
  const applicable = 8 - counts["Não se aplica"];
  const pct = applicable > 0 ? Math.round(((counts["Consolidado"] + counts["Em exploração"] * 0.5) / applicable) * 100) : 100;

  const renderLayer = (layerName, label) => {
    const list = WORLDBUILDING_PILLARS.filter((p) => p.layer === layerName);
    return `
      <div class="radar-layer">
        <div class="radar-layer-label">${esc(label)}</div>
        <div class="radar-grid">
          ${list
            .map((p) => {
              const st = pillarsState[p.id]?.status || "Em aberto";
              const slug = pillarStatusSlug(st);
              const entryCount = activeWb.filter((e) => e.pillarId === p.id).length;
              const isSelected = state.wbPillarFilter === p.id;
              return `
                <div class="pillar-card status-${slug} ${isSelected ? "is-selected" : ""}">
                  <button type="button" class="pillar-card-main" data-action="filter-wb-pillar" data-pillar="${p.id}">
                    <div class="pillar-card-top">
                      <span class="pillar-num">${p.num}</span>
                      <span class="pillar-count">${entryCount} ${entryCount === 1 ? "ficha" : "fichas"}</span>
                    </div>
                    <h3>${esc(p.title)}</h3>
                    <p>${esc(p.summary)}</p>
                  </button>
                  <div class="pillar-card-foot">
                    <select class="pillar-status-select status-${slug}" data-pillar-status="${p.id}" aria-label="Status de ${esc(p.title)}">
                      ${PILLAR_STATUSES.map((opt) => `<option value="${opt}" ${st === opt ? "selected" : ""}>${opt}</option>`).join("")}
                    </select>
                    <button type="button" class="pillar-add-btn" data-action="new-wb-in-pillar" data-pillar="${p.id}" title="Nova ficha em ${esc(p.shortTitle)}">
                      + Ficha
                    </button>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  };

  return `
    <section class="radar-panel">
      <div class="radar-header">
        <div>
          <div class="eyebrow" style="margin-bottom:4px;">RADAR DE COBERTURA</div>
          <h2>Os 8 Pilares de Worldbuilding</h2>
        </div>
        <div class="radar-summary-pills">
          <span class="pillar-status-badge status-done">✓ Consolidados: ${counts["Consolidado"]}</span>
          <span class="pillar-status-badge status-exploring">◐ Em exploração: ${counts["Em exploração"]}</span>
          <span class="pillar-status-badge status-open">○ Em aberto: ${counts["Em aberto"]}</span>
          ${counts["Não se aplica"] ? `<span class="pillar-status-badge status-na">— N/A: ${counts["Não se aplica"]}</span>` : ""}
        </div>
      </div>
      <div class="progress radar-progress"><span style="width: ${pct}%"></span></div>
      ${renderLayer("Clássica", "Camada Clássica · Base do Mundo")}
      ${renderLayer("Jogo", "Camada Jogo · Dinâmica Jogável")}
    </section>
  `;
}

function renderWorldbuildingCard(proj, entry, idx, total, graph) {
  const pDef = getPillarDef(entry.pillarId);
  const firstAnswer = (entry.guidedAnswers || []).find((q) => (q.answer || "").trim());
  const blockExcerpt = (entry.blocks || []).map((b) => b.content).filter(Boolean).join(" ");
  const preview = firstAnswer ? `${firstAnswer.answer}` : blockExcerpt || "Abra a ficha para responder às perguntas-guia deste pilar.";
  const connCount = (graph.incomingMap.get(entry.id)?.length || 0) + (graph.outgoingMap.get(entry.id)?.length || 0);

  return `
    <article class="content-card wb-card">
      <div class="content-card-top">
        <span class="content-kind wb-pillar-tag">🌍 ${pDef.num}. ${esc(pDef.shortTitle)}</span>
        <button type="button" class="favorite-button ${entry.favorite ? "is-favorite" : ""}" data-action="toggle-entity-fav" data-kind="wb" data-id="${esc(entry.id)}" title="Favoritar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </button>
        <div class="order-actions">
          <button type="button" ${idx === 0 ? "disabled" : ""} data-action="move-entity" data-kind="wb" data-id="${esc(entry.id)}" data-dir="-1" title="Mover para cima">↑</button>
          <button type="button" ${idx === total - 1 ? "disabled" : ""} data-action="move-entity" data-kind="wb" data-id="${esc(entry.id)}" data-dir="1" title="Mover para baixo">↓</button>
        </div>
      </div>

      <button type="button" class="content-title" data-action="open-wb" data-id="${esc(entry.id)}">
        ${esc(entry.title)}
      </button>

      <p class="content-excerpt">${esc(preview.length > 210 ? preview.slice(0, 210) + "..." : preview)}</p>

      ${
        (entry.radarHooks || []).length > 0
          ? `<div class="hook-chips-mini">
              <small>Afeta:</small>
              ${entry.radarHooks.map((pid) => `<span>${getPillarDef(pid).num}. ${esc(getPillarDef(pid).shortTitle)}</span>`).join("")}
            </div>`
          : ""
      }

      <div class="content-tags">
        ${(entry.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}
        <span class="conn-count-chip">${connCount === 0 ? "⚠ Isolada" : `🔗 ${connCount} ${connCount === 1 ? "conexão" : "conexões"}`}</span>
      </div>

      <div class="entry-date">Atualizado em ${esc(entry.updatedAt || nowFormatted())}</div>

      <div class="entry-actions">
        <button type="button" class="plain" data-action="open-wb" data-id="${esc(entry.id)}">Abrir e editar</button>
        <button type="button" class="plain" data-action="archive-entity" data-kind="wb" data-id="${esc(entry.id)}">Arquivar</button>
        <button type="button" class="plain trash-action" data-action="trash-entity" data-kind="wb" data-id="${esc(entry.id)}">Lixeira</button>
      </div>
    </article>
  `;
}

function renderWorldbuildingEditor(proj, entry) {
  const pDef = getPillarDef(entry.pillarId);
  const guided = Array.isArray(entry.guidedAnswers) && entry.guidedAnswers.length > 0
    ? entry.guidedAnswers
    : createGuidedAnswersForPillar(entry.pillarId);
  entry.guidedAnswers = guided;
  if (!Array.isArray(entry.radarHooks)) entry.radarHooks = [...pDef.defaultNeighbors];

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">WORLDBUILDING · PILAR ${pDef.num} (${esc(pDef.layer.toUpperCase())})</div>
          <h1>${esc(pDef.title)}<span class="title-dot">.</span></h1>
          <p>${esc(pDef.summary)}</p>
        </div>
      </div>

      <div class="editor-layout">
        <div class="entry-editor">
          <div class="editor-top">
            <button type="button" class="plain" data-action="close-wb-editor">← Voltar ao Radar</button>
            <span>Salvo automaticamente · digite <code>[[</code> para citar fichas</span>
            <div class="editor-top-actions">
              <button type="button" class="outline small" data-action="open-mention-modal">[[ ]] Mencionar</button>
              <button type="button" class="primary small" data-action="save-wb-now">💾 Salvar</button>
            </div>
          </div>

          <div class="editor-meta-row">
            <label class="field" style="flex:2;">
              <span>Título da ficha</span>
              <input type="text" data-wb-field="title" value="${esc(entry.title)}" placeholder="Ex.: Rede de vielas do Morro da Neblina, Toque de recolher..." />
            </label>
            <label class="field" style="flex:1;">
              <span>Pilar do Radar</span>
              <select data-wb-pillar-change>
                ${WORLDBUILDING_PILLARS.map((p) => `<option value="${p.id}" ${entry.pillarId === p.id ? "selected" : ""}>${p.num}. ${esc(p.shortTitle)}</option>`).join("")}
              </select>
            </label>
          </div>

          <label class="field tags-field">
            <span>Etiquetas <small>Opcional · separadas por vírgula · até 12</small></span>
            <input type="text" data-wb-tags value="${esc((entry.tags || []).join(", "))}" placeholder="favela, chuva, facção, ponto-chave" />
          </label>

          <div class="guided-box wb-guided-box">
            <div class="guided-box-head">
              <div>
                <h3>Roteiro guiado · ${esc(pDef.shortTitle)}</h3>
                <p>Perguntas-guia do pilar para desenvolver o universo sem começar de uma tela em branco.</p>
              </div>
              <button type="button" class="outline small" data-action="refresh-wb-questions" title="Recarregar perguntas padrão deste pilar">↻ Perguntas do pilar</button>
            </div>

            <div class="guided-questions-list">
              ${guided
                .map(
                  (q, qIdx) => `
                <label class="field">
                  <span>${qIdx + 1}. ${esc(q.label)}</span>
                  <textarea data-wb-guided="${qIdx}" data-mentionable="wb" rows="3" placeholder="${esc(q.placeholder || "Escreva aqui... Use [[Nome]] para conectar com outra ficha.")}">${esc(q.answer || "")}</textarea>
                </label>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="radar-hooks-box">
            <h3>🧭 Ganchos do Radar (Pilares vizinhos afetados)</h3>
            <p>Marque quais outros pilares do esqueleto são impactados por esta decisão. Pilares em aberto ganham alerta na barra lateral.</p>
            <div class="hook-toggle-grid">
              ${WORLDBUILDING_PILLARS.filter((p) => p.id !== entry.pillarId)
                .map((p) => {
                  const active = (entry.radarHooks || []).includes(p.id);
                  const st = proj.worldbuilding.pillars[p.id]?.status || "Em aberto";
                  const isSuggested = pDef.defaultNeighbors.includes(p.id);
                  return `
                    <button type="button" class="hook-toggle ${active ? "is-active" : ""}" data-action="toggle-wb-hook" data-pillar="${p.id}">
                      <span>${active ? "✓" : "+"} ${p.num}. ${esc(p.shortTitle)}</span>
                      <small class="status-${pillarStatusSlug(st)}">${esc(st)}${isSuggested ? " · vizinho" : ""}</small>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>

          ${renderLinkedGalleryStrip(proj, entry)}

          <div class="editor-context-label">
            Anotações livres e blocos complementares
            <small>Adicione listas, títulos, links ou checklists de revisão.</small>
          </div>

          ${renderBlocksEditor(entry.blocks || [], "wb")}

          <div class="entry-comments">
            <h2>Conversa da dupla sobre esta ficha</h2>
            <p>Comentários ficam separados do conteúdo principal.</p>
            ${renderCommentsSection(entry.comments || [], "wb")}
          </div>
        </div>

        ${renderConnectionsSidebar(proj, "wb", entry)}
      </div>
    </main>
  `;
}

// ==================== ABA MECÂNICAS (SISTEMAS DO JOGO) ====================
function renderMechanicsTab(proj, activeMech) {
  ensureProjectSchema(proj);
  if (state.editingMechId) {
    const mech = proj.mechanics.find((m) => m.id === state.editingMechId);
    if (mech) return renderMechanicEditor(proj, mech);
    state.editingMechId = null;
  }

  const graph = computeProjectGraph(proj, false);
  const scopeCounts = {
    "Em estudo": activeMech.filter((m) => (m.scope || "Em estudo") === "Em estudo").length,
    "Protótipo funcional": activeMech.filter((m) => m.scope === "Protótipo funcional").length,
    "Para depois": activeMech.filter((m) => m.scope === "Para depois").length
  };

  const filtered = activeMech.filter((m) => {
    if (state.mechFavOnly && !m.favorite) return false;
    if (state.mechScopeFilter !== "all" && (m.scope || "Em estudo") !== state.mechScopeFilter) return false;
    if (state.mechSearch.trim()) {
      const q = state.mechSearch.toLowerCase();
      const hay = `${m.title} ${m.scope} ${getEntityTextCorpus("mech", m)} ${(m.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">SISTEMAS DO JOGO & CONTROLE DE ESCOPO</div>
          <h1>Mecânicas<span class="title-dot">.</span></h1>
          <p>Detalhem como cada sistema funciona na prática — ação do jogador, resposta, exceções e como testar no Unity.</p>
        </div>
        <button type="button" class="primary" data-action="new-mechanic">+ Nova mecânica</button>
      </div>

      <div class="scope-bar">
        <button type="button" class="scope-pill ${state.mechScopeFilter === "all" ? "selected" : ""}" data-action="filter-mech-scope" data-scope="all">
          Todas <span>${activeMech.length}</span>
        </button>
        ${MECHANIC_SCOPES.map(
          (sc) => `
          <button type="button" class="scope-pill scope-${mechScopeSlug(sc)} ${state.mechScopeFilter === sc ? "selected" : ""}" data-action="filter-mech-scope" data-scope="${sc}">
            ${esc(sc)} <span>${scopeCounts[sc]}</span>
          </button>
        `
        ).join("")}
      </div>

      <div class="content-filters">
        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="mech-search-input" placeholder="Buscar mecânica, ação, teste no Unity ou etiqueta..." value="${esc(state.mechSearch)}" />
        </label>

        <button type="button" class="outline ${state.mechFavOnly ? "is-favorite" : ""}" data-action="toggle-mech-fav-filter">
          ☆ Favoritos
        </button>
      </div>

      ${
        filtered.length === 0
          ? `<div class="hub-empty">
              <p><strong>Nenhuma mecânica cadastrada nesta visualização.</strong></p>
              <p>Cada ficha de mecânica já vem estruturada em 4 blocos objetivos + etiqueta de escopo.</p>
              <button type="button" class="outline" data-action="new-mechanic">+ Especificar primeira mecânica</button>
            </div>`
          : `<div class="content-grid mech-grid">
              ${filtered.map((m, idx) => renderMechanicCard(proj, m, idx, filtered.length, graph)).join("")}
            </div>`
      }
    </main>
  `;
}

function renderMechanicCard(proj, mech, idx, total, graph) {
  const scope = mech.scope || "Em estudo";
  const slug = mechScopeSlug(scope);
  const connCount = (graph.incomingMap.get(mech.id)?.length || 0) + (graph.outgoingMap.get(mech.id)?.length || 0);
  const filledBlocks = [mech.playerAction, mech.systemResponse, mech.exceptions, mech.unityTest].filter((x) => (x || "").trim()).length;

  return `
    <article class="content-card mech-card">
      <div class="content-card-top">
        <span class="scope-badge scope-${slug}">⚙ ${esc(scope)}</span>
        <button type="button" class="favorite-button ${mech.favorite ? "is-favorite" : ""}" data-action="toggle-entity-fav" data-kind="mech" data-id="${esc(mech.id)}" title="Favoritar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </button>
        <div class="order-actions">
          <button type="button" ${idx === 0 ? "disabled" : ""} data-action="move-entity" data-kind="mech" data-id="${esc(mech.id)}" data-dir="-1" title="Mover para cima">↑</button>
          <button type="button" ${idx === total - 1 ? "disabled" : ""} data-action="move-entity" data-kind="mech" data-id="${esc(mech.id)}" data-dir="1" title="Mover para baixo">↓</button>
        </div>
      </div>

      <button type="button" class="content-title" data-action="open-mech" data-id="${esc(mech.id)}">
        ${esc(mech.title)}
      </button>

      <div class="mech-card-preview">
        <div>
          <small>O QUE O JOGADOR FAZ</small>
          <p>${esc((mech.playerAction || "Ainda em aberto.").slice(0, 140))}</p>
        </div>
        <div>
          <small>TESTE NO UNITY (${filledBlocks}/4 blocos)</small>
          <p>${esc((mech.unityTest || "Defina o critério de teste no Unity.").slice(0, 120))}</p>
        </div>
      </div>

      <div class="content-tags">
        ${(mech.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}
        <span class="conn-count-chip">${connCount === 0 ? "⚠ Isolada" : `🔗 ${connCount} ${connCount === 1 ? "conexão" : "conexões"}`}</span>
      </div>

      <div class="entry-date">Atualizado em ${esc(mech.updatedAt || nowFormatted())}</div>

      <div class="entry-actions">
        <button type="button" class="plain" data-action="open-mech" data-id="${esc(mech.id)}">Abrir e editar</button>
        <button type="button" class="plain" data-action="archive-entity" data-kind="mech" data-id="${esc(mech.id)}">Arquivar</button>
        <button type="button" class="plain trash-action" data-action="trash-entity" data-kind="mech" data-id="${esc(mech.id)}">Lixeira</button>
      </div>
    </article>
  `;
}

function renderMechanicEditor(proj, mech) {
  const scope = mech.scope || "Em estudo";
  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">SISTEMAS DO JOGO</div>
          <h1>Ficha de Mecânica<span class="title-dot">.</span></h1>
          <p>Transforme ideias soltas em comportamento claro, limites bem definidos e teste objetivo no Unity.</p>
        </div>
      </div>

      <div class="editor-layout">
        <div class="entry-editor">
          <div class="editor-top">
            <button type="button" class="plain" data-action="close-mech-editor">← Voltar às mecânicas</button>
            <span>Salvo automaticamente · digite <code>[[</code> para citar fichas</span>
            <div class="editor-top-actions">
              <button type="button" class="outline small" data-action="open-mention-modal">[[ ]] Mencionar</button>
              <button type="button" class="primary small" data-action="save-mech-now">💾 Salvar</button>
            </div>
          </div>

          <label class="field">
            <span>Nome da mecânica / sistema</span>
            <input type="text" data-mech-field="title" value="${esc(mech.title)}" placeholder="Ex.: Comando de farejar do cão, Furtividade sob chuva, Ruído ao correr..." />
          </label>

          <div class="scope-selector-row">
            <span>Etiqueta de escopo:</span>
            <div class="scope-buttons">
              ${MECHANIC_SCOPES.map(
                (sc) => `
                <button type="button" class="scope-choice scope-${mechScopeSlug(sc)} ${scope === sc ? "is-selected" : ""}" data-action="set-mech-scope" data-scope="${sc}">
                  ${scope === sc ? "✓ " : ""}${esc(sc)}
                </button>
              `
              ).join("")}
            </div>
          </div>

          <label class="field tags-field">
            <span>Etiquetas <small>Opcional · separadas por vírgula · até 12</small></span>
            <input type="text" data-mech-tags value="${esc((mech.tags || []).join(", "))}" placeholder="cão, furtividade, IA, input, áudio" />
          </label>

          <div class="guided-box mech-guided-box">
            <div class="guided-box-head">
              <div>
                <h3>Especificação em 4 blocos objetivos</h3>
                <p>Preencha de forma direta para facilitar a implementação e a validação em dupla.</p>
              </div>
            </div>

            <div class="mech-four-blocks">
              <label class="field mech-block-card">
                <span class="mech-step-label"><strong>01</strong> O que o jogador faz</span>
                <textarea data-mech-field="playerAction" data-mentionable="mech" rows="3" placeholder="Qual botão/input, ação ou condição o jogador executa? Ex.: Segura Q e aponta um ponto no chão para mandar o cão investigar.">${esc(mech.playerAction || "")}</textarea>
              </label>

              <label class="field mech-block-card">
                <span class="mech-step-label"><strong>02</strong> Como o sistema responde</span>
                <textarea data-mech-field="systemResponse" data-mentionable="mech" rows="3" placeholder="Feedback visual, sonoro, mudança de estado, animação ou reação dos inimigos/NPCs...">${esc(mech.systemResponse || "")}</textarea>
              </label>

              <label class="field mech-block-card">
                <span class="mech-step-label"><strong>03</strong> Exceções e limites</span>
                <textarea data-mech-field="exceptions" data-mentionable="mech" rows="3" placeholder="Cooldown, alcance máximo, o que acontece se o caminho estiver bloqueado, se o cão estiver longe ou em combate...">${esc(mech.exceptions || "")}</textarea>
              </label>

              <label class="field mech-block-card">
                <span class="mech-step-label"><strong>04</strong> Como testar no Unity</span>
                <textarea data-mech-field="unityTest" data-mentionable="mech" rows="3" placeholder="Cena mínima na pasta Laboratorio, passo a passo do teste e critério claro para considerar funcionando...">${esc(mech.unityTest || "")}</textarea>
              </label>
            </div>
          </div>

          ${renderLinkedGalleryStrip(proj, mech)}

          <div class="editor-context-label">
            Notas técnicas e checklists extras
            <small>Use blocos adicionais se quiser anotar parâmetros, scripts C# ou tarefas de protótipo.</small>
          </div>

          ${renderBlocksEditor(mech.blocks || [], "mech")}

          <div class="entry-comments">
            <h2>Conversa da dupla sobre esta mecânica</h2>
            <p>Comentários ficam separados do conteúdo principal.</p>
            ${renderCommentsSection(mech.comments || [], "mech")}
          </div>
        </div>

        ${renderConnectionsSidebar(proj, "mech", mech)}
      </div>
    </main>
  `;
}

// ==================== ABA GALERIA VISUAL (MOODBOARD) ====================
function renderGalleryTab(proj, activeGallery) {
  ensureProjectSchema(proj);
  if (state.editingGalleryId) {
    const item = proj.gallery.find((g) => g.id === state.editingGalleryId);
    if (item) return renderGalleryEditor(proj, item);
    state.editingGalleryId = null;
  }

  const graph = computeProjectGraph(proj, false);
  const filtered = activeGallery.filter((g) => {
    if (state.galleryFavOnly && !g.favorite) return false;
    if (state.galleryCategoryFilter !== "all" && (g.category || "Cenários") !== state.galleryCategoryFilter) return false;
    if (state.gallerySearch.trim()) {
      const q = state.gallerySearch.toLowerCase();
      const hay = `${g.title} ${g.category} ${g.caption} ${(g.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">MOODBOARD COMPARTILHADO</div>
          <h1>Galeria Visual<span class="title-dot">.</span></h1>
          <p>Referências visuais de cenários, personagens, atmosfera e interface — usando links diretos de imagens (Pinterest, Discord, GitHub) sem pesar o banco gratuito.</p>
        </div>
        <button type="button" class="primary" data-action="new-gallery-item">+ Nova imagem</button>
      </div>

      <div class="scope-bar">
        <button type="button" class="scope-pill ${state.galleryCategoryFilter === "all" ? "selected" : ""}" data-action="filter-gallery-cat" data-cat="all">
          Todas <span>${activeGallery.length}</span>
        </button>
        ${GALLERY_CATEGORIES.map((cat) => {
          const count = activeGallery.filter((g) => (g.category || "Cenários") === cat).length;
          return `
            <button type="button" class="scope-pill ${state.galleryCategoryFilter === cat ? "selected" : ""}" data-action="filter-gallery-cat" data-cat="${cat}">
              ${esc(cat)} <span>${count}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="content-filters">
        <label class="project-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="gallery-search-input" placeholder="Buscar título, legenda ou etiqueta..." value="${esc(state.gallerySearch)}" />
        </label>

        <button type="button" class="outline ${state.galleryFavOnly ? "is-favorite" : ""}" data-action="toggle-gallery-fav-filter">
          ☆ Favoritos
        </button>
      </div>

      ${
        filtered.length === 0
          ? `<div class="hub-empty">
              <p><strong>Nenhuma imagem cadastrada na Galeria Visual ainda.</strong></p>
              <p>Cole links diretos de imagens do Pinterest, Discord ou GitHub e vincule diretamente a fichas de Worldbuilding ou Mecânicas.</p>
              <button type="button" class="outline" data-action="new-gallery-item">+ Adicionar primeira imagem</button>
            </div>`
          : `<div class="gallery-grid">
              ${filtered.map((item, idx) => renderGalleryCard(proj, item, idx, filtered.length, graph)).join("")}
            </div>`
      }
    </main>
  `;
}

function renderGalleryCard(proj, item, idx, total, graph) {
  const linked = [
    ...(graph.outgoingMap.get(item.id) || []).map((x) => x.entity),
    ...(graph.incomingMap.get(item.id) || []).map((x) => x.entity)
  ].filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i);

  return `
    <article class="content-card gallery-card">
      <button type="button" class="gallery-preview-btn" data-action="open-gallery" data-id="${esc(item.id)}">
        ${
          item.imageUrl
            ? `<img src="${esc(item.imageUrl)}" alt="${esc(item.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
               <div class="img-fallback" style="display:none;">🖼 Não foi possível carregar a imagem<small>Verifique se é um link direto (.jpg/.png/.webp)</small></div>`
            : `<div class="img-fallback">🖼 Sem link de imagem ainda<small>Clique para colar a URL</small></div>`
        }
        <span class="gallery-cat-badge">${esc(item.category || "Cenários")}</span>
      </button>

      <div class="gallery-card-body">
        <div class="content-card-top">
          <button type="button" class="content-title gallery-card-title" data-action="open-gallery" data-id="${esc(item.id)}">
            ${esc(item.title)}
          </button>
          <button type="button" class="favorite-button ${item.favorite ? "is-favorite" : ""}" data-action="toggle-entity-fav" data-kind="gallery" data-id="${esc(item.id)}" title="Favoritar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          </button>
        </div>

        <p class="content-excerpt">${esc((item.caption || "Sem legenda ainda.").slice(0, 160))}</p>

        ${
          linked.length > 0
            ? `<div class="gallery-linked-chips">
                ${linked
                  .slice(0, 3)
                  .map((ent) => {
                    const meta = ENTITY_META[ent.kind] || ENTITY_META.idea;
                    return `<button type="button" class="mini-jump-chip" data-action="jump-item" data-kind="${ent.kind}" data-id="${esc(ent.id)}">${meta.icon} ${esc(ent.title)}</button>`;
                  })
                  .join("")}
                ${linked.length > 3 ? `<span class="muted">+${linked.length - 3}</span>` : ""}
              </div>`
            : ""
        }

        <div class="entry-actions">
          <button type="button" class="plain" data-action="open-gallery" data-id="${esc(item.id)}">Abrir</button>
          ${item.imageUrl ? `<a class="plain" href="${esc(item.imageUrl)}" target="_blank" rel="noopener noreferrer">Imagem ↗</a>` : ""}
          <button type="button" class="plain" data-action="archive-entity" data-kind="gallery" data-id="${esc(item.id)}">Arquivar</button>
          <button type="button" class="plain trash-action" data-action="trash-entity" data-kind="gallery" data-id="${esc(item.id)}">Lixeira</button>
        </div>
      </div>
    </article>
  `;
}

function renderGalleryEditor(proj, item) {
  const wbAndMech = [
    ...proj.worldbuilding.entries.filter((w) => w.status !== "trash").map((w) => ({ id: w.id, kind: "wb", label: `🌍 ${w.title} (${getPillarDef(w.pillarId).shortTitle})` })),
    ...proj.mechanics.filter((m) => m.status !== "trash").map((m) => ({ id: m.id, kind: "mech", label: `⚙ ${m.title} (${m.scope || "Em estudo"})` }))
  ];

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">GALERIA VISUAL · MOODBOARD</div>
          <h1>Referência Visual<span class="title-dot">.</span></h1>
          <p>Guarde o link direto da imagem, escreva o que observar nela e vincule às fichas do projeto.</p>
        </div>
      </div>

      <div class="editor-layout">
        <div class="entry-editor">
          <div class="editor-top">
            <button type="button" class="plain" data-action="close-gallery-editor">← Voltar à galeria</button>
            <span>Salvo automaticamente</span>
            <div class="editor-top-actions">
              <button type="button" class="outline small" data-action="open-mention-modal">[[ ]] Mencionar</button>
              <button type="button" class="primary small" data-action="save-gallery-now">💾 Salvar</button>
            </div>
          </div>

          <div class="gallery-live-preview" id="gallery-live-preview">
            ${
              item.imageUrl
                ? `<img src="${esc(item.imageUrl)}" alt="${esc(item.title)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
                   <div class="img-fallback" style="display:none;">🖼 Prévia indisponível para esta URL<small>Use o link direto da imagem (botão direito → Copiar endereço da imagem)</small></div>`
                : `<div class="img-fallback">🖼 Cole o link direto da imagem abaixo para visualizar aqui</div>`
            }
          </div>

          <div class="editor-meta-row">
            <label class="field" style="flex:2;">
              <span>Título da imagem</span>
              <input type="text" data-gallery-field="title" value="${esc(item.title)}" placeholder="Ex.: Iluminação noturna da viela, Silhueta do cão tático..." />
            </label>
            <label class="field" style="flex:1;">
              <span>Categoria</span>
              <select data-gallery-field="category">
                ${GALLERY_CATEGORIES.map((c) => `<option value="${c}" ${(item.category || "Cenários") === c ? "selected" : ""}>${c}</option>`).join("")}
              </select>
            </label>
          </div>

          <div class="gallery-fields-box">
            <label class="field">
              <span>Link direto da imagem (URL) <small>Pinterest, Discord, GitHub, Imgur...</small></span>
              <input type="url" data-gallery-field="imageUrl" value="${esc(item.imageUrl || "")}" placeholder="https://i.pinimg.com/... ou https://raw.githubusercontent.com/..." />
            </label>

            <label class="field">
              <span>Link da página de origem <small>Opcional</small></span>
              <input type="url" data-gallery-field="sourceUrl" value="${esc(item.sourceUrl || "")}" placeholder="https://pinterest.com/pin/..." />
            </label>

            <label class="field">
              <span>Legenda e o que queremos aproveitar</span>
              <textarea data-gallery-field="caption" data-mentionable="gallery" rows="4" placeholder="O que observar nesta imagem? Paleta de cores, enquadramento isométrico, luz, textura... Use [[Nome]] para citar fichas.">${esc(item.caption || "")}</textarea>
            </label>
          </div>

          <label class="field tags-field">
            <span>Etiquetas <small>Opcional · separadas por vírgula · até 12</small></span>
            <input type="text" data-gallery-tags value="${esc((item.tags || []).join(", "))}" placeholder="iluminação, isométrico, chuva, personagem" />
          </label>

          <div class="gallery-quick-link-box">
            <h3>Vincular diretamente a Worldbuilding ou Mecânica</h3>
            <p>A imagem aparecerá automaticamente dentro das fichas selecionadas abaixo.</p>
            ${
              wbAndMech.length === 0
                ? `<p class="muted">Crie fichas em Worldbuilding ou Mecânicas para vincular esta imagem diretamente.</p>`
                : `<div class="relation-picker">
                    ${wbAndMech
                      .map(
                        (t) => `
                      <label>
                        <input type="checkbox" data-entity-conn="${esc(t.id)}" data-conn-owner="gallery" ${(item.connections || []).includes(t.id) ? "checked" : ""} />
                        <div><strong>${esc(t.label)}</strong></div>
                      </label>
                    `
                      )
                      .join("")}
                  </div>`
            }
          </div>

          <div class="entry-comments">
            <h2>Conversa sobre esta referência visual</h2>
            <p>Comentários ficam separados do conteúdo principal.</p>
            ${renderCommentsSection(item.comments || [], "gallery")}
          </div>
        </div>

        ${renderConnectionsSidebar(proj, "gallery", item)}
      </div>
    </main>
  `;
}

// ==================== MAPA VISUAL DE RELAÇÕES SOB DEMANDA ====================
const graphDragPositions = new Map();

function computeGraphLayout(nodes, edges, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const kindOrder = ["wb", "mech", "gallery", "ref", "idea"];
  const pos = new Map();

  // Seed positions gently grouped by category on a ring
  nodes.forEach((n, idx) => {
    const saved = graphDragPositions.get(n.id);
    if (saved) {
      pos.set(n.id, { x: saved.x, y: saved.y, vx: 0, vy: 0, pinned: true });
      return;
    }
    const kIdx = Math.max(0, kindOrder.indexOf(n.kind));
    const baseAngle = (kIdx / kindOrder.length) * Math.PI * 2 - Math.PI / 2;
    const jitterAngle = baseAngle + ((idx % 7) - 3) * 0.24;
    const radius = 140 + (idx % 3) * 58;
    pos.set(n.id, {
      x: cx + Math.cos(jitterAngle) * radius,
      y: cy + Math.sin(jitterAngle) * radius,
      vx: 0,
      vy: 0,
      pinned: false
    });
  });

  // Deterministic lightweight force-directed relaxation
  const iterations = Math.min(130, 40 + nodes.length * 4);
  for (let iter = 0; iter < iterations; iter++) {
    // Repulsion between all pairs
    for (let i = 0; i < nodes.length; i++) {
      const a = pos.get(nodes[i].id);
      for (let j = i + 1; j < nodes.length; j++) {
        const b = pos.get(nodes[j].id);
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const distSq = dx * dx + dy * dy + 0.01;
        const dist = Math.sqrt(distSq);
        const force = 5200 / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (!a.pinned) { a.vx -= fx; a.vy -= fy; }
        if (!b.pinned) { b.vx += fx; b.vy += fy; }
      }
    }

    // Spring attraction along edges
    edges.forEach((e) => {
      const a = pos.get(e.source);
      const b = pos.get(e.target);
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetLen = 135;
      const force = (dist - targetLen) * 0.038;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      if (!a.pinned) { a.vx += fx; a.vy += fy; }
      if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
    });

    // Gentle gravity toward center + damping + bounds clamp
    nodes.forEach((n) => {
      const p = pos.get(n.id);
      if (p.pinned) return;
      p.vx += (cx - p.x) * 0.012;
      p.vy += (cy - p.y) * 0.012;
      p.vx *= 0.78;
      p.vy *= 0.78;
      p.x = Math.max(72, Math.min(width - 72, p.x + p.vx));
      p.y = Math.max(54, Math.min(height - 54, p.y + p.vy));
    });
  }

  return pos;
}

function renderGraphTab(proj) {
  ensureProjectSchema(proj);
  const fullGraph = computeProjectGraph(proj, false);
  const q = state.graphSearch.trim().toLowerCase();

  let visibleNodes = fullGraph.nodes.filter((n) => {
    if (state.graphFilter !== "all" && n.kind !== state.graphFilter) return false;
    if (state.graphIsolatedOnly && !fullGraph.isolatedIds.has(n.id)) return false;
    if (q && !`${n.title} ${n.subtitle} ${(n.tags || []).join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  });

  // If a node is selected, ensure it and its immediate neighbors remain visible unless isolated-only excludes it
  if (state.graphSelectedId && fullGraph.byId.has(state.graphSelectedId) && !state.graphIsolatedOnly) {
    const sel = fullGraph.byId.get(state.graphSelectedId);
    const ids = new Set(visibleNodes.map((n) => n.id));
    if (!ids.has(sel.id)) {
      visibleNodes.push(sel);
      ids.add(sel.id);
    }
    if (state.graphFilter === "all" && !q) {
      (fullGraph.incomingMap.get(sel.id) || []).forEach((x) => { if (!ids.has(x.entity.id)) { visibleNodes.push(x.entity); ids.add(x.entity.id); } });
      (fullGraph.outgoingMap.get(sel.id) || []).forEach((x) => { if (!ids.has(x.entity.id)) { visibleNodes.push(x.entity); ids.add(x.entity.id); } });
    }
  }

  const visibleIdSet = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = fullGraph.edges.filter((e) => visibleIdSet.has(e.source) && visibleIdSet.has(e.target));

  const W = 900;
  const H = 540;
  const positions = computeGraphLayout(visibleNodes, visibleEdges, W, H);

  const selectedNode = state.graphSelectedId ? fullGraph.byId.get(state.graphSelectedId) || null : null;
  const neighborIds = new Set();
  if (selectedNode) {
    neighborIds.add(selectedNode.id);
    (fullGraph.incomingMap.get(selectedNode.id) || []).forEach((x) => neighborIds.add(x.entity.id));
    (fullGraph.outgoingMap.get(selectedNode.id) || []).forEach((x) => neighborIds.add(x.entity.id));
  }

  const isolatedList = fullGraph.nodes.filter((n) => fullGraph.isolatedIds.has(n.id));

  return `
    <main class="content-main content-main-wide">
      <div class="content-heading">
        <div>
          <div class="eyebrow">CONEXÕES E REDE · SOB DEMANDA</div>
          <h1>Mapa Visual de Relações<span class="title-dot">.</span></h1>
          <p>Visualize causa e consequência entre Worldbuilding, Mecânicas, Galeria, Referências e Ideias — e descubra fichas isoladas.</p>
        </div>
        <div class="graph-head-stats">
          <span><strong>${fullGraph.nodes.length}</strong> fichas</span>
          <span><strong>${fullGraph.edges.length}</strong> conexões</span>
          <span class="${isolatedList.length > 0 ? "stat-warn" : ""}"><strong>${isolatedList.length}</strong> isoladas</span>
        </div>
      </div>

      <div class="graph-controls">
        <div class="scope-bar" style="margin:0;">
          <button type="button" class="scope-pill ${state.graphFilter === "all" ? "selected" : ""}" data-action="graph-filter" data-kind="all">Todos</button>
          ${Object.entries(ENTITY_META)
            .map(
              ([k, meta]) => `
            <button type="button" class="scope-pill ${state.graphFilter === k ? "selected" : ""}" data-action="graph-filter" data-kind="${k}">
              <span class="legend-dot" style="background:${meta.color}"></span> ${meta.short}
            </button>
          `
            )
            .join("")}
        </div>

        <div class="graph-controls-right">
          <button type="button" class="outline small ${state.graphIsolatedOnly ? "is-warn-active" : ""}" data-action="toggle-graph-isolated">
            ⚠ Fichas isoladas (${isolatedList.length})
          </button>
          <select id="graph-focus-select" aria-label="Focar em uma ficha">
            <option value="">Focar em uma ficha...</option>
            ${fullGraph.nodes
              .map(
                (n) =>
                  `<option value="${esc(n.id)}" ${state.graphSelectedId === n.id ? "selected" : ""}>${ENTITY_META[n.kind].icon} ${esc(n.title)}</option>`
              )
              .join("")}
          </select>
          <button type="button" class="plain" data-action="reset-graph-layout" title="Reorganizar nós">↻ Reorganizar</button>
        </div>
      </div>

      <div class="graph-workspace">
        <div class="graph-canvas-wrap">
          ${
            visibleNodes.length === 0
              ? `<div class="hub-empty" style="margin:40px;">
                  <p><strong>Nenhuma ficha para exibir neste filtro.</strong></p>
                  <button type="button" class="outline" data-action="graph-filter" data-kind="all">Mostrar todas as fichas</button>
                </div>`
              : `<svg id="relations-graph-svg" class="graph-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa visual de relações">
                  <defs>
                    <marker id="arrow-default" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#b7c2d9" />
                    </marker>
                    <marker id="arrow-out" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#566acf" />
                    </marker>
                    <marker id="arrow-in" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#2f857a" />
                    </marker>
                  </defs>

                  <g class="graph-edges">
                    ${visibleEdges
                      .map((e) => {
                        const a = positions.get(e.source);
                        const b = positions.get(e.target);
                        if (!a || !b) return "";
                        const isOut = selectedNode && e.source === selectedNode.id;
                        const isIn = selectedNode && e.target === selectedNode.id;
                        const dimmed = selectedNode && !isOut && !isIn;
                        const stroke = isOut ? "#566acf" : isIn ? "#2f857a" : "#cbd3e3";
                        const marker = isOut ? "url(#arrow-out)" : isIn ? "url(#arrow-in)" : "url(#arrow-default)";
                        return `<line class="graph-edge ${dimmed ? "is-dimmed" : ""}" data-src="${esc(e.source)}" data-dst="${esc(e.target)}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${stroke}" stroke-width="${isOut || isIn ? 2.4 : 1.5}" ${e.via === "mention" ? 'stroke-dasharray="5 3"' : ""} marker-end="${marker}" />`;
                      })
                      .join("")}
                  </g>

                  <g class="graph-nodes">
                    ${visibleNodes
                      .map((n) => {
                        const p = positions.get(n.id);
                        const meta = ENTITY_META[n.kind] || ENTITY_META.idea;
                        const deg = (fullGraph.incomingMap.get(n.id)?.length || 0) + (fullGraph.outgoingMap.get(n.id)?.length || 0);
                        const r = Math.min(22, 12 + deg * 1.8);
                        const isSel = selectedNode && selectedNode.id === n.id;
                        const isIso = fullGraph.isolatedIds.has(n.id);
                        const dimmed = selectedNode && !neighborIds.has(n.id);
                        const shortLabel = n.title.length > 24 ? n.title.slice(0, 23) + "…" : n.title;
                        return `
                          <g class="graph-node ${isSel ? "is-selected" : ""} ${dimmed ? "is-dimmed" : ""}" data-graph-node="${esc(n.id)}" data-graph-kind="${n.kind}" transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
                            ${isIso ? `<circle r="${r + 6}" fill="none" stroke="#e09a3e" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.85" />` : ""}
                            ${isSel ? `<circle r="${r + 7}" fill="${meta.color}" opacity="0.18" />` : ""}
                            <circle r="${r}" fill="${meta.color}" stroke="#ffffff" stroke-width="2.5" />
                            <text y="${r + 15}" text-anchor="middle" class="graph-node-label">${esc(shortLabel)}</text>
                          </g>
                        `;
                      })
                      .join("")}
                  </g>
                </svg>`
          }
          <div class="graph-legend">
            <span>Clique num nó para destacar conexões · Arraste para mover · Duplo clique abre a ficha</span>
            <span><i class="legend-iso-ring"></i> Contorno tracejado = ficha isolada · Linha tracejada = menção <code>[[...]]</code></span>
          </div>
        </div>

        <aside class="graph-inspector">
          ${
            selectedNode
              ? (() => {
                  const meta = ENTITY_META[selectedNode.kind] || ENTITY_META.idea;
                  const inc = fullGraph.incomingMap.get(selectedNode.id) || [];
                  const out = fullGraph.outgoingMap.get(selectedNode.id) || [];
                  return `
                    <div class="graph-inspector-head">
                      <span class="content-kind" style="color:${meta.color};font-weight:700;">${meta.icon} ${esc(meta.label)} · ${esc(selectedNode.subtitle)}</span>
                      <button type="button" class="plain" data-action="graph-clear-select">Limpar</button>
                    </div>
                    <h3>${esc(selectedNode.title)}</h3>
                    <div class="graph-inspector-actions">
                      <button type="button" class="primary small" data-action="jump-item" data-kind="${selectedNode.kind}" data-id="${esc(selectedNode.id)}">
                        Abrir ficha ↗
                      </button>
                    </div>

                    <div class="conn-group">
                      <div class="conn-group-title"><span>↙ Alimentada por</span><strong>${inc.length}</strong></div>
                      ${
                        inc.length === 0
                          ? `<p class="conn-empty">Nenhuma ficha aponta para esta.</p>`
                          : `<div class="conn-list">
                              ${inc
                                .map(
                                  (x) => `
                                <button type="button" class="conn-pill" data-action="graph-select-node" data-id="${esc(x.entity.id)}" style="--pill-color:${ENTITY_META[x.entity.kind].color};--pill-bg:${ENTITY_META[x.entity.kind].bg};">
                                  <span class="conn-dot"></span>
                                  <span class="conn-text"><strong>${esc(x.entity.title)}</strong><small>${ENTITY_META[x.entity.kind].icon} ${esc(x.entity.subtitle)}</small></span>
                                </button>
                              `
                                )
                                .join("")}
                            </div>`
                      }
                    </div>

                    <div class="conn-group">
                      <div class="conn-group-title"><span>↗ Afeta / conecta</span><strong>${out.length}</strong></div>
                      ${
                        out.length === 0
                          ? `<p class="conn-empty">Não aponta para nenhuma ficha ainda.</p>`
                          : `<div class="conn-list">
                              ${out
                                .map(
                                  (x) => `
                                <button type="button" class="conn-pill" data-action="graph-select-node" data-id="${esc(x.entity.id)}" style="--pill-color:${ENTITY_META[x.entity.kind].color};--pill-bg:${ENTITY_META[x.entity.kind].bg};">
                                  <span class="conn-dot"></span>
                                  <span class="conn-text"><strong>${esc(x.entity.title)}</strong><small>${ENTITY_META[x.entity.kind].icon} ${esc(x.entity.subtitle)}</small></span>
                                </button>
                              `
                                )
                                .join("")}
                            </div>`
                      }
                    </div>
                  `;
                })()
              : `
                <div class="eyebrow" style="margin-bottom:6px;">DIAGNÓSTICO DA REDE</div>
                <h3>Fichas isoladas (${isolatedList.length})</h3>
                <p class="muted" style="line-height:1.6;margin-bottom:14px;">Fichas sem nenhuma conexão de entrada ou saída. Clique para abrir e ligá-las ao resto do universo ou às mecânicas.</p>
                ${
                  isolatedList.length === 0
                    ? `<p class="conn-empty">Excelente! Todas as fichas ativas estão conectadas na rede.</p>`
                    : `<div class="conn-list">
                        ${isolatedList
                          .map((n) => {
                            const meta = ENTITY_META[n.kind] || ENTITY_META.idea;
                            return `
                              <button type="button" class="conn-pill" data-action="jump-item" data-kind="${n.kind}" data-id="${esc(n.id)}" style="--pill-color:${meta.color};--pill-bg:${meta.bg};">
                                <span class="conn-dot"></span>
                                <span class="conn-text"><strong>${esc(n.title)}</strong><small>${meta.icon} ${esc(n.subtitle)}</small></span>
                                <span class="conn-arrow">↗</span>
                              </button>
                            `;
                          })
                          .join("")}
                      </div>`
                }
              `
          }
        </aside>
      </div>
    </main>
  `;
}

// ==================== MODAIS RÁPIDOS (WORLDBUILDING & MENÇÕES [[...]]) ====================
function createWorldbuildingEntry(proj, pillarId, initialTitle = "", linkFromId = null) {
  ensureProjectSchema(proj);
  const pDef = getPillarDef(pillarId);
  const newWb = {
    id: uid("wb"),
    pillarId: pDef.id,
    title: initialTitle || `Nova ficha · ${pDef.shortTitle}`,
    tags: [pDef.shortTitle.toLowerCase()],
    guidedAnswers: createGuidedAnswersForPillar(pDef.id),
    radarHooks: [...pDef.defaultNeighbors],
    blocks: [],
    connections: linkFromId ? [linkFromId] : [],
    comments: [],
    favorite: false,
    status: "active",
    updatedAt: nowFormatted()
  };
  proj.worldbuilding.entries.unshift(newWb);
  if (proj.worldbuilding.pillars[pDef.id]?.status === "Em aberto") {
    proj.worldbuilding.pillars[pDef.id].status = "Em exploração";
  }
  return newWb;
}

function openNewWbModal(proj) {
  const modalRoot = document.getElementById("modal-root");
  const defaultPillar = state.wbPillarFilter !== "all" ? state.wbPillarFilter : "p1";
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="project-modal">
        <button type="button" class="modal-close" data-action="close-modal" aria-label="Fechar">✕</button>
        <div class="eyebrow">FICHA GUIADA DE WORLDBUILDING</div>
        <h2>Escolher pilar do esqueleto</h2>
        <p class="muted">Cada pilar carrega perguntas-guia e ganchos vizinhos próprios para começar com clareza.</p>

        <form id="new-wb-modal-form">
          <label class="field">
            <span>Pilar</span>
            <select name="pillarId" required>
              ${WORLDBUILDING_PILLARS.map(
                (p) =>
                  `<option value="${p.id}" ${defaultPillar === p.id ? "selected" : ""}>${p.num}. ${esc(p.title)} (${esc(p.layer)})</option>`
              ).join("")}
            </select>
          </label>
          <label class="field">
            <span>Título inicial <small>Opcional</small></span>
            <input type="text" name="title" placeholder="Ex.: Beco da Caixa d'Água, Milícia do Morro..." autofocus />
          </label>
          <div class="modal-actions">
            <button type="button" class="plain" data-action="close-modal">Cancelar</button>
            <button type="submit" class="primary">Criar ficha guiada</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById("new-wb-modal-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const pillarId = String(fd.get("pillarId") || "p1");
    const title = String(fd.get("title") || "").trim();
    const entry = createWorldbuildingEntry(proj, pillarId, title);
    closeModal();
    clearActiveEditors();
    state.projectTab = "worldbuilding";
    state.editingWbId = entry.id;
    scheduleSave(true);
    render();
    showToast("Ficha guiada de Worldbuilding criada.");
  });
}

function createEntityQuickByKind(proj, kind, title, sourceEntity = null) {
  ensureProjectSchema(proj);
  let created = null;
  if (kind === "wb") {
    created = createWorldbuildingEntry(proj, "p1", title);
  } else if (kind === "mech") {
    created = {
      id: uid("mech"),
      title,
      scope: "Em estudo",
      tags: [],
      playerAction: "",
      systemResponse: "",
      exceptions: "",
      unityTest: "",
      blocks: [],
      connections: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.mechanics.unshift(created);
  } else if (kind === "gallery") {
    created = {
      id: uid("img"),
      title,
      category: "Cenários",
      imageUrl: "",
      sourceUrl: "",
      caption: "",
      tags: [],
      connections: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.gallery.unshift(created);
  } else if (kind === "ref") {
    created = {
      id: uid("ref"),
      title,
      type: "Jogo",
      tags: [],
      link: "",
      attention: "",
      contribution: "",
      excerpt: "",
      connections: [],
      blocks: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.references.unshift(created);
  } else {
    created = {
      id: uid("idea"),
      title,
      tags: ["em exploração"],
      blocks: [{ id: uid("blk"), type: "text", content: "", url: "", checked: false }],
      questions: "",
      connections: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.ideas.unshift(created);
  }

  if (sourceEntity && created) {
    sourceEntity.connections = sourceEntity.connections || [];
    if (!sourceEntity.connections.includes(created.id)) {
      sourceEntity.connections.push(created.id);
      sourceEntity.updatedAt = nowFormatted();
    }
  }
  return created;
}

function openCreateFromMentionModal(proj, title, sourceKind, sourceId, openAfter = false) {
  const modalRoot = document.getElementById("modal-root");
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="project-modal">
        <button type="button" class="modal-close" data-action="close-modal" aria-label="Fechar">✕</button>
        <div class="eyebrow">VÍNCULO RÁPIDO [[...]]</div>
        <h2>Criar ficha conectada</h2>
        <p class="muted">A ficha <strong>"${esc(title)}"</strong> será criada e vinculada sem perder seu texto atual.</p>

        <form id="create-mention-form">
          <label class="field">
            <span>Título da nova ficha</span>
            <input type="text" name="title" value="${esc(title)}" required />
          </label>
          <label class="field">
            <span>Em qual área criar?</span>
            <select name="kind">
              <option value="wb">🌍 Worldbuilding (Ficha guiada)</option>
              <option value="mech">⚙ Mecânica (4 blocos)</option>
              <option value="idea">💡 Ideia</option>
              <option value="ref">📄 Referência</option>
              <option value="gallery">🖼 Galeria Visual</option>
            </select>
          </label>
          <label class="field">
            <span style="display:flex;align-items:center;gap:8px;font-weight:500;">
              <input type="checkbox" name="openNow" style="width:16px;height:16px;" ${openAfter ? "checked" : ""} />
              Abrir a nova ficha imediatamente após criar
            </span>
          </label>
          <div class="modal-actions">
            <button type="button" class="plain" data-action="close-modal">Cancelar</button>
            <button type="submit" class="primary">Criar e conectar</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById("create-mention-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const finalTitle = String(fd.get("title") || "").trim();
    const kind = String(fd.get("kind") || "wb");
    const openNow = fd.get("openNow") === "on";
    if (!finalTitle) return;
    const sourceEntity = sourceKind && sourceId ? getEntityCollection(proj, sourceKind).find((x) => x.id === sourceId) : null;
    const created = createEntityQuickByKind(proj, kind, finalTitle, sourceEntity);
    closeModal();
    scheduleSave(true);
    if (openNow && created) {
      openEntity(kind, created.id);
    } else {
      render();
    }
    showToast(`Ficha "${finalTitle}" criada e conectada!`);
  });
}

function openMentionPickerModal(proj) {
  const editorInfo = getCurrentActiveEditorInfo(proj);
  const all = getAllProjectEntities(proj, true).filter((e) => !editorInfo || e.id !== editorInfo.entity.id);
  const modalRoot = document.getElementById("modal-root");
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="project-modal">
        <button type="button" class="modal-close" data-action="close-modal" aria-label="Fechar">✕</button>
        <div class="eyebrow">MENÇÕES E VÍNCULOS RÁPIDOS</div>
        <h2>Inserir menção [[...]]</h2>
        <p class="muted">Escolha uma ficha existente para citar e conectar agora, ou crie uma nova direto daqui.</p>

        <label class="field">
          <span>Buscar ou digitar novo nome</span>
          <input type="text" id="mention-modal-search" placeholder="Ex.: Favela, Cão, Furtividade..." autofocus />
        </label>

        <div id="mention-modal-list" class="mention-modal-list">
          ${all
            .map((item) => {
              const meta = ENTITY_META[item.kind];
              return `
                <button type="button" class="mention-modal-item" data-pick-mention-id="${esc(item.id)}" data-pick-mention-title="${esc(item.title)}">
                  <span class="conn-dot" style="background:${meta.color}"></span>
                  <span><strong>${esc(item.title)}</strong><small>${meta.icon} ${esc(meta.label)} · ${esc(item.subtitle)}</small></span>
                </button>
              `;
            })
            .join("")}
        </div>
        <div class="modal-actions">
          <button type="button" class="outline" id="mention-modal-create-btn">+ Criar nova ficha</button>
          <button type="button" class="plain" data-action="close-modal">Fechar</button>
        </div>
      </div>
    </div>
  `;

  const searchInput = document.getElementById("mention-modal-search");
  const listEl = document.getElementById("mention-modal-list");
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    listEl.querySelectorAll(".mention-modal-item").forEach((btn) => {
      const match = !q || btn.textContent.toLowerCase().includes(q);
      btn.style.display = match ? "flex" : "none";
    });
  });

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick-mention-id]");
    if (!btn) return;
    const targetId = btn.dataset.pickMentionId;
    const targetTitle = btn.dataset.pickMentionTitle;
    closeModal();
    insertMentionIntoLastField(proj, targetTitle, targetId);
  });

  document.getElementById("mention-modal-create-btn").addEventListener("click", () => {
    const typed = searchInput.value.trim() || "Nova ficha";
    closeModal();
    openCreateFromMentionModal(proj, typed, editorInfo?.kind || null, editorInfo?.entity?.id || null, false);
  });
}

// ==================== AUTOCOMPLETE FLUTUANTE [[...]] ====================
let lastFocusedMentionInput = null;
let activeMentionCtx = null;

function getMentionPopoverEl() {
  let el = document.getElementById("mention-popover");
  if (!el) {
    el = document.createElement("div");
    el.id = "mention-popover";
    el.className = "mention-popover";
    el.hidden = true;
    document.body.appendChild(el);
  }
  return el;
}

function hideMentionPopover() {
  const el = document.getElementById("mention-popover");
  if (el) el.hidden = true;
  activeMentionCtx = null;
}

function insertMentionIntoLastField(proj, title, targetId = null) {
  const editorInfo = getCurrentActiveEditorInfo(proj);
  if (editorInfo && targetId) {
    editorInfo.entity.connections = editorInfo.entity.connections || [];
    if (!editorInfo.entity.connections.includes(targetId)) {
      editorInfo.entity.connections.push(targetId);
    }
    editorInfo.entity.updatedAt = nowFormatted();
  }

  const ta =
    lastFocusedMentionInput && document.body.contains(lastFocusedMentionInput)
      ? lastFocusedMentionInput
      : document.querySelector("[data-mentionable]");

  if (ta) {
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const insertText = `[[${title}]]`;
    ta.value = ta.value.slice(0, start) + insertText + ta.value.slice(end);
    const pos = start + insertText.length;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    scheduleSave(true);
    showToast(`Menção [[${title}]] inserida e conectada.`);
  } else {
    scheduleSave(true);
    render();
    showToast(`Conexão com "${title}" adicionada.`);
  }
}

function updateMentionPopoverForInput(ta) {
  const proj = getActiveProject();
  if (!proj || !ta || ta.tagName !== "TEXTAREA" || !ta.dataset.mentionable) {
    hideMentionPopover();
    return;
  }
  const cursor = ta.selectionStart ?? 0;
  const before = ta.value.slice(0, cursor);
  const match = before.match(/\[\[([^\[\]\n]{0,50})$/);
  if (!match) {
    hideMentionPopover();
    return;
  }

  const query = match[1].trim();
  const qLower = query.toLowerCase();
  const editorInfo = getCurrentActiveEditorInfo(proj);
  const candidates = getAllProjectEntities(proj, true)
    .filter((item) => (!editorInfo || item.id !== editorInfo.entity.id))
    .filter((item) => !qLower || `${item.title} ${item.subtitle}`.toLowerCase().includes(qLower))
    .slice(0, 8);

  const pop = getMentionPopoverEl();
  const rect = ta.getBoundingClientRect();
  pop.style.left = `${Math.max(12, Math.min(window.innerWidth - 310, rect.left + 10))}px`;
  pop.style.top = `${Math.min(window.innerHeight - 240, rect.bottom + 6)}px`;

  activeMentionCtx = { ta, matchStart: cursor - match[0].length, cursor, query };

  pop.innerHTML = `
    <div class="mention-pop-head">Vincular ficha · <code>[[${esc(query)}</code></div>
    ${candidates
      .map((item) => {
        const meta = ENTITY_META[item.kind];
        return `
          <button type="button" class="mention-pop-item" data-pop-pick-id="${esc(item.id)}" data-pop-pick-title="${esc(item.title)}">
            <span class="conn-dot" style="background:${meta.color}"></span>
            <span><strong>${esc(item.title)}</strong><small>${meta.icon} ${esc(item.subtitle)}</small></span>
          </button>
        `;
      })
      .join("")}
    ${
      query
        ? `<button type="button" class="mention-pop-item mention-pop-create" data-pop-create="${esc(query)}">
            <span>✨ Criar nova ficha "<strong>${esc(query)}</strong>"</span>
          </button>`
        : ""
    }
  `;
  pop.hidden = false;
}

// ==================== ABAS SECUNDÁRIAS (ARQUIVADOS, LIXEIRA, BUSCA) ====================
function renderArchivedTab(proj) {
  ensureProjectSchema(proj);
  const items = [
    ...(proj.worldbuilding.entries || []).filter((x) => x.status === "archived").map((x) => ({ kind: "wb", id: x.id, title: x.title, label: `🌍 Worldbuilding · ${getPillarDef(x.pillarId).shortTitle}` })),
    ...(proj.mechanics || []).filter((x) => x.status === "archived").map((x) => ({ kind: "mech", id: x.id, title: x.title, label: `⚙ Mecânica · ${x.scope || "Em estudo"}` })),
    ...(proj.gallery || []).filter((x) => x.status === "archived").map((x) => ({ kind: "gallery", id: x.id, title: x.title, label: `🖼 Galeria · ${x.category || "Cenários"}` })),
    ...(proj.ideas || []).filter((x) => x.status === "archived").map((x) => ({ kind: "idea", id: x.id, title: x.title, label: "💡 Ideia arquivada" })),
    ...(proj.references || []).filter((x) => x.status === "archived").map((x) => ({ kind: "ref", id: x.id, title: x.title, label: `📄 Referência arquivada (${x.type || "Jogo"})` }))
  ];

  return `
    <main class="content-main">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Arquivados<span class="title-dot">.</span></h1>
          <p>Conteúdos guardados para consultar ou reabrir depois.</p>
        </div>
      </div>

      ${
        items.length === 0
          ? `<div class="hub-empty">
              <p><strong>Nenhum conteúdo arquivado</strong></p>
              <p>Os conteúdos aparecerão aqui quando forem movidos.</p>
            </div>`
          : `<div class="content-grid">
              ${items
                .map(
                  (it) => `
                <article class="content-card">
                  <div class="content-card-top"><span class="content-kind">${esc(it.label)}</span></div>
                  <div class="content-title">${esc(it.title)}</div>
                  <div class="entry-actions">
                    <button type="button" class="plain" data-action="restore-entity" data-kind="${it.kind}" data-id="${esc(it.id)}">Reabrir</button>
                    <button type="button" class="plain trash-action" data-action="trash-entity" data-kind="${it.kind}" data-id="${esc(it.id)}">Lixeira</button>
                  </div>
                </article>
              `
                )
                .join("")}
            </div>`
      }
    </main>
  `;
}

function renderTrashTab(proj) {
  ensureProjectSchema(proj);
  const items = [
    ...(proj.worldbuilding.entries || []).filter((x) => x.status === "trash").map((x) => ({ kind: "wb", id: x.id, title: x.title, label: `🌍 Worldbuilding na lixeira` })),
    ...(proj.mechanics || []).filter((x) => x.status === "trash").map((x) => ({ kind: "mech", id: x.id, title: x.title, label: `⚙ Mecânica na lixeira` })),
    ...(proj.gallery || []).filter((x) => x.status === "trash").map((x) => ({ kind: "gallery", id: x.id, title: x.title, label: `🖼 Galeria na lixeira` })),
    ...(proj.ideas || []).filter((x) => x.status === "trash").map((x) => ({ kind: "idea", id: x.id, title: x.title, label: "💡 Ideia na lixeira" })),
    ...(proj.references || []).filter((x) => x.status === "trash").map((x) => ({ kind: "ref", id: x.id, title: x.title, label: "📄 Referência na lixeira" }))
  ];

  return `
    <main class="content-main">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Lixeira<span class="title-dot">.</span></h1>
          <p>O conteúdo removido fica guardado aqui, sem exclusão automática.</p>
        </div>
      </div>

      ${
        items.length === 0
          ? `<div class="hub-empty">
              <p><strong>A lixeira está vazia</strong></p>
              <p>Os conteúdos aparecerão aqui quando forem movidos.</p>
            </div>`
          : `<div class="content-grid">
              ${items
                .map(
                  (it) => `
                <article class="content-card">
                  <div class="content-card-top"><span class="content-kind">${esc(it.label)}</span></div>
                  <div class="content-title">${esc(it.title)}</div>
                  <div class="entry-actions">
                    <button type="button" class="plain" data-action="restore-entity" data-kind="${it.kind}" data-id="${esc(it.id)}">Restaurar</button>
                    <button type="button" class="plain trash-action" data-action="delete-entity-forever" data-kind="${it.kind}" data-id="${esc(it.id)}">Excluir definitivamente</button>
                  </div>
                </article>
              `
                )
                .join("")}
            </div>`
      }
    </main>
  `;
}

function renderSearchTab(proj) {
  ensureProjectSchema(proj);
  const q = state.projectSearch.trim().toLowerCase();
  const results = [];

  if (q) {
    (proj.checklist || []).forEach((step, idx) => {
      step.questions.forEach((qu) => {
        if (`${step.title} ${qu.label} ${qu.answer}`.toLowerCase().includes(q)) {
          results.push({
            kind: "step",
            stepIndex: idx,
            badge: `Checklist · Etapa ${step.num}`,
            title: `${step.title} — ${qu.label}`,
            snippet: qu.answer || "(Sem resposta preenchida)"
          });
        }
      });
    });

    (proj.worldbuilding.entries || [])
      .filter((w) => w.status !== "trash")
      .forEach((w) => {
        const pDef = getPillarDef(w.pillarId);
        const qaText = (w.guidedAnswers || []).map((g) => `${g.label} ${g.answer}`).join(" ");
        const blkText = (w.blocks || []).map((b) => b.content).join(" ");
        if (`${w.title} ${pDef.title} ${qaText} ${blkText} ${(w.tags || []).join(" ")}`.toLowerCase().includes(q)) {
          results.push({
            kind: "wb",
            id: w.id,
            badge: `🌍 Worldbuilding · ${pDef.num}. ${pDef.shortTitle}${w.status === "archived" ? " (Arquivada)" : ""}`,
            title: w.title,
            snippet: (w.guidedAnswers || []).map((g) => g.answer).filter(Boolean).join(" · ") || blkText
          });
        }
      });

    (proj.mechanics || [])
      .filter((m) => m.status !== "trash")
      .forEach((m) => {
        const blkText = (m.blocks || []).map((b) => b.content).join(" ");
        if (`${m.title} ${m.scope} ${m.playerAction} ${m.systemResponse} ${m.exceptions} ${m.unityTest} ${blkText} ${(m.tags || []).join(" ")}`.toLowerCase().includes(q)) {
          results.push({
            kind: "mech",
            id: m.id,
            badge: `⚙ Mecânica · ${m.scope || "Em estudo"}${m.status === "archived" ? " (Arquivada)" : ""}`,
            title: m.title,
            snippet: m.playerAction || m.systemResponse || m.unityTest || blkText
          });
        }
      });

    (proj.gallery || [])
      .filter((g) => g.status !== "trash")
      .forEach((g) => {
        if (`${g.title} ${g.category} ${g.caption} ${g.imageUrl} ${(g.tags || []).join(" ")}`.toLowerCase().includes(q)) {
          results.push({
            kind: "gallery",
            id: g.id,
            badge: `🖼 Galeria Visual · ${g.category || "Cenários"}${g.status === "archived" ? " (Arquivada)" : ""}`,
            title: g.title,
            snippet: g.caption || g.imageUrl
          });
        }
      });

    (proj.ideas || [])
      .filter((i) => i.status !== "trash")
      .forEach((idea) => {
        const text = (idea.blocks || []).map((b) => b.content).join(" ");
        if (`${idea.title} ${text} ${idea.questions} ${(idea.tags || []).join(" ")}`.toLowerCase().includes(q)) {
          results.push({
            kind: "idea",
            id: idea.id,
            badge: idea.status === "archived" ? "Ideia (Arquivada)" : "💡 Ideia",
            title: idea.title,
            snippet: text || idea.questions
          });
        }
      });

    (proj.references || [])
      .filter((r) => r.status !== "trash")
      .forEach((ref) => {
        if (`${ref.title} ${ref.attention} ${ref.contribution} ${(ref.tags || []).join(" ")}`.toLowerCase().includes(q)) {
          results.push({
            kind: "ref",
            id: ref.id,
            badge: ref.status === "archived" ? `Referência (${ref.type} · Arquivada)` : `📄 Referência · ${ref.type}`,
            title: ref.title,
            snippet: ref.contribution || ref.attention
          });
        }
      });
  }

  return `
    <main class="content-main">
      <div class="content-heading">
        <div>
          <div class="eyebrow">ESPAÇO LIVRE DO PROJETO</div>
          <h1>Buscar no projeto<span class="title-dot">.</span></h1>
          <p>Encontre fichas de worldbuilding, mecânicas, galeria visual, referências, ideias e respostas do checklist.</p>
        </div>
      </div>

      <label class="project-search content-search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input type="text" id="project-search-input" placeholder="Busque por uma palavra, título ou etiqueta..." value="${esc(state.projectSearch)}" />
      </label>

      ${
        !q
          ? `<div class="hub-empty">
              <p><strong>O que você quer encontrar?</strong></p>
              <p>A busca inclui conteúdos ativos e arquivados em todas as abas. A lixeira fica separada.</p>
            </div>`
          : results.length === 0
          ? `<div class="hub-empty">
              <p>Nenhum resultado encontrado para "${esc(state.projectSearch)}".</p>
            </div>`
          : results
              .map(
                (res) => `
              <div class="search-checklist" data-action="open-search-result" data-kind="${res.kind}" data-id="${esc(res.id || "")}" data-step="${res.stepIndex ?? 0}">
                <div class="eyebrow" style="margin-bottom: 6px;">${esc(res.badge)}</div>
                <h2>${esc(res.title)}</h2>
                <p>${esc((res.snippet || "").slice(0, 260))}</p>
              </div>
            `
              )
              .join("")
      }
    </main>
  `;
}

// ==================== MODAIS ====================
function openProjectModal(existingProj = null) {
  const modalRoot = document.getElementById("modal-root");
  const stages = ["Ideia", "Em exploração", "Protótipo", "Em desenvolvimento"];
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="project-modal">
        <button type="button" class="modal-close" data-action="close-modal" aria-label="Fechar">✕</button>
        <div class="eyebrow">${existingProj ? "CONFIGURAÇÕES DO PROJETO" : "ESPAÇO PARA UMA NOVA IDEIA"}</div>
        <h2>${existingProj ? "Editar dados do projeto" : "Novo projeto"}</h2>
        <p class="muted">${existingProj ? "Atualize o nome, descrição ou momento atual deste espaço." : "Um nome provisório e uma ideia já são suficientes."}</p>

        <form id="project-modal-form">
          <label class="field">
            <span>Nome do projeto</span>
            <input type="text" name="name" value="${esc(existingProj ? existingProj.name : "")}" placeholder="Como vamos chamar essa ideia?" required autofocus />
          </label>

          <label class="field">
            <span>Descrição curta <small>Opcional</small></span>
            <textarea name="description" rows="4" placeholder="O que queremos experimentar ou criar?">${esc(existingProj ? existingProj.description : "")}</textarea>
          </label>

          <label class="field">
            <span>Momento do projeto</span>
            <select name="stage">
              ${stages
                .map(
                  (st) =>
                    `<option value="${st}" ${(existingProj ? existingProj.stage : "Ideia") === st ? "selected" : ""}>${st}</option>`
                )
                .join("")}
            </select>
          </label>

          <div class="modal-actions">
            <button type="button" class="plain" data-action="close-modal">Cancelar</button>
            <button type="submit" class="primary">${existingProj ? "Salvar alterações" : "Criar projeto"}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById("project-modal-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    const description = String(fd.get("description") || "").trim();
    const stage = String(fd.get("stage") || "Ideia");
    if (!name) return;

    if (existingProj) {
      existingProj.name = name;
      existingProj.description = description;
      existingProj.stage = stage;
      showToast("Dados do projeto atualizados.");
    } else {
      const newProj = {
        id: uid("proj"),
        name,
        description,
        stage,
        archived: false,
        tone: state.data.projects.length % 4,
        duplaNotes: "",
        checklist: createDefaultChecklist(),
        worldbuilding: createDefaultWorldbuilding(),
        mechanics: [],
        gallery: [],
        references: [],
        ideas: []
      };
      state.data.projects.unshift(newProj);
      showToast("Novo projeto criado na mesa.");
    }

    closeModal();
    scheduleSave(true);
    render();
  });
}

function closeModal() {
  const modalRoot = document.getElementById("modal-root");
  if (modalRoot) modalRoot.innerHTML = "";
}

// ==================== RENDER PRINCIPAL & EVENTOS ====================
function render() {
  if (!state.unlocked || !state.data) return;
  const appEl = document.getElementById("app");
  const proj = getActiveProject();

  if (proj) {
    appEl.innerHTML = renderProjectSpace(proj);
  } else {
    state.projectId = null;
    appEl.innerHTML = renderHub();
  }
}

document.addEventListener("click", (e) => {
  if (e.target.matches(".modal-backdrop")) {
    closeModal();
    return;
  }

  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;
  const proj = getActiveProject();

  if (action === "lock-mesa") {
    lockMesa();
    return;
  }

  if (action === "close-modal") {
    closeModal();
    return;
  }

  if (action === "go-hub") {
    e.preventDefault();
    state.projectId = null;
    clearActiveEditors();
    render();
    return;
  }

  if (action === "hub-tab") {
    state.hubTab = btn.dataset.tab;
    render();
    return;
  }

  if (action === "open-new-project") {
    openProjectModal(null);
    return;
  }

  if (action === "edit-project") {
    const target = state.data.projects.find((p) => p.id === btn.dataset.id);
    if (target) openProjectModal(target);
    return;
  }

  if (action === "toggle-archive-project") {
    const target = state.data.projects.find((p) => p.id === btn.dataset.id);
    if (target) {
      target.archived = !target.archived;
      showToast(target.archived ? "Projeto arquivado." : "Projeto reaberto.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "delete-project") {
    const target = state.data.projects.find((p) => p.id === btn.dataset.id);
    if (target && confirm(`Excluir o projeto "${target.name}" e todo o seu conteúdo? Esta ação não pode ser desfeita.`)) {
      state.data.projects = state.data.projects.filter((p) => p.id !== target.id);
      showToast("Projeto excluído.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "open-project") {
    state.projectId = btn.dataset.id;
    state.projectTab = "checklist";
    state.checklistView = "step";
    state.stepIndex = 0;
    state.wbPillarFilter = "all";
    state.graphSelectedId = null;
    clearActiveEditors();
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "export-backup") {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mesa-de-criacao-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON baixado.");
    return;
  }

  if (action === "trigger-import") {
    document.getElementById("import-file-input")?.click();
    return;
  }

  if (!proj) return;

  // Navegação do projeto
  if (action === "project-tab") {
    state.projectTab = btn.dataset.tab;
    clearActiveEditors();
    render();
    return;
  }

  if (action === "select-step") {
    state.checklistView = "step";
    state.stepIndex = Number(btn.dataset.index);
    render();
    return;
  }

  if (action === "checklist-subview") {
    state.checklistView = btn.dataset.view;
    render();
    return;
  }

  if (action === "prev-step") {
    if (state.stepIndex > 0) {
      state.stepIndex -= 1;
      render();
      window.scrollTo(0, 0);
    }
    return;
  }

  if (action === "next-step") {
    if (state.stepIndex < proj.checklist.length - 1) {
      state.stepIndex += 1;
      render();
      window.scrollTo(0, 0);
    }
    return;
  }

  if (action === "toggle-chip") {
    const step = proj.checklist[state.stepIndex];
    const q = step.questions[Number(btn.dataset.q)];
    const chip = btn.dataset.chip;
    const current = (q.answer || "").trim();
    if (!current) {
      q.answer = chip;
    } else if (!current.toLowerCase().includes(chip.toLowerCase())) {
      q.answer = `${current}, ${chip}`;
    }
    scheduleSave();
    render();
    return;
  }

  if (action === "toggle-step-agreed") {
    const step = proj.checklist[state.stepIndex];
    step.agreed = !step.agreed;
    showToast(step.agreed ? "Etapa marcada como combinada!" : "Etapa voltou para discussão.");
    scheduleSave(true);
    render();
    return;
  }

  if (action === "copy-summary") {
    ensureProjectSchema(proj);
    const lines = [`# ${proj.name} (${proj.stage})`, proj.description || "", ""];
    lines.push("## Radar de Worldbuilding (8 Pilares)");
    WORLDBUILDING_PILLARS.forEach((p) => {
      const st = proj.worldbuilding.pillars[p.id]?.status || "Em aberto";
      const cnt = proj.worldbuilding.entries.filter((e) => e.status === "active" && e.pillarId === p.id).length;
      lines.push(`- ${p.num}. ${p.title}: ${st} (${cnt} fichas)`);
    });
    lines.push("");
    const activeMech = proj.mechanics.filter((m) => m.status === "active");
    if (activeMech.length) {
      lines.push("## Mecânicas");
      activeMech.forEach((m) => lines.push(`- ${m.title} [${m.scope || "Em estudo"}]`));
      lines.push("");
    }
    proj.checklist.forEach((s) => {
      lines.push(`## ${s.num}. ${s.title} [${s.agreed ? "Combinado" : "Em discussão"}]`);
      s.questions.forEach((q) => {
        lines.push(`- ${q.label}: ${q.answer || "Em aberto"}`);
      });
      lines.push("");
    });
    navigator.clipboard?.writeText(lines.join("\n"));
    showToast("Resumo copiado para a área de transferência.");
    return;
  }

  // ==================== AÇÕES WORLDBUILDING ====================
  if (action === "open-new-wb-modal") {
    openNewWbModal(proj);
    return;
  }

  if (action === "new-wb-in-pillar") {
    const pillarId = btn.dataset.pillar || "p1";
    const linkFrom = btn.dataset.linkFrom || null;
    const entry = createWorldbuildingEntry(proj, pillarId, "", linkFrom);
    clearActiveEditors();
    state.projectTab = "worldbuilding";
    state.editingWbId = entry.id;
    scheduleSave(true);
    render();
    window.scrollTo(0, 0);
    showToast(`Nova ficha guiada criada em ${getPillarDef(pillarId).shortTitle}.`);
    return;
  }

  if (action === "filter-wb-pillar") {
    const pid = btn.dataset.pillar;
    state.wbPillarFilter = state.wbPillarFilter === pid && pid !== "all" ? "all" : pid;
    render();
    return;
  }

  if (action === "toggle-wb-fav-filter") {
    state.wbFavOnly = !state.wbFavOnly;
    render();
    return;
  }

  if (action === "open-wb") {
    openEntity("wb", btn.dataset.id);
    return;
  }

  if (action === "close-wb-editor") {
    state.editingWbId = null;
    hideMentionPopover();
    render();
    return;
  }

  if (action === "save-wb-now") {
    const entry = getEditingEntity(proj, "wb");
    if (entry) entry.updatedAt = nowFormatted();
    scheduleSave(true);
    render();
    showToast("Ficha de Worldbuilding salva.");
    return;
  }

  if (action === "toggle-wb-hook") {
    const entry = getEditingEntity(proj, "wb");
    const pid = btn.dataset.pillar;
    if (entry && pid) {
      entry.radarHooks = entry.radarHooks || [];
      if (entry.radarHooks.includes(pid)) {
        entry.radarHooks = entry.radarHooks.filter((x) => x !== pid);
      } else {
        entry.radarHooks.push(pid);
      }
      entry.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "refresh-wb-questions") {
    const entry = getEditingEntity(proj, "wb");
    if (entry) {
      const defaults = createGuidedAnswersForPillar(entry.pillarId);
      const existingById = new Map((entry.guidedAnswers || []).map((q) => [q.label, q.answer]));
      entry.guidedAnswers = defaults.map((q) => ({
        ...q,
        answer: existingById.get(q.label) || ""
      }));
      entry.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
      showToast("Perguntas-guia do pilar atualizadas.");
    }
    return;
  }

  // ==================== AÇÕES MECÂNICAS ====================
  if (action === "new-mechanic") {
    ensureProjectSchema(proj);
    const newMech = {
      id: uid("mech"),
      title: "Nova mecânica",
      scope: state.mechScopeFilter !== "all" ? state.mechScopeFilter : "Em estudo",
      tags: [],
      playerAction: "",
      systemResponse: "",
      exceptions: "",
      unityTest: "",
      blocks: [],
      connections: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.mechanics.unshift(newMech);
    clearActiveEditors();
    state.projectTab = "mechanics";
    state.editingMechId = newMech.id;
    scheduleSave(true);
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "filter-mech-scope") {
    state.mechScopeFilter = btn.dataset.scope;
    render();
    return;
  }

  if (action === "toggle-mech-fav-filter") {
    state.mechFavOnly = !state.mechFavOnly;
    render();
    return;
  }

  if (action === "open-mech") {
    openEntity("mech", btn.dataset.id);
    return;
  }

  if (action === "close-mech-editor") {
    state.editingMechId = null;
    hideMentionPopover();
    render();
    return;
  }

  if (action === "save-mech-now") {
    const mech = getEditingEntity(proj, "mech");
    if (mech) mech.updatedAt = nowFormatted();
    scheduleSave(true);
    render();
    showToast("Mecânica salva.");
    return;
  }

  if (action === "set-mech-scope") {
    const mech = getEditingEntity(proj, "mech");
    if (mech) {
      mech.scope = btn.dataset.scope;
      mech.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  // ==================== AÇÕES GALERIA VISUAL ====================
  if (action === "new-gallery-item" || action === "new-gallery-for-entity") {
    ensureProjectSchema(proj);
    const linkEntityId = btn.dataset.entityId || null;
    const newImg = {
      id: uid("img"),
      title: "Nova referência visual",
      category: state.galleryCategoryFilter !== "all" ? state.galleryCategoryFilter : "Cenários",
      imageUrl: "",
      sourceUrl: "",
      caption: "",
      tags: [],
      connections: linkEntityId ? [linkEntityId] : [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.gallery.unshift(newImg);
    clearActiveEditors();
    state.projectTab = "gallery";
    state.editingGalleryId = newImg.id;
    scheduleSave(true);
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "filter-gallery-cat") {
    state.galleryCategoryFilter = btn.dataset.cat;
    render();
    return;
  }

  if (action === "toggle-gallery-fav-filter") {
    state.galleryFavOnly = !state.galleryFavOnly;
    render();
    return;
  }

  if (action === "open-gallery") {
    openEntity("gallery", btn.dataset.id);
    return;
  }

  if (action === "close-gallery-editor") {
    state.editingGalleryId = null;
    hideMentionPopover();
    render();
    return;
  }

  if (action === "save-gallery-now") {
    const item = getEditingEntity(proj, "gallery");
    if (item) item.updatedAt = nowFormatted();
    scheduleSave(true);
    render();
    showToast("Imagem salva na galeria.");
    return;
  }

  // ==================== AÇÕES GENÉRICAS (FAV / MOVER / ARQUIVAR / LIXEIRA) ====================
  if (action === "toggle-entity-fav") {
    const col = getEntityCollection(proj, btn.dataset.kind);
    const item = col.find((x) => x.id === btn.dataset.id);
    if (item) {
      item.favorite = !item.favorite;
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "move-entity") {
    const col = getEntityCollection(proj, btn.dataset.kind);
    const idx = col.findIndex((x) => x.id === btn.dataset.id);
    const dir = Number(btn.dataset.dir);
    if (idx >= 0 && col[idx + dir]) {
      const [item] = col.splice(idx, 1);
      col.splice(idx + dir, 0, item);
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "archive-entity") {
    const col = getEntityCollection(proj, btn.dataset.kind);
    const item = col.find((x) => x.id === btn.dataset.id);
    if (item) {
      item.status = "archived";
      showToast("Conteúdo arquivado.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "trash-entity") {
    const col = getEntityCollection(proj, btn.dataset.kind);
    const item = col.find((x) => x.id === btn.dataset.id);
    if (item) {
      item.status = "trash";
      showToast("Movido para a lixeira.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "restore-entity") {
    const col = getEntityCollection(proj, btn.dataset.kind);
    const item = col.find((x) => x.id === btn.dataset.id);
    if (item) {
      item.status = "active";
      showToast("Conteúdo restaurado.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "delete-entity-forever") {
    if (confirm("Excluir definitivamente? Esta ação não pode ser desfeita.")) {
      const kind = btn.dataset.kind;
      const id = btn.dataset.id;
      if (kind === "wb") proj.worldbuilding.entries = proj.worldbuilding.entries.filter((x) => x.id !== id);
      if (kind === "mech") proj.mechanics = proj.mechanics.filter((x) => x.id !== id);
      if (kind === "gallery") proj.gallery = proj.gallery.filter((x) => x.id !== id);
      if (kind === "idea") proj.ideas = proj.ideas.filter((x) => x.id !== id);
      if (kind === "ref") proj.references = proj.references.filter((x) => x.id !== id);
      scheduleSave(true);
      render();
    }
    return;
  }

  // ==================== MENÇÕES [[...]] & MAPA VISUAL ====================
  if (action === "open-mention-modal") {
    openMentionPickerModal(proj);
    return;
  }

  if (action === "create-from-mention") {
    openCreateFromMentionModal(
      proj,
      btn.dataset.title || "Nova ficha",
      btn.dataset.sourceKind || null,
      btn.dataset.sourceId || null,
      false
    );
    return;
  }

  if (action === "open-graph-focus") {
    clearActiveEditors();
    state.projectTab = "graph";
    state.graphFilter = "all";
    state.graphIsolatedOnly = false;
    state.graphSelectedId = btn.dataset.id || null;
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "graph-filter") {
    state.graphFilter = btn.dataset.kind || "all";
    render();
    return;
  }

  if (action === "toggle-graph-isolated") {
    state.graphIsolatedOnly = !state.graphIsolatedOnly;
    if (state.graphIsolatedOnly) state.graphSelectedId = null;
    render();
    return;
  }

  if (action === "graph-select-node") {
    state.graphSelectedId = btn.dataset.id || null;
    render();
    return;
  }

  if (action === "graph-clear-select") {
    state.graphSelectedId = null;
    render();
    return;
  }

  if (action === "reset-graph-layout") {
    graphDragPositions.clear();
    render();
    showToast("Posições do mapa reorganizadas.");
    return;
  }

  // Referências
  if (action === "new-reference") {
    const newRef = {
      id: uid("ref"),
      title: "Nova referência",
      type: "Jogo",
      tags: [],
      link: "",
      attention: "",
      contribution: "",
      excerpt: "",
      connections: [],
      blocks: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.references.unshift(newRef);
    state.editingRefId = newRef.id;
    scheduleSave(true);
    render();
    return;
  }

  if (action === "open-ref") {
    state.editingRefId = btn.dataset.id;
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "close-ref-editor") {
    state.editingRefId = null;
    render();
    return;
  }

  if (action === "save-ref-now") {
    const ref = proj.references.find((r) => r.id === state.editingRefId);
    if (ref) ref.updatedAt = nowFormatted();
    scheduleSave(true);
    showToast("Referência salva.");
    return;
  }

  if (action === "toggle-ref-fav") {
    const ref = proj.references.find((r) => r.id === btn.dataset.id);
    if (ref) {
      ref.favorite = !ref.favorite;
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "toggle-ref-fav-filter") {
    state.refFavOnly = !state.refFavOnly;
    render();
    return;
  }

  if (action === "move-ref") {
    const idx = proj.references.findIndex((r) => r.id === btn.dataset.id);
    const dir = Number(btn.dataset.dir);
    if (idx >= 0 && proj.references[idx + dir]) {
      const [item] = proj.references.splice(idx, 1);
      proj.references.splice(idx + dir, 0, item);
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "archive-ref") {
    const ref = proj.references.find((r) => r.id === btn.dataset.id);
    if (ref) {
      ref.status = "archived";
      showToast("Referência arquivada.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "trash-ref") {
    const ref = proj.references.find((r) => r.id === btn.dataset.id);
    if (ref) {
      ref.status = "trash";
      showToast("Referência movida para a lixeira.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "restore-ref") {
    const ref = proj.references.find((r) => r.id === btn.dataset.id);
    if (ref) {
      ref.status = "active";
      showToast("Referência restaurada.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "delete-ref-forever") {
    if (confirm("Excluir esta referência definitivamente? Esta ação não pode ser desfeita.")) {
      proj.references = proj.references.filter((r) => r.id !== btn.dataset.id);
      scheduleSave(true);
      render();
    }
    return;
  }

  // Ideias
  if (action === "new-idea" || action === "new-later-idea") {
    const newIdea = {
      id: uid("idea"),
      title: action === "new-later-idea" ? "Nova ideia para depois" : "Nova ideia",
      tags: action === "new-later-idea" ? ["para depois"] : ["em exploração"],
      blocks: [{ id: uid("blk"), type: "text", content: "", url: "", checked: false }],
      questions: "",
      connections: [],
      comments: [],
      favorite: false,
      status: "active",
      updatedAt: nowFormatted()
    };
    proj.ideas.unshift(newIdea);
    state.projectTab = "ideas";
    state.editingIdeaId = newIdea.id;
    scheduleSave(true);
    render();
    return;
  }

  if (action === "open-idea") {
    state.editingIdeaId = btn.dataset.id;
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (action === "close-idea-editor") {
    state.editingIdeaId = null;
    render();
    return;
  }

  if (action === "save-idea-now") {
    const idea = proj.ideas.find((i) => i.id === state.editingIdeaId);
    if (idea) idea.updatedAt = nowFormatted();
    scheduleSave(true);
    showToast("Ideia salva.");
    return;
  }

  if (action === "toggle-idea-fav") {
    const idea = proj.ideas.find((i) => i.id === btn.dataset.id);
    if (idea) {
      idea.favorite = !idea.favorite;
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "toggle-idea-fav-filter") {
    state.ideaFavOnly = !state.ideaFavOnly;
    render();
    return;
  }

  if (action === "move-idea") {
    const idx = proj.ideas.findIndex((i) => i.id === btn.dataset.id);
    const dir = Number(btn.dataset.dir);
    if (idx >= 0 && proj.ideas[idx + dir]) {
      const [item] = proj.ideas.splice(idx, 1);
      proj.ideas.splice(idx + dir, 0, item);
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "archive-idea") {
    const idea = proj.ideas.find((i) => i.id === btn.dataset.id);
    if (idea) {
      idea.status = "archived";
      showToast("Ideia arquivada.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "trash-idea") {
    const idea = proj.ideas.find((i) => i.id === btn.dataset.id);
    if (idea) {
      idea.status = "trash";
      showToast("Ideia movida para a lixeira.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "restore-idea") {
    const idea = proj.ideas.find((i) => i.id === btn.dataset.id);
    if (idea) {
      idea.status = "active";
      showToast("Ideia restaurada.");
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "delete-idea-forever") {
    if (confirm("Excluir esta ideia definitivamente? Esta ação não pode ser desfeita.")) {
      proj.ideas = proj.ideas.filter((i) => i.id !== btn.dataset.id);
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "insert-idea-template") {
    const idea = proj.ideas.find((i) => i.id === state.editingIdeaId);
    if (idea) {
      idea.blocks = idea.blocks || [];
      idea.blocks.push({ id: uid("blk"), type: "heading", content: btn.dataset.tpl, url: "", checked: false });
      idea.blocks.push({ id: uid("blk"), type: "list", content: "", url: "", checked: false });
      idea.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  // Blocos (Ideias, Referências, Worldbuilding e Mecânicas)
  if (action === "add-block") {
    const target = getEditingEntity(proj, btn.dataset.owner);
    if (target) {
      target.blocks = target.blocks || [];
      target.blocks.push({ id: uid("blk"), type: btn.dataset.type, content: "", url: "", checked: false });
      target.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "move-block") {
    const target = getEditingEntity(proj, btn.dataset.owner);
    const idx = Number(btn.dataset.idx);
    const dir = Number(btn.dataset.dir);
    if (target && target.blocks[idx + dir]) {
      const [blk] = target.blocks.splice(idx, 1);
      target.blocks.splice(idx + dir, 0, blk);
      target.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (action === "remove-block") {
    const target = getEditingEntity(proj, btn.dataset.owner);
    const idx = Number(btn.dataset.idx);
    if (target) {
      target.blocks.splice(idx, 1);
      target.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  // Navegação por conexões e busca
  if (action === "jump-item") {
    openEntity(btn.dataset.kind, btn.dataset.id);
    return;
  }

  if (action === "open-search-result") {
    const kind = btn.dataset.kind;
    if (kind === "step") {
      clearActiveEditors();
      state.projectTab = "checklist";
      state.checklistView = "step";
      state.stepIndex = Number(btn.dataset.step);
      render();
      window.scrollTo(0, 0);
    } else {
      openEntity(kind, btn.dataset.id);
    }
  }
});

// Inputs em tempo real (sem perder foco ao digitar)
document.addEventListener("input", (e) => {
  const el = e.target;

  const searchMap = {
    "hub-search-input": "hubSearch",
    "ref-search-input": "refSearch",
    "idea-search-input": "ideaSearch",
    "wb-search-input": "wbSearch",
    "mech-search-input": "mechSearch",
    "gallery-search-input": "gallerySearch",
    "project-search-input": "projectSearch"
  };

  if (searchMap[el.id]) {
    state[searchMap[el.id]] = el.value;
    render();
    const restored = document.getElementById(el.id);
    if (restored) {
      restored.focus();
      restored.setSelectionRange(restored.value.length, restored.value.length);
    }
    return;
  }

  const proj = getActiveProject();
  if (!proj) return;

  if (el.dataset.stepQuestion !== undefined) {
    const step = proj.checklist[state.stepIndex];
    step.questions[Number(el.dataset.stepQuestion)].answer = el.value;
    scheduleSave();
    return;
  }

  if (el.dataset.stepOpinion !== undefined) {
    const step = proj.checklist[state.stepIndex];
    if (el.dataset.stepOpinion === "gabriel") step.opinionGabriel = el.value;
    if (el.dataset.stepOpinion === "jeferson") step.opinionJeferson = el.value;
    scheduleSave();
    return;
  }

  if (el.dataset.projectDupla !== undefined) {
    proj.duplaNotes = el.value;
    scheduleSave();
    return;
  }

  if (el.dataset.wbField !== undefined) {
    const wb = getEditingEntity(proj, "wb");
    if (wb) {
      wb[el.dataset.wbField] = el.value;
      wb.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.wbTags !== undefined) {
    const wb = getEditingEntity(proj, "wb");
    if (wb) {
      wb.tags = el.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12);
      wb.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.wbGuided !== undefined) {
    const wb = getEditingEntity(proj, "wb");
    const qIdx = Number(el.dataset.wbGuided);
    if (wb && wb.guidedAnswers && wb.guidedAnswers[qIdx]) {
      wb.guidedAnswers[qIdx].answer = el.value;
      wb.updatedAt = nowFormatted();
      scheduleSave();
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.mechField !== undefined) {
    const mech = getEditingEntity(proj, "mech");
    if (mech) {
      mech[el.dataset.mechField] = el.value;
      mech.updatedAt = nowFormatted();
      scheduleSave();
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.mechTags !== undefined) {
    const mech = getEditingEntity(proj, "mech");
    if (mech) {
      mech.tags = el.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12);
      mech.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.galleryField !== undefined) {
    const img = getEditingEntity(proj, "gallery");
    if (img) {
      img[el.dataset.galleryField] = el.value;
      img.updatedAt = nowFormatted();
      scheduleSave();
      if (el.dataset.galleryField === "imageUrl") {
        const preview = document.getElementById("gallery-live-preview");
        if (preview) {
          const val = el.value.trim();
          preview.innerHTML = val
            ? `<img src="${esc(val)}" alt="${esc(img.title)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="img-fallback" style="display:none;">🖼 Prévia indisponível para esta URL<small>Use o link direto da imagem (botão direito → Copiar endereço da imagem)</small></div>`
            : `<div class="img-fallback">🖼 Cole o link direto da imagem abaixo para visualizar aqui</div>`;
        }
      }
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.galleryTags !== undefined) {
    const img = getEditingEntity(proj, "gallery");
    if (img) {
      img.tags = el.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12);
      img.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.refField !== undefined) {
    const ref = proj.references.find((r) => r.id === state.editingRefId);
    if (ref) {
      ref[el.dataset.refField] = el.value;
      ref.updatedAt = nowFormatted();
      scheduleSave();
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.refTags !== undefined) {
    const ref = proj.references.find((r) => r.id === state.editingRefId);
    if (ref) {
      ref.tags = el.value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);
      ref.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.ideaField !== undefined) {
    const idea = proj.ideas.find((i) => i.id === state.editingIdeaId);
    if (idea) {
      idea[el.dataset.ideaField] = el.value;
      idea.updatedAt = nowFormatted();
      scheduleSave();
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.ideaTags !== undefined) {
    const idea = proj.ideas.find((i) => i.id === state.editingIdeaId);
    if (idea) {
      idea.tags = el.value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);
      idea.updatedAt = nowFormatted();
      scheduleSave();
    }
    return;
  }

  if (el.dataset.blockContent !== undefined) {
    const target = getEditingEntity(proj, el.dataset.owner);
    if (target && target.blocks[Number(el.dataset.blockContent)]) {
      target.blocks[Number(el.dataset.blockContent)].content = el.value;
      target.updatedAt = nowFormatted();
      scheduleSave();
    }
    updateMentionPopoverForInput(el);
    return;
  }

  if (el.dataset.blockUrl !== undefined) {
    const target = getEditingEntity(proj, el.dataset.owner);
    if (target && target.blocks[Number(el.dataset.blockUrl)]) {
      target.blocks[Number(el.dataset.blockUrl)].url = el.value;
      target.updatedAt = nowFormatted();
      scheduleSave();
    }
  }
});

// Selects, Checkboxes e Importação de Arquivo
document.addEventListener("change", (e) => {
  const el = e.target;

  if (el.id === "import-file-input" && el.files && el.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.projects)) {
          state.data = ensureDataSchema(parsed);
          scheduleSave(true);
          render();
          showToast("Backup restaurado com sucesso!");
        } else {
          showToast("Arquivo de backup inválido.");
        }
      } catch {
        showToast("Não foi possível ler o arquivo JSON.");
      }
    };
    reader.readAsText(el.files[0]);
    return;
  }

  if (el.id === "ref-type-filter") {
    state.refType = el.value;
    render();
    return;
  }

  if (el.id === "ref-tag-filter") {
    state.refTag = el.value;
    render();
    return;
  }

  if (el.id === "idea-tag-filter") {
    state.ideaTag = el.value;
    render();
    return;
  }

  if (el.id === "wb-pillar-select") {
    state.wbPillarFilter = el.value;
    render();
    return;
  }

  if (el.id === "graph-focus-select") {
    state.graphSelectedId = el.value || null;
    if (state.graphSelectedId) state.graphIsolatedOnly = false;
    render();
    return;
  }

  const proj = getActiveProject();
  if (!proj) return;

  if (el.dataset.pillarStatus !== undefined) {
    ensureProjectSchema(proj);
    const pid = el.dataset.pillarStatus;
    proj.worldbuilding.pillars[pid] = { status: el.value };
    scheduleSave(true);
    render();
    showToast(`Pilar ${getPillarDef(pid).shortTitle}: ${el.value}.`);
    return;
  }

  if (el.dataset.wbPillarChange !== undefined) {
    const wb = getEditingEntity(proj, "wb");
    if (wb) {
      wb.pillarId = el.value;
      const hasAnyAnswer = (wb.guidedAnswers || []).some((q) => (q.answer || "").trim());
      if (!hasAnyAnswer) {
        wb.guidedAnswers = createGuidedAnswersForPillar(wb.pillarId);
      }
      wb.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (el.dataset.galleryField === "category") {
    const img = getEditingEntity(proj, "gallery");
    if (img) {
      img.category = el.value;
      img.updatedAt = nowFormatted();
      scheduleSave(true);
    }
    return;
  }

  if (el.dataset.refField === "type") {
    const ref = proj.references.find((r) => r.id === state.editingRefId);
    if (ref) {
      ref.type = el.value;
      ref.updatedAt = nowFormatted();
      scheduleSave(true);
    }
    return;
  }

  if (el.dataset.entityConn !== undefined) {
    const owner = getEditingEntity(proj, el.dataset.connOwner);
    if (owner) {
      owner.connections = owner.connections || [];
      const cid = el.dataset.entityConn;
      if (el.checked && !owner.connections.includes(cid)) owner.connections.push(cid);
      if (!el.checked) owner.connections = owner.connections.filter((x) => x !== cid);
      owner.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (el.dataset.refConn !== undefined) {
    const ref = proj.references.find((r) => r.id === state.editingRefId);
    if (ref) {
      ref.connections = ref.connections || [];
      const cid = el.dataset.refConn;
      if (el.checked && !ref.connections.includes(cid)) ref.connections.push(cid);
      if (!el.checked) ref.connections = ref.connections.filter((x) => x !== cid);
      ref.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (el.dataset.ideaConn !== undefined) {
    const idea = proj.ideas.find((i) => i.id === state.editingIdeaId);
    if (idea) {
      idea.connections = idea.connections || [];
      const cid = el.dataset.ideaConn;
      if (el.checked && !idea.connections.includes(cid)) idea.connections.push(cid);
      if (!el.checked) idea.connections = idea.connections.filter((x) => x !== cid);
      idea.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (el.dataset.blockType !== undefined) {
    const target = getEditingEntity(proj, el.dataset.owner);
    const idx = Number(el.dataset.blockType);
    if (target && target.blocks[idx]) {
      target.blocks[idx].type = el.value;
      target.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
    return;
  }

  if (el.dataset.blockChecked !== undefined) {
    const target = getEditingEntity(proj, el.dataset.owner);
    const idx = Number(el.dataset.blockChecked);
    if (target && target.blocks[idx]) {
      target.blocks[idx].checked = el.checked;
      target.updatedAt = nowFormatted();
      scheduleSave(true);
      render();
    }
  }
});

// Envio de comentários (todas as áreas)
document.addEventListener("submit", (e) => {
  const form = e.target;
  if (!form.dataset.commentForm) return;
  e.preventDefault();
  const proj = getActiveProject();
  if (!proj) return;

  const fd = new FormData(form);
  const author = String(fd.get("author") || "").trim();
  const text = String(fd.get("text") || "").trim();
  if (!author || !text) return;

  const target = getEditingEntity(proj, form.dataset.commentForm);

  if (target) {
    target.comments = target.comments || [];
    target.comments.push({
      id: uid("cmt"),
      author,
      text,
      createdAt: nowFormatted()
    });
    target.updatedAt = nowFormatted();
    scheduleSave(true);
    render();
    showToast("Comentário adicionado.");
  }
});

// Rastreamento do campo focado para menções [[...]] e ações do popover
document.addEventListener("focusin", (e) => {
  if (e.target && e.target.tagName === "TEXTAREA" && e.target.dataset.mentionable) {
    lastFocusedMentionInput = e.target;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    hideMentionPopover();
    closeModal();
  }
});

document.addEventListener("mousedown", (e) => {
  const pop = document.getElementById("mention-popover");
  if (!pop || pop.hidden) return;
  const pickBtn = e.target.closest("[data-pop-pick-id]");
  const createBtn = e.target.closest("[data-pop-create]");
  if (pickBtn && activeMentionCtx) {
    e.preventDefault();
    const { ta, matchStart, cursor } = activeMentionCtx;
    const title = pickBtn.dataset.popPickTitle;
    const id = pickBtn.dataset.popPickId;
    const insertText = `[[${title}]]`;
    ta.value = ta.value.slice(0, matchStart) + insertText + ta.value.slice(cursor);
    const pos = matchStart + insertText.length;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    const proj = getActiveProject();
    const editorInfo = getCurrentActiveEditorInfo(proj);
    if (editorInfo && id) {
      editorInfo.entity.connections = editorInfo.entity.connections || [];
      if (!editorInfo.entity.connections.includes(id)) editorInfo.entity.connections.push(id);
    }
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    hideMentionPopover();
    scheduleSave(true);
    showToast(`Conectado a [[${title}]].`);
    return;
  }
  if (createBtn && activeMentionCtx) {
    e.preventDefault();
    const { ta, matchStart, cursor } = activeMentionCtx;
    const title = createBtn.dataset.popCreate;
    const insertText = `[[${title}]]`;
    ta.value = ta.value.slice(0, matchStart) + insertText + ta.value.slice(cursor);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    hideMentionPopover();
    const proj = getActiveProject();
    const editorInfo = getCurrentActiveEditorInfo(proj);
    if (proj) {
      openCreateFromMentionModal(proj, title, editorInfo?.kind || null, editorInfo?.entity?.id || null, false);
    }
    return;
  }
  if (!e.target.closest("#mention-popover") && e.target !== activeMentionCtx?.ta) {
    hideMentionPopover();
  }
});

// Interação com nós do Mapa Visual de Relações (clique, duplo clique e arraste)
let graphDrag = null;

document.addEventListener("pointerdown", (e) => {
  const nodeEl = e.target.closest("[data-graph-node]");
  if (!nodeEl) return;
  const svg = document.getElementById("relations-graph-svg");
  if (!svg) return;
  const nodeId = nodeEl.dataset.graphNode;
  const nodeKind = nodeEl.dataset.graphKind;
  const pt = svg.createSVGPoint();
  const toSvg = (cx, cy) => {
    pt.x = cx;
    pt.y = cy;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  const start = toSvg(e.clientX, e.clientY);
  const tr = nodeEl.getAttribute("transform") || "translate(0,0)";
  const m = tr.match(/translate\(([-\d.]+),\s*([-\d.]+)\)/);
  const origX = m ? parseFloat(m[1]) : start.x;
  const origY = m ? parseFloat(m[2]) : start.y;
  graphDrag = { nodeId, nodeKind, nodeEl, svg, toSvg, startX: start.x, startY: start.y, origX, origY, moved: false };
});

document.addEventListener("pointermove", (e) => {
  if (!graphDrag) return;
  const cur = graphDrag.toSvg(e.clientX, e.clientY);
  const dx = cur.x - graphDrag.startX;
  const dy = cur.y - graphDrag.startY;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) graphDrag.moved = true;
  if (!graphDrag.moved) return;

  const nx = Math.max(40, Math.min(860, graphDrag.origX + dx));
  const ny = Math.max(30, Math.min(510, graphDrag.origY + dy));
  graphDrag.nodeEl.setAttribute("transform", `translate(${nx.toFixed(1)}, ${ny.toFixed(1)})`);
  graphDragPositions.set(graphDrag.nodeId, { x: nx, y: ny });

  graphDrag.svg.querySelectorAll(`.graph-edge[data-src="${CSS.escape(graphDrag.nodeId)}"]`).forEach((ln) => {
    ln.setAttribute("x1", nx.toFixed(1));
    ln.setAttribute("y1", ny.toFixed(1));
  });
  graphDrag.svg.querySelectorAll(`.graph-edge[data-dst="${CSS.escape(graphDrag.nodeId)}"]`).forEach((ln) => {
    ln.setAttribute("x2", nx.toFixed(1));
    ln.setAttribute("y2", ny.toFixed(1));
  });
});

document.addEventListener("pointerup", () => {
  if (!graphDrag) return;
  const { nodeId, moved } = graphDrag;
  graphDrag = null;
  if (!moved) {
    state.graphSelectedId = state.graphSelectedId === nodeId ? null : nodeId;
    render();
  }
});

document.addEventListener("dblclick", (e) => {
  const nodeEl = e.target.closest("[data-graph-node]");
  if (!nodeEl) return;
  openEntity(nodeEl.dataset.graphKind, nodeEl.dataset.graphNode);
});

setupPinGate();
