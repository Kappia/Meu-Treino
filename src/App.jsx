import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Dumbbell, Plane, TrendingUp, Scale, User, Check, ChevronDown,
  RefreshCw, Plus, Trash2, Flame, Trophy, Calendar, Timer, Youtube, Activity, Download, Upload,
  Shield, Award, Zap, Star, Medal, Target, Crown, Clock, Database, X,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { ContaProvider, CartaoConta, BoasVindas } from "./Conta.jsx";
import { CartaoRanking } from "./Ranking.jsx";
import { SyncNuvem } from "./Sync.jsx";
import { PremiumProvider, usePremium, Cadeado, GRATIS } from "./Premium.jsx";
import { vibrarFimDescanso, manterTelaLigada, agendarAvisoDescanso, cancelarAvisoDescanso } from "./nativo.js";

/* ---------------------------------------------------------------
   PALETA — cores de anilhas olímpicas (25/20/15/10/5 kg)
--------------------------------------------------------------- */
const C = {
  bg: "#15161A",
  bg2: "#1C1E24",
  card: "#22252C",
  line: "#31353F",
  txt: "#EDEBE6",
  mut: "#8B8F9A",
  bar: "#6E7178",
  p25: "#D6342C",
  p20: "#1E63C8",
  p15: "#E5A812",
  p10: "#17925B",
  p5: "#E4E1D9",
  travel: "#C77DFF",
};

const GRUPOS = {
  peito:  { nome: "Peito",   cor: C.p25, alt: 78 },
  costas: { nome: "Costas",  cor: C.p20, alt: 72 },
  pernas: { nome: "Pernas",  cor: C.p15, alt: 66 },
  ombros: { nome: "Ombros",  cor: C.p10, alt: 60 },
  bracos: { nome: "Braços",  cor: C.p5,  alt: 54 },
};

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const TIPOS_CARDIO = [
  ["esteira", "Esteira"],
  ["bike", "Bike"],
  ["eliptico", "Elíptico"],
  ["escaladora", "Escaladora"],
];

const NIVEIS_INTENSIDADE = [
  ["baixa", "Baixa"],
  ["media", "Média"],
  ["alta", "Alta"],
];

// MET por aparelho e por nível de esforço autoavaliado — referência
// aproximada de compêndios de atividade física, não medição exata
const MET_CARDIO = {
  esteira: { baixa: 3.5, media: 6.0, alta: 9.5 },
  bike: { baixa: 4.0, media: 7.0, alta: 10.5 },
  eliptico: { baixa: 3.5, media: 5.0, alta: 7.5 },
  escaladora: { baixa: 5.0, media: 8.0, alta: 11.0 },
};
const MET_PADRAO = { baixa: 4.0, media: 6.0, alta: 9.0 };

function calcularCalorias(tipo, minutos, pesoKg, intensidade = "media") {
  const tabela = MET_CARDIO[tipo] || MET_PADRAO;
  const met = tabela[intensidade] ?? tabela.media;
  return Math.round(met * (pesoKg || 70) * (minutos / 60));
}

/* ---------------------------------------------------------------
   BANCO DE EXERCÍCIOS — adaptado a academias com máquinas guiadas
   (Matrix/Life Fitness: máquinas guiadas, crossover, gravitron,
   leg press, hack, cadeiras e halteres. Muitas unidades não têm
   rack para agachamento livre/terra com barra olímpica, por isso
   priorizamos Smith, hack e máquinas guiadas nesses movimentos.)
   t: C = composto, I = isolado | sub: bi/tri para braços
   eq: maquina = aparelho guiado/cabo | halteres | livre = barra livre | corpo
--------------------------------------------------------------- */
const POOL = {
  peito: [
    { n: "Supino reto máquina", t: "C", eq: "maquina" },
    { n: "Supino no Smith", t: "C", eq: "maquina" },
    { n: "Mergulho no gravitron (assistido)", t: "C", eq: "maquina" },
    { n: "Supino inclinado com halteres", t: "C", eq: "halteres" },
    { n: "Supino reto com halteres", t: "C", eq: "halteres" },
    { n: "Flexão de braço", t: "C", eq: "corpo" },
    { n: "Crossover na polia alta", t: "I", eq: "maquina" },
    { n: "Peck deck (voador)", t: "I", eq: "maquina" },
    { n: "Crossover na polia baixa", t: "I", eq: "maquina" },
    { n: "Pullover na polia alta", t: "I", eq: "maquina" },
    { n: "Crucifixo com halteres", t: "I", eq: "halteres" },
    { n: "Crucifixo inclinado com halteres", t: "I", eq: "halteres" },
  ],
  costas: [
    { n: "Puxada frontal na polia (pulldown)", t: "C", eq: "maquina" },
    { n: "Puxada supinada na polia", t: "C", eq: "maquina" },
    { n: "Barra fixa no gravitron (assistida)", t: "C", eq: "maquina" },
    { n: "Remada baixa no cabo (triângulo)", t: "C", eq: "maquina" },
    { n: "Remada máquina articulada", t: "C", eq: "maquina" },
    { n: "Remada cavalinho na polia", t: "C", eq: "maquina" },
    { n: "Remada unilateral com halter", t: "C", eq: "halteres" },
    { n: "Pulldown com braços estendidos", t: "I", eq: "maquina" },
    { n: "Pullover na polia alta", t: "I", eq: "maquina" },
    { n: "Face pull na polia", t: "I", eq: "maquina" },
    { n: "Hiperextensão (banco lombar)", t: "I", eq: "maquina" },
    { n: "Encolhimento com halteres", t: "I", eq: "halteres" },
  ],
  pernas: [
    { n: "Leg press 45°", t: "C", eq: "maquina", enfase: "quad_posterior" },
    { n: "Hack machine", t: "C", eq: "maquina", enfase: "quad_posterior" },
    { n: "Agachamento no Smith", t: "C", eq: "maquina", enfase: "quad_posterior" },
    { n: "Stiff com halteres (terra romeno)", t: "C", eq: "halteres", enfase: "quad_posterior" },
    { n: "Elevação pélvica (hip thrust)", t: "C", eq: "maquina", enfase: "gluteo" },
    { n: "Afundo com halteres", t: "C", eq: "halteres", enfase: "gluteo" },
    { n: "Cadeira extensora", t: "I", eq: "maquina", enfase: "quad_posterior" },
    { n: "Mesa flexora", t: "I", eq: "maquina", enfase: "quad_posterior" },
    { n: "Cadeira flexora", t: "I", eq: "maquina", enfase: "quad_posterior" },
    { n: "Cadeira abdutora", t: "I", eq: "maquina", enfase: "gluteo" },
    { n: "Panturrilha em pé (máquina)", t: "I", eq: "maquina", enfase: "geral" },
    { n: "Panturrilha sentado (máquina)", t: "I", eq: "maquina", enfase: "geral" },
    { n: "Cadeira adutora", t: "I", eq: "maquina", enfase: "geral" },
  ],
  ombros: [
    { n: "Desenvolvimento máquina", t: "C", eq: "maquina" },
    { n: "Desenvolvimento no Smith", t: "C", eq: "maquina" },
    { n: "Remada alta na polia", t: "C", eq: "maquina" },
    { n: "Desenvolvimento com halteres", t: "C", eq: "halteres" },
    { n: "Elevação lateral na polia", t: "I", eq: "maquina" },
    { n: "Crucifixo inverso (peck deck invertido)", t: "I", eq: "maquina" },
    { n: "Face pull na polia", t: "I", eq: "maquina" },
    { n: "Encolhimento na polia", t: "I", eq: "maquina" },
    { n: "Elevação lateral com halteres", t: "I", eq: "halteres" },
    { n: "Elevação frontal com halter", t: "I", eq: "halteres" },
  ],
  bracos: [
    { n: "Rosca Scott no cabo (banco Scott)", t: "C", eq: "maquina", sub: "bi" },
    { n: "Rosca inversa no cabo", t: "I", eq: "maquina", sub: "bi" },
    { n: "Rosca direta com barra", t: "C", eq: "livre", sub: "bi" },
    { n: "Rosca alternada com halteres", t: "C", eq: "halteres", sub: "bi" },
    { n: "Rosca martelo com halteres", t: "I", eq: "halteres", sub: "bi" },
    { n: "Rosca concentrada", t: "I", eq: "halteres", sub: "bi" },
    { n: "Tríceps máquina (aparelho guiado)", t: "C", eq: "maquina", sub: "tri" },
    { n: "Tríceps pulley com barra", t: "C", eq: "maquina", sub: "tri" },
    { n: "Mergulho no gravitron (assistido)", t: "C", eq: "maquina", sub: "tri" },
    { n: "Tríceps corda na polia", t: "I", eq: "maquina", sub: "tri" },
    { n: "Tríceps testa com halteres", t: "I", eq: "halteres", sub: "tri" },
    { n: "Tríceps francês com halter", t: "I", eq: "halteres", sub: "tri" },
  ],
};

/* Modo viagem — separado por equipamento disponível.
   grupo: peito/costas/pernas/ombros/bracos — usado pra focar um
   grupo por dia em viagens de 3+ dias; "geral" entra em qualquer foco */
const VIAGEM = {
  nenhum: [
    { n: "Flexão de braço", alvo: "Peito", grupo: "peito" },
    { n: "Flexão diamante", alvo: "Tríceps", grupo: "bracos" },
    { n: "Flexão inclinada (pés na cama)", alvo: "Peito alto", grupo: "peito" },
    { n: "Pike push-up", alvo: "Ombros", grupo: "ombros" },
    { n: "Agachamento livre", alvo: "Pernas", grupo: "pernas" },
    { n: "Agachamento búlgaro", alvo: "Pernas", grupo: "pernas" },
    { n: "Afundo caminhando", alvo: "Pernas", grupo: "pernas" },
    { n: "Ponte de glúteo", alvo: "Glúteo", grupo: "pernas" },
    { n: "Panturrilha em pé (unilateral)", alvo: "Panturrilha", grupo: "pernas" },
    { n: "Remada invertida na mesa", alvo: "Costas", grupo: "costas" },
    { n: "Superman", alvo: "Lombar", grupo: "costas" },
    { n: "Mergulho na cadeira", alvo: "Tríceps", grupo: "bracos" },
    { n: "Prancha", alvo: "Core", grupo: "geral" },
    { n: "Mountain climber", alvo: "Core", grupo: "geral" },
    { n: "Burpee", alvo: "Corpo todo", grupo: "geral" },
    { n: "Abdominal remador", alvo: "Core", grupo: "geral" },
  ],
  halteres: [
    { n: "Supino com halteres no chão", alvo: "Peito", grupo: "peito" },
    { n: "Crucifixo com halteres", alvo: "Peito", grupo: "peito" },
    { n: "Flexão de braço", alvo: "Peito", grupo: "peito" },
    { n: "Remada unilateral com halter", alvo: "Costas", grupo: "costas" },
    { n: "Remada curvada com halteres", alvo: "Costas", grupo: "costas" },
    { n: "Terra romeno com halteres", alvo: "Posterior", grupo: "costas" },
    { n: "Desenvolvimento com halteres", alvo: "Ombros", grupo: "ombros" },
    { n: "Elevação lateral", alvo: "Ombros", grupo: "ombros" },
    { n: "Encolhimento com halteres", alvo: "Trapézio", grupo: "ombros" },
    { n: "Agachamento goblet", alvo: "Pernas", grupo: "pernas" },
    { n: "Afundo com halteres", alvo: "Pernas", grupo: "pernas" },
    { n: "Rosca alternada", alvo: "Bíceps", grupo: "bracos" },
    { n: "Rosca martelo", alvo: "Bíceps", grupo: "bracos" },
    { n: "Tríceps francês", alvo: "Tríceps", grupo: "bracos" },
    { n: "Tríceps coice", alvo: "Tríceps", grupo: "bracos" },
    { n: "Prancha", alvo: "Core", grupo: "geral" },
  ],
  completa: [
    { n: "Supino com halteres", alvo: "Peito", grupo: "peito" },
    { n: "Crucifixo com halteres", alvo: "Peito", grupo: "peito" },
    { n: "Puxada frontal na polia", alvo: "Costas", grupo: "costas" },
    { n: "Remada baixa", alvo: "Costas", grupo: "costas" },
    { n: "Remada unilateral com halter", alvo: "Costas", grupo: "costas" },
    { n: "Desenvolvimento com halteres", alvo: "Ombros", grupo: "ombros" },
    { n: "Elevação lateral", alvo: "Ombros", grupo: "ombros" },
    { n: "Leg press", alvo: "Pernas", grupo: "pernas" },
    { n: "Agachamento goblet", alvo: "Pernas", grupo: "pernas" },
    { n: "Cadeira extensora", alvo: "Quadríceps", grupo: "pernas" },
    { n: "Mesa flexora", alvo: "Posterior", grupo: "pernas" },
    { n: "Panturrilha em pé", alvo: "Panturrilha", grupo: "pernas" },
    { n: "Rosca direta", alvo: "Bíceps", grupo: "bracos" },
    { n: "Tríceps na polia", alvo: "Tríceps", grupo: "bracos" },
    { n: "Prancha", alvo: "Core", grupo: "geral" },
  ],
};

/* ---------------------------------------------------------------
   MOTOR DE ROTINAS
--------------------------------------------------------------- */
function girar(arr, n) {
  const k = ((n % arr.length) + arr.length) % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

// escolhe `qtd` exercícios de um pool em camadas de prioridade:
// primeiro `prioridades` (ex.: ênfase de perna) combinada com máquina,
// depois `prioridades` sozinha, depois máquina sozinha, depois qualquer um.
// só desce pra camada seguinte se a anterior não tiver opção suficiente.
function selecionar(pool, ciclo, qtd, preferMaquina, prioridades = []) {
  if (qtd <= 0) return [];
  const eMaquina = (e) => e.eq === "maquina";
  const camadas = [
    ...(preferMaquina ? prioridades.map((p) => (e) => p(e) && eMaquina(e)) : []),
    ...prioridades,
    ...(preferMaquina ? [eMaquina] : []),
    () => true,
  ];

  let escolhidos = [];
  let restantes = pool;
  for (const filtro of camadas) {
    if (escolhidos.length >= qtd) break;
    const candidatos = restantes.filter(filtro);
    if (!candidatos.length) continue;
    const falta = qtd - escolhidos.length;
    const usados = girar(candidatos, ciclo * falta).slice(0, Math.min(falta, candidatos.length));
    escolhidos = [...escolhidos, ...usados];
    const usadosSet = new Set(usados);
    restantes = restantes.filter((e) => !usadosSet.has(e));
  }
  return escolhidos;
}

/* ---------------------------------------------------------------
   OBJETIVOS — cada um pesa diferente em reps/séries/descanso
--------------------------------------------------------------- */
const OBJETIVOS = {
  emagrecimento: {
    label: "Emagrecimento", cor: C.p20,
    resumo: "Descanso curto e reps altas — mais densidade pra gastar caloria",
    C: { reps: "15-20", series: 3, desc: 30 },
    I: { reps: "15-20", series: 3, desc: 30 },
  },
  definicao: {
    label: "Definição", cor: C.p15,
    resumo: "Reps moderadas-altas — mantém músculo enquanto perde gordura",
    C: { reps: "12-15", series: 3, desc: 45 },
    I: { reps: "12-15", series: 3, desc: 45 },
  },
  hipertrofia: {
    label: "Ganho de massa", cor: C.p25,
    resumo: "Faixa clássica de hipertrofia — volume moderado, carga alta",
    C: { reps: "8-12", series: 4, desc: 90 },
    I: { reps: "10-15", series: 3, desc: 60 },
  },
  forca: {
    label: "Força", cor: C.p10,
    resumo: "Poucas reps, carga alta, descanso longo",
    C: { reps: "4-6", series: 5, desc: 180 },
    I: { reps: "8-10", series: 3, desc: 90 },
  },
  resistencia: {
    label: "Resistência", cor: C.p5,
    resumo: "Reps muito altas — foco em fôlego muscular, não em carga",
    C: { reps: "15-20", series: 3, desc: 30 },
    I: { reps: "20-25", series: 3, desc: 25 },
  },
};
const LISTA_OBJETIVOS = Object.entries(OBJETIVOS).map(([id, o]) => [id, o.label]);

// descanso: automático (com um ajuste em segundos, herdado de versões antigas) ou
// um valor fixo escolhido pelo usuário — nesse caso o 2º argumento é { fixo: N }
function aplicarDescanso(base, ajuste) {
  if (ajuste && typeof ajuste === "object") return Math.max(15, ajuste.fixo);
  return Math.max(15, base + (ajuste || 0));
}

function prescricao(tipo, objetivo, idade, ajusteDescanso = 0) {
  const cfg = (OBJETIVOS[objetivo] || OBJETIVOS.hipertrofia)[tipo];
  let { reps, series, desc } = cfg;
  const veterano = idade >= 45;
  if (veterano) {
    desc += 30;
    if (objetivo === "forca" && tipo === "C") reps = "5-8";
  }
  desc = aplicarDescanso(desc, ajusteDescanso);
  return { reps, series, desc };
}

// tempo médio de execução de 1 série, incluindo troca de carga/ajuste de banco
const EXEC_C = 45; // composto: mais setup (barra, ajuste de banco)
const EXEC_I = 30; // isolado: mais rápido de ajustar

function custoExercicio(tipo, objetivo, idade, ajusteDescanso = 0) {
  const { series, desc } = prescricao(tipo, objetivo, idade, ajusteDescanso);
  const exec = tipo === "C" ? EXEC_C : EXEC_I;
  return series * exec + series * desc; // execução + descanso de cada série
}

function aquecimentoPara(minutos) {
  return minutos >= 40 ? 240 : minutos >= 25 ? 150 : 70;
}

// decide quantos exercícios compostos/isolados cabem no tempo disponível
function calcQtdExercicios(minutos, objetivo, idade, nivel, ajusteDescanso = 0) {
  const budget = Math.max(300, minutos * 60 - aquecimentoPara(minutos));
  const cC = custoExercicio("C", objetivo, idade, ajusteDescanso);
  const cI = custoExercicio("I", objetivo, idade, ajusteDescanso);
  const tetoNivel = nivel === "avancado" ? 7 : nivel === "iniciante" ? 5 : 6;

  let nC = 0, nI = 0, usado = 0, total = 0, vezComposto = true;
  while (total < tetoNivel) {
    const custo = vezComposto ? cC : cI;
    const cabe = usado + custo <= budget;
    const minimoGarantido = total < 2; // sempre tenta fechar pelo menos 2 exercícios
    if (!cabe && !minimoGarantido) break;
    usado += custo;
    vezComposto ? nC++ : nI++;
    total++;
    vezComposto = !vezComposto;
    if (!cabe) break; // usou o mínimo garantido mas já estourou — para aqui
  }
  return { nC: Math.max(nC, 1), nI };
}

// soma o tempo estimado (min) de uma lista de exercícios já montada
function estimarMinutos(exercicios, minutosBase) {
  const seg = exercicios.reduce((a, e) => {
    const exec = e.tipo === "I" ? EXEC_I : EXEC_C;
    return a + e.series * exec + e.series * e.desc;
  }, 0);
  return Math.round((seg + aquecimentoPara(minutosBase)) / 60);
}

function montarTreino(grupo, ciclo, nivel, objetivo, idade, minutos = 30, preferMaquina = true, enfasePernas = "padrao", ajusteDescanso = 0) {
  const pool = POOL[grupo];
  const { nC, nI } = calcQtdExercicios(minutos, objetivo, idade, nivel, ajusteDescanso);
  const prioridades =
    grupo === "pernas" && enfasePernas !== "padrao" ? [(e) => e.enfase === enfasePernas] : [];

  let escolhidos = [];
  if (grupo === "bracos") {
    const metade = Math.max(1, Math.round((nC + nI) / 2));
    ["bi", "tri"].forEach((s, i) => {
      const sub = pool.filter((e) => e.sub === s);
      escolhidos.push(...selecionar(sub, ciclo + i, metade, preferMaquina));
    });
    // intercala bíceps e tríceps
    const bi = escolhidos.filter((e) => e.sub === "bi");
    const tri = escolhidos.filter((e) => e.sub === "tri");
    escolhidos = bi.flatMap((e, i) => (tri[i] ? [e, tri[i]] : [e]));
  } else {
    const comp = pool.filter((e) => e.t === "C");
    const isol = pool.filter((e) => e.t === "I");
    escolhidos = [
      ...selecionar(comp, ciclo, nC, preferMaquina, prioridades),
      ...selecionar(isol, ciclo, nI, preferMaquina, prioridades),
    ];
  }

  return escolhidos.map((e) => ({ nome: e.n, tipo: e.t, eq: e.eq, ...prescricao(e.t, objetivo, idade, ajusteDescanso) }));
}

function montarViagem(equip, minutos, diaViagem, objetivo, idade, ajusteDescanso = 0, foco = null) {
  const pool = VIAGEM[equip];
  const qtd = minutos <= 20 ? 4 : minutos <= 30 ? 6 : 8;
  const prioridades = foco ? [(e) => e.grupo === foco] : [];
  const sel = selecionar(pool, diaViagem, qtd, false, prioridades);
  const series = minutos <= 20 ? 3 : 4;
  const repsPorObjetivo = {
    forca: "8-10", hipertrofia: "10-15", definicao: "12-15",
    emagrecimento: "15-20", resistencia: "18-22",
  };
  const reps = equip === "nenhum" ? "15-20" : (repsPorObjetivo[objetivo] || "10-15");
  const curto = objetivo === "emagrecimento" || objetivo === "resistencia";
  const desc = aplicarDescanso(curto ? 25 : minutos <= 20 ? 30 : idade >= 45 ? 75 : 60, ajusteDescanso);
  return sel.map((e) => ({ nome: e.n, alvo: e.alvo, series, reps, desc }));
}

/* ---------------------------------------------------------------
   DIVISÃO DA SEMANA — se adapta à quantidade de dias escolhidos
   5+ dias: um grupo por dia (na ordem do perfil; 6-7 repetem os primeiros)
   1-4 dias: junta grupos de forma equilibrada, sem repetir nenhum
--------------------------------------------------------------- */
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // segunda primeiro, domingo por último

const SPLITS_CURTOS = {
  1: [{ grupos: ["peito", "costas", "pernas", "ombros", "bracos"], nome: "Corpo inteiro", curto: "Tudo" }],
  2: [
    { grupos: ["peito", "costas", "ombros", "bracos"], nome: "Superior", curto: "Sup" },
    { grupos: ["pernas"], nome: "Pernas", curto: "Per" },
  ],
  3: [
    { grupos: ["peito", "ombros"], nome: "Peito + Ombros", curto: "P+O" },
    { grupos: ["costas", "bracos"], nome: "Costas + Braços", curto: "C+B" },
    { grupos: ["pernas"], nome: "Pernas", curto: "Per" },
  ],
  4: [
    { grupos: ["peito"], nome: "Peito", curto: "Pei" },
    { grupos: ["costas"], nome: "Costas", curto: "Cos" },
    { grupos: ["pernas"], nome: "Pernas", curto: "Per" },
    { grupos: ["ombros", "bracos"], nome: "Ombros + Braços", curto: "O+B" },
  ],
};

// devolve { [diaDaSemana]: { grupos, nome, curto, repeticao } }
function montarSplit(dias, ordem) {
  const lista = ORDEM_SEMANA.filter((d) => dias.includes(d));
  const n = lista.length;
  const m = {};
  if (n >= 5) {
    lista.forEach((d, i) => {
      const g = ordem[i % ordem.length];
      m[d] = { grupos: [g], nome: GRUPOS[g].nome, curto: GRUPOS[g].nome.slice(0, 3), repeticao: Math.floor(i / ordem.length) };
    });
  } else if (n >= 1) {
    const split = SPLITS_CURTOS[n];
    lista.forEach((d, i) => { m[d] = { ...split[i], repeticao: 0 }; });
  }
  return m;
}

// cor da anilha/barrinha: lisa se for 1 grupo, em faixas se forem vários
function fundoDoPlano(grupos) {
  const cores = grupos.map((g) => GRUPOS[g].cor);
  if (cores.length === 1) return cores[0];
  const n = cores.length;
  return `linear-gradient(to bottom, ${cores.map((c, k) => `${c} ${(k / n) * 100}% ${((k + 1) / n) * 100}%`).join(", ")})`;
}

// dia com mais de um grupo: divide o tempo entre eles e evita exercício repetido
function montarDia(grupos, ciclo, nivel, objetivo, idade, minutos, preferMaquina, enfasePernas, ajusteDescanso) {
  if (grupos.length === 1) {
    return montarTreino(grupos[0], ciclo, nivel, objetivo, idade, minutos, preferMaquina, enfasePernas, ajusteDescanso);
  }
  const minPorGrupo = minutos / grupos.length;
  const vistos = new Set();
  const lista = [];
  grupos.forEach((g) => {
    montarTreino(g, ciclo, nivel, objetivo, idade, minPorGrupo, preferMaquina, enfasePernas, ajusteDescanso).forEach((e) => {
      if (!vistos.has(e.nome)) { vistos.add(e.nome); lista.push(e); }
    });
  });
  return lista;
}

/* ---------------------------------------------------------------
   ABDOMINAIS — mini rotina opcional no fim do treino
   eq: corpo | halteres | maquina | iso = isométrico (reps = segundos)
--------------------------------------------------------------- */
const POOL_ABS = [
  { n: "Abdominal crunch no solo", eq: "corpo" },
  { n: "Elevação de pernas deitado", eq: "corpo" },
  { n: "Abdominal bicicleta", eq: "corpo" },
  { n: "Dead bug", eq: "corpo" },
  { n: "Mountain climber", eq: "corpo" },
  { n: "Abdominal remador", eq: "corpo" },
  { n: "Prancha", eq: "corpo", iso: true },
  { n: "Prancha lateral (cada lado)", eq: "corpo", iso: true },
  { n: "Russian twist com anilha ou halter", eq: "halteres" },
  { n: "Abdominal na polia alta (corda)", eq: "maquina" },
  { n: "Abdominal na máquina", eq: "maquina" },
];

// equip: "academia" (tudo) | "nenhum" | "halteres" | "completa" (modo viagem)
function montarAbdominais(semente, equip, ajusteDescanso = 0, excluir = []) {
  const liberado = (e) =>
    equip === "nenhum" ? e.eq === "corpo"
    : equip === "halteres" ? e.eq === "corpo" || e.eq === "halteres"
    : true;
  const pool = POOL_ABS.filter((e) => liberado(e) && !excluir.includes(e.n));
  const sel = girar(pool, semente * 3).slice(0, 3);
  // abdominais descansam pouco: mesmo com descanso fixo alto, no máximo 45s
  const desc = aplicarDescanso(20, ajusteDescanso && typeof ajusteDescanso === "object" ? { fixo: Math.min(ajusteDescanso.fixo, 45) } : ajusteDescanso);
  return sel.map((e) => ({
    nome: e.n, tipo: "I", eq: e.eq, series: 3, desc,
    reps: e.iso ? "30-45" : "15-20", unid: e.iso ? "s" : "r",
  }));
}

/* ---------------------------------------------------------------
   ARMAZENAMENTO
   Usa window.storage dentro do preview do Claude; fora daqui
   (app publicado, ex. Vercel) cai automaticamente pro localStorage
   do navegador, que é o que persiste os dados no celular.
--------------------------------------------------------------- */
const temStorageClaude = typeof window !== "undefined" && !!window.storage;

const store = {
  async get(key, fb) {
    try {
      if (temStorageClaude) {
        const r = await window.storage.get(key);
        return r && r.value ? JSON.parse(r.value) : fb;
      }
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fb;
    } catch {
      return fb;
    }
  },
  async set(key, val) {
    try {
      if (temStorageClaude) {
        await window.storage.set(key, JSON.stringify(val));
      } else {
        localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (e) {
      console.error("Falha ao salvar", key, e);
    }
  },
  async delete(key) {
    try {
      if (temStorageClaude) {
        await window.storage.delete(key);
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.error("Falha ao apagar", key, e);
    }
  },
};

/* ---------------------------------------------------------------
   UTILIDADES
--------------------------------------------------------------- */
// data LOCAL (não UTC): à noite no Brasil o UTC já é "amanhã", o que
// jogaria um treino das 21h+ pro dia seguinte e bagunçaria a sequência
const hoje = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const fmtData = (iso) => {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}`;
};
function inicioSemana(iso) {
  const d = new Date(iso + "T12:00:00");
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d.toISOString().slice(0, 10);
}
const nfmt = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/* ---------------------------------------------------------------
   GAMIFICAÇÃO
   Tudo é DERIVADO do histórico (treinos, cardios, pesos): nada novo é
   salvo. A cada render o histórico é "reproduzido" em ordem cronológica,
   então apagar um treino também desfaz o MX dele e o backup já cobre tudo.
--------------------------------------------------------------- */
const NIVEIS = [
  { kg: 0,  nome: "Barra vazia",    xp: 0,     cor: C.bar },
  { kg: 5,  nome: "Anilha de 5 kg",  xp: 300,   cor: C.p5 },
  { kg: 10, nome: "Anilha de 10 kg", xp: 1000,  cor: C.p10 },
  { kg: 15, nome: "Anilha de 15 kg", xp: 2500,  cor: C.p15 },
  { kg: 20, nome: "Anilha de 20 kg", xp: 5000,  cor: C.p20 },
  { kg: 25, nome: "Anilha de 25 kg", xp: 12000, cor: C.p25 },
];
const MX = { serie: 3, treino: 40, recorde: 25, semana: 50, cardio: 20, peso: 10 };

function nivelDoXp(xp) {
  let i = 0;
  NIVEIS.forEach((n, k) => { if (xp >= n.xp) i = k; });
  const atual = NIVEIS[i];
  const prox = NIVEIS[i + 1] || null;
  return {
    indice: i,
    atual,
    prox,
    faltam: prox ? prox.xp - xp : 0,
    pct: prox ? (xp - atual.xp) / (prox.xp - atual.xp) : 1,
  };
}

function somarDias(iso, n) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// semana começa na segunda (igual ao resto do app), sem passar por UTC
function segundaDe(iso) {
  const d = new Date(iso + "T12:00:00");
  return somarDias(iso, -((d.getDay() + 6) % 7));
}

function calcularGamificacao(treinos, cardios, pesos, metaDias, dataHoje = hoje()) {
  const meta = Math.min(7, Math.max(1, metaDias || 5));
  const ts = [...treinos].sort((a, b) => a.data.localeCompare(b.data) || (a.id || 0) - (b.id || 0));

  const maxPorEx = {};        // maior carga já levantada por exercício
  const porTreino = {};       // detalhe de MX de cada treino
  const diasPorSemana = {};   // segunda -> Set de datas treinadas
  let xpTreinos = 0;
  let nRecordes = 0;
  let volumeTotal = 0;
  let temViagem = false;

  ts.forEach((t) => {
    const sem = segundaDe(t.data);
    if (!diasPorSemana[sem]) diasPorSemana[sem] = new Set();
    const set = diasPorSemana[sem];

    let series = 0;
    const recordes = [];
    (t.exercicios || []).forEach((e) => {
      series += (e.series || []).length;
      const mx = (e.series || []).reduce((a, s) => Math.max(a, +s.kg || 0), 0);
      const prev = maxPorEx[e.nome];
      // só é recorde se já existia uma marca anterior (a 1ª vez é só a base)
      if (mx > 0 && prev !== undefined && mx > prev) recordes.push({ nome: e.nome, kg: mx });
      if (mx > (prev || 0)) maxPorEx[e.nome] = mx;
    });

    // o treino que faz a semana bater a meta leva o bônus
    const antes = set.size;
    set.add(t.data);
    const bateuMeta = antes < meta && set.size >= meta;

    const d = {
      series,
      xpSeries: series * MX.serie,
      base: MX.treino,
      recordes,
      xpRecordes: recordes.length * MX.recorde,
      semana: bateuMeta ? MX.semana : 0,
    };
    d.xp = d.xpSeries + d.base + d.xpRecordes + d.semana;
    porTreino[t.id] = d;
    xpTreinos += d.xp;
    nRecordes += recordes.length;
    volumeTotal += t.volume || 0;
    if (t.viagem) temViagem = true;
  });

  // cardio: 20 por sessão + 1 a cada 5 min (até 60 min)
  const xpCardio = (cardios || []).reduce(
    (a, c) => a + MX.cardio + Math.floor(Math.min(+c.minutos || 0, 60) / 5), 0);

  // peso: 10 MX por semana em que houve pesagem (evita "farmar" pesando todo dia)
  const semPeso = new Set((pesos || []).map((p) => segundaDe(p.data)));
  const xpPeso = semPeso.size * MX.peso;

  const xp = xpTreinos + xpCardio + xpPeso;

  // MX ganhos na semana atual (segunda a domingo) — usado no ranking semanal
  const semHoje = segundaDe(dataHoje);
  const xpSemana =
    ts.reduce((a, t) => a + (segundaDe(t.data) === semHoje ? (porTreino[t.id]?.xp || 0) : 0), 0) +
    (cardios || []).reduce((a, c) => a + (segundaDe(c.data) === semHoje ? MX.cardio + Math.floor(Math.min(+c.minutos || 0, 60) / 5) : 0), 0) +
    ((pesos || []).some((p) => segundaDe(p.data) === semHoje) ? MX.peso : 0);

  // --- sequência semanal com escudo ---
  const semanasOrdenadas = Object.keys(diasPorSemana).sort();
  let seq = 0, melhor = 0, escudos = 0, usados = 0, semanasCheias = 0;
  if (semanasOrdenadas.length) {
    const processa = (met) => {
      if (met) {
        seq++; semanasCheias++;
        if (seq > melhor) melhor = seq;
        if (seq % 4 === 0 && escudos < 1) escudos++;   // 1 escudo a cada 4 seguidas (máx. 1)
      } else if (escudos > 0) {
        escudos--; usados++;                            // o escudo cobre a semana perdida
      } else {
        seq = 0;
      }
    };
    for (let w = semanasOrdenadas[0]; w < semHoje; w = somarDias(w, 7)) {
      processa((diasPorSemana[w]?.size || 0) >= meta);
    }
    // semana em andamento: só conta se já bateu a meta (nunca quebra a sequência)
    if ((diasPorSemana[semHoje]?.size || 0) >= meta) processa(true);
  }

  const diasSemana = Array.from({ length: 7 }, (_, i) => {
    const iso = somarDias(semHoje, i);
    return { iso, feito: !!diasPorSemana[semHoje]?.has(iso), hoje: iso === dataHoje };
  });
  const feitosSemana = diasPorSemana[semHoje]?.size || 0;

  const nivel = nivelDoXp(xp);

  // --- conquistas ---
  const nTreinos = ts.length;
  const nCardios = (cardios || []).length;
  const nPesagens = new Set((pesos || []).map((p) => p.data)).size;
  const defs = [
    { id: "t1",    nome: "Primeiro treino",   desc: "Registre 1 treino",         atual: nTreinos, alvo: 1,  icone: "Dumbbell" },
    { id: "t10",   nome: "Pegando ritmo",     desc: "10 treinos",                atual: nTreinos, alvo: 10, icone: "Zap" },
    { id: "t50",   nome: "Veterano",          desc: "50 treinos",                atual: nTreinos, alvo: 50, icone: "Medal" },
    { id: "pr1",   nome: "Primeiro recorde",  desc: "Bata 1 recorde de carga",   atual: nRecordes, alvo: 1,  icone: "Trophy" },
    { id: "pr10",  nome: "Quebrador",         desc: "10 recordes de carga",      atual: nRecordes, alvo: 10, icone: "Award" },
    { id: "sem1",  nome: "Semana cheia",      desc: "Bata a meta de uma semana", atual: semanasCheias, alvo: 1, icone: "Target" },
    { id: "seq4",  nome: "Mês de ferro",      desc: "4 semanas seguidas",        atual: melhor, alvo: 4,  icone: "Flame" },
    { id: "vol10", nome: "10 toneladas",      desc: "Levante 10 t no total",     atual: Math.floor(volumeTotal / 1000), alvo: 10, icone: "Star" },
    { id: "car10", nome: "Fôlego de aço",     desc: "10 sessões de cardio",      atual: nCardios, alvo: 10, icone: "Activity" },
    { id: "peso4", nome: "Na balança",        desc: "4 pesagens",                atual: nPesagens, alvo: 4, icone: "Scale" },
    { id: "viaj",  nome: "Treino na estrada", desc: "Treine no modo viagem",     atual: temViagem ? 1 : 0, alvo: 1, icone: "Plane" },
    { id: "nv25",  nome: "Anilha de 25",      desc: "Chegue ao nível máximo",    atual: nivel.indice, alvo: NIVEIS.length - 1, icone: "Crown" },
  ].map((c) => ({ ...c, ok: c.atual >= c.alvo }));

  return {
    xp,
    xpSemana,
    nivel,
    recordes: nRecordes,
    maxPorEx,
    porTreino,
    streak: { atual: seq, melhor, escudos, usados },
    semana: { feitos: feitosSemana, meta, dias: diasSemana },
    conquistas: defs,
  };
}

// cria (uma vez) o contexto de áudio — precisa nascer dentro de um gesto
// do usuário (ex.: o toque que inicia o descanso) pra não ser bloqueado
// pelas políticas de autoplay do navegador
function criarAudioContext() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    return Ctx ? new Ctx() : null;
  } catch {
    return null;
  }
}

// dois bipes curtos — som de alerta de fim de descanso
function tocarBipDescanso(ctx) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    // arpejo ascendente de 3 notas em onda quadrada — mais harmônicos que
    // um seno puro, corta melhor por cima de música/fala no fone
    const notas = [740, 932, 1174];
    notas.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  } catch (e) {
    console.error("Som indisponível", e);
  }
}

// monta um link de busca no YouTube filtrado por vídeos curtos (< 4 min)
function linkYoutube(nomeExercicio) {
  const q = encodeURIComponent(`${nomeExercicio} como fazer execução`);
  return `https://www.youtube.com/results?search_query=${q}&sp=EgIYAQ%3D%3D`;
}

/* ---------------------------------------------------------------
   CSS
--------------------------------------------------------------- */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Anton&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

.gym * { box-sizing: border-box; }
.gym {
  font-family: 'IBM Plex Sans', system-ui, sans-serif;
  background: ${C.bg}; color: ${C.txt};
  min-height: 100vh; width: 100%;
  padding-bottom: 84px;
  -webkit-font-smoothing: antialiased;
}
.gym h1,.gym h2,.gym h3 { margin: 0; }
.disp { font-family: 'Anton', Impact, sans-serif; letter-spacing: .02em; text-transform: uppercase; font-weight: 400; }
.mono { font-family: 'IBM Plex Mono', monospace; font-variant-numeric: tabular-nums; }
.wrap { max-width: 620px; margin: 0 auto; padding: 0 16px; }

.eyebrow { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: ${C.mut}; font-weight: 600; }

.card { background: ${C.card}; border: 1px solid ${C.line}; border-radius: 14px; }

/* --- rack de anilhas (a semana) --- */
.rack { position: relative; display: flex; align-items: center; justify-content: space-between; height: 96px; padding: 0 4px; }
.rack-bar { position: absolute; left: 0; right: 0; top: 50%; height: 7px; margin-top: -14px; background: linear-gradient(${C.bar}, #4A4D55); border-radius: 4px; }
.plate-col { position: relative; background: none; border: 0; padding: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 7px; flex: 1; -webkit-tap-highlight-color: transparent; }
.plate { width: 30px; border-radius: 7px; display: flex; align-items: center; justify-content: center; transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease; }
.plate span { font-family: 'Anton', sans-serif; font-size: 13px; color: rgba(0,0,0,.55); transform: rotate(-90deg); }
.plate-col[data-on="0"] .plate { opacity: .3; }
.plate-col[data-hoje="1"] .plate { transform: scale(1.1); box-shadow: 0 0 0 3px ${C.bg}, 0 0 0 5px currentColor; }
.plate-lbl { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: ${C.mut}; font-weight: 600; }
.plate-col[data-hoje="1"] .plate-lbl { color: ${C.txt}; }

/* --- botões --- */
.btn { font-family: inherit; font-size: 14px; font-weight: 600; border-radius: 11px; border: 1px solid ${C.line};
       background: ${C.card}; color: ${C.txt}; padding: 12px 16px; cursor: pointer; transition: .15s;
       display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.btn:hover { border-color: #4A4F5A; }
.btn-full { width: 100%; }
.btn-p { background: ${C.txt}; color: ${C.bg}; border-color: ${C.txt}; }
.btn-p:hover { background: #fff; }
.btn-sm { padding: 8px 12px; font-size: 13px; border-radius: 9px; }
.btn:focus-visible, .chip:focus-visible, input:focus-visible { outline: 2px solid ${C.p15}; outline-offset: 2px; }

.chip { font-family: inherit; font-size: 13px; font-weight: 500; padding: 9px 13px; border-radius: 999px;
        border: 1px solid ${C.line}; background: ${C.bg2}; color: ${C.mut}; cursor: pointer; transition: .15s; }
.chip[data-on="1"] { background: ${C.txt}; color: ${C.bg}; border-color: ${C.txt}; }

input.f { font-family: 'IBM Plex Mono', monospace; background: ${C.bg2}; border: 1px solid ${C.line};
          color: ${C.txt}; border-radius: 10px; padding: 11px 12px; font-size: 15px; width: 100%; }
input.f::placeholder { color: #5C606B; }

/* --- exercício --- */
.ex { border-bottom: 1px solid ${C.line}; }
.ex:last-child { border-bottom: 0; }
.ex-top { display: flex; align-items: center; gap: 12px; padding: 14px 15px; cursor: pointer; }
.ex-num { font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: ${C.mut}; width: 18px; flex-shrink: 0; }
.ex-nome { font-size: 15px; font-weight: 600; line-height: 1.25; }
.ex-meta { font-size: 12px; color: ${C.mut}; margin-top: 3px; font-family: 'IBM Plex Mono', monospace; }
.ex-body { padding: 0 15px 15px 45px; }
.serie-row { display: grid; grid-template-columns: 26px 1fr 1fr 42px; gap: 8px; align-items: center; margin-bottom: 8px; }
.serie-n { font-family: 'IBM Plex Mono', monospace; font-size: 12px; color: ${C.mut}; }
.chk { width: 40px; height: 40px; border-radius: 10px; border: 1px solid ${C.line}; background: ${C.bg2};
       display: flex; align-items: center; justify-content: center; cursor: pointer; }
.chk[data-on="1"] { background: ${C.p10}; border-color: ${C.p10}; }

/* --- navegação --- */
.nav { position: fixed; bottom: 0; left: 0; right: 0; background: rgba(21,22,26,.94);
       backdrop-filter: blur(12px); border-top: 1px solid ${C.line}; display: flex; z-index: 20;
       padding-bottom: env(safe-area-inset-bottom); }
.nav button { flex: 1; background: none; border: 0; padding: 11px 0 13px; color: ${C.mut}; cursor: pointer;
              display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: inherit; font-size: 10px;
              font-weight: 600; letter-spacing: .05em; text-transform: uppercase; transition: .15s; }
.nav button[data-on="1"] { color: ${C.txt}; }

.stat { padding: 13px; text-align: left; }
.stat-v { font-family: 'Anton', sans-serif; font-size: 26px; line-height: 1; }
.stat-l { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: ${C.mut}; margin-top: 6px; font-weight: 600; }

.banner { border-radius: 14px; padding: 13px 15px; display: flex; gap: 11px; align-items: center; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.grid3 { display: grid; grid-template-columns: repeat(3,1fr); gap: 10px; }

.vid-btn { width: 34px; height: 34px; border-radius: 9px; border: 1px solid ${C.line}; background: ${C.bg2};
           display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: .15s;
           text-decoration: none; color: inherit; }
.vid-btn:hover { border-color: #D93025; color: #D93025; }

/* --- gamificação --- */
.xpbar { height: 8px; border-radius: 4px; background: ${C.bg2}; overflow: hidden; }
.xpbar > div { height: 100%; border-radius: 4px; transition: width .5s ease; }
.toast { position: fixed; left: 50%; bottom: calc(76px + env(safe-area-inset-bottom)); transform: translateX(-50%);
         z-index: 30; padding: 10px 16px; border-radius: 999px; font-size: 13px; font-weight: 700;
         display: flex; align-items: center; gap: 8px; white-space: nowrap; max-width: calc(100vw - 32px);
         box-shadow: 0 8px 24px rgba(0,0,0,.45); animation: subir .22s ease-out; }
.toast-xp { background: ${C.card}; border: 1px solid ${C.line}; color: ${C.txt}; }
.toast-pr { background: ${C.p15}; color: #1a1300; }
@keyframes subir { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
.dia-pill { flex: 1; height: 34px; border-radius: 9px; border: 1px solid ${C.line}; background: ${C.bg2};
            display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 600; color: ${C.mut}; }
.dia-pill[data-on="1"] { background: ${C.p10}; border-color: ${C.p10}; color: #fff; }
.dia-pill[data-hoje="1"] { border-color: ${C.txt}; }

/* --- perfil em cards + janela de edição --- */
.perfil-card { padding: 14px 10px; text-align: center; cursor: pointer; color: inherit; font-family: inherit; min-width: 0; }
.perfil-card:hover { border-color: #4A4F5A; }
.sheet-bd { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.6); display: flex; align-items: flex-end; justify-content: center; }
.sheet { width: 100%; max-width: 620px; background: ${C.bg2}; border: 1px solid ${C.line}; border-bottom: 0;
         border-radius: 20px 20px 0 0; padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
         max-height: 88vh; max-height: 88dvh; display: flex; flex-direction: column; animation: subirSheet .22s ease-out; }
.sheet-grip { width: 38px; height: 4px; border-radius: 2px; background: ${C.line}; margin: 0 auto 12px; flex-shrink: 0; }
.sheet-body { overflow-y: auto; flex: 1; min-height: 0; padding-bottom: 2px; -webkit-overflow-scrolling: touch; }
@keyframes subirSheet { from { transform: translateY(40px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

@media (prefers-reduced-motion: reduce) { .gym * { transition: none !important; animation: none !important; } }
`;

/* ---------------------------------------------------------------
   APP
--------------------------------------------------------------- */
export default function App() {
  const [carregando, setCarregando] = useState(true);
  const [perfil, setPerfil] = useState(null);
  const [treinos, setTreinos] = useState([]);
  const [pesos, setPesos] = useState([]);
  const [cardios, setCardios] = useState([]);
  const [sessao, setSessao] = useState(null);   // treino em andamento salvo (séries já marcadas)
  const [aba, setAba] = useState("treino");
  const [comecou, setComecou] = useState(false); // saiu da tela de boas-vindas

  useEffect(() => {
    (async () => {
      const [p, t, w, c, ses] = await Promise.all([
        store.get("gym:perfil", null),
        store.get("gym:treinos", []),
        store.get("gym:pesos", []),
        store.get("gym:cardios", []),
        store.get("gym:sessao", null),
      ]);
      setPerfil(p);
      setTreinos(t || []);
      setPesos(w || []);
      setCardios(c || []);
      setSessao(ses);
      setCarregando(false);
    })();
  }, []);

  // ao trocar de aba, volta ao topo da nova tela
  useEffect(() => { try { window.scrollTo(0, 0); } catch {} }, [aba]);

  const salvarPerfil = (p) => { setPerfil(p); store.set("gym:perfil", p); };
  const salvarTreinos = (t) => { setTreinos(t); store.set("gym:treinos", t); };
  const salvarPesos = (w) => { setPesos(w); store.set("gym:pesos", w); };
  const salvarCardios = (c) => { setCardios(c); store.set("gym:cardios", c); };

  // dado vindo da nuvem (sincronização): grava no estado e no aparelho
  const aplicarNuvem = (chave, valor) => {
    if (chave === "perfil") salvarPerfil(valor);
    else if (chave === "treinos") salvarTreinos(valor || []);
    else if (chave === "pesos") salvarPesos(valor || []);
    else if (chave === "cardios") salvarCardios(valor || []);
  };

  // gamificação: derivada do histórico, recalculada quando ele muda
  const metaDias = perfil?.dias?.length || 5;
  const gami = useMemo(
    () => calcularGamificacao(treinos, cardios, pesos, metaDias),
    [treinos, cardios, pesos, metaDias]
  );
  const calcGami = (ts) => calcularGamificacao(ts, cardios, pesos, metaDias);

  return (
    <div className="gym">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <ContaProvider>
      <PremiumProvider>
      <SyncNuvem carregando={carregando} dados={{ perfil, treinos, pesos, cardios }} aplicar={aplicarNuvem}>
      {carregando ? (
        <div className="wrap" style={{ paddingTop: 80, textAlign: "center", color: C.mut }}>
          Carregando seus dados…
        </div>
      ) : !perfil ? (
        comecou ? <Onboarding onPronto={salvarPerfil} /> : <BoasVindas onComecar={() => setComecou(true)} />
      ) : (
        <>
          {/* o Treino fica SEMPRE montado (só escondido) — assim o que você marcou,
              o cronômetro de descanso e o dia selecionado não se perdem ao trocar de aba */}
          <div style={{ display: aba === "treino" ? "block" : "none" }}>
            <Treino perfil={perfil} treinos={treinos} salvarTreinos={salvarTreinos} salvarPerfil={salvarPerfil}
              gami={gami} calcGami={calcGami} sessaoInicial={sessao} />
          </div>
          {aba === "cardio" && <Cardio perfil={perfil} cardios={cardios} salvarCardios={salvarCardios} />}
          {aba === "progresso" && <Progresso perfil={perfil} treinos={treinos} salvarTreinos={salvarTreinos} gami={gami} />}
          {aba === "peso" && <Peso perfil={perfil} pesos={pesos} salvarPesos={salvarPesos} salvarPerfil={salvarPerfil} />}
          {aba === "perfil" && (
            <Perfil perfil={perfil} salvarPerfil={salvarPerfil}
              treinos={treinos} salvarTreinos={salvarTreinos}
              pesos={pesos} salvarPesos={salvarPesos}
              cardios={cardios} salvarCardios={salvarCardios} gami={gami} />
          )}
          <nav className="nav">
            {[
              ["treino", "Treino", Dumbbell],
              ["cardio", "Cardio", Activity],
              ["progresso", "Progresso", TrendingUp],
              ["peso", "Peso", Scale],
              ["perfil", "Perfil", User],
            ].map(([id, lbl, Ico]) => (
              <button key={id} data-on={aba === id ? 1 : 0} onClick={() => setAba(id)}>
                <Ico size={19} strokeWidth={2} />
                {lbl}
              </button>
            ))}
          </nav>
        </>
      )}
      </SyncNuvem>
      </PremiumProvider>
      </ContaProvider>
    </div>
  );
}

/* ---------------------------------------------------------------
   ONBOARDING
--------------------------------------------------------------- */
function Onboarding({ onPronto }) {
  const prem = usePremium();
  const [f, setF] = useState({
    nome: "", idade: "", peso: "", altura: "",
    nivel: "intermediario", objetivo: "hipertrofia",
    dias: [1, 2, 3, 4, 5], minutosTreino: 30, prefMaquina: true, enfasePernas: "padrao", ajusteDescanso: 0, viagem: null, abdominais: true,
    ordem: ["peito", "costas", "pernas", "ombros", "bracos"],
  });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const toggleDia = (d) => {
    const tem = f.dias.includes(d);
    if (tem) set("dias", f.dias.filter((x) => x !== d));
    else set("dias", [...f.dias, d].sort((a, b) => a - b));
  };

  const valido = f.nome.trim().length > 0 && f.idade > 12 && f.peso > 25 && f.altura > 100 && f.dias.length >= 1;

  return (
    <div className="wrap" style={{ paddingTop: 44, paddingBottom: 40 }}>
      <div className="eyebrow">Vamos montar sua ficha</div>
      <h1 className="disp" style={{ fontSize: 40, lineHeight: 0.95, marginTop: 10 }}>
        Seus dias.<br />Seu treino.<br />Sem repetir.
      </h1>
      <p style={{ color: C.mut, fontSize: 14, lineHeight: 1.6, marginTop: 14 }}>
        Preciso de alguns dados para calcular séries, repetições e descanso. Dá para mudar tudo depois.
      </p>

      <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 14 }}>
        <Campo label="Nome">
          <input className="f" value={f.nome} placeholder="Gustavo"
            style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}
            onChange={(e) => set("nome", e.target.value)} />
        </Campo>
        <div className="grid3">
          <Campo label="Idade">
            <input className="f" inputMode="numeric" value={f.idade} placeholder="34"
              onChange={(e) => set("idade", e.target.value.replace(/\D/g, ""))} />
          </Campo>
          <Campo label="Peso (kg)">
            <input className="f" inputMode="decimal" value={f.peso} placeholder="78"
              onChange={(e) => set("peso", e.target.value.replace(",", "."))} />
          </Campo>
          <Campo label="Altura (cm)">
            <input className="f" inputMode="numeric" value={f.altura} placeholder="176"
              onChange={(e) => set("altura", e.target.value.replace(/\D/g, ""))} />
          </Campo>
        </div>

        <Campo label="Experiência">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[["iniciante", "Iniciante"], ["intermediario", "Intermediário"], ["avancado", "Avançado"]].map(([v, l]) => (
              <button key={v} className="chip" data-on={f.nivel === v ? 1 : 0} onClick={() => set("nivel", v)}>{l}</button>
            ))}
          </div>
        </Campo>

        <Campo label="Objetivo">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {LISTA_OBJETIVOS.map(([v, l]) => (
              <button key={v} className="chip" data-on={f.objetivo === v ? 1 : 0} onClick={() => set("objetivo", v)}>{l}</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: C.mut, marginTop: 7, lineHeight: 1.5 }}>
            {OBJETIVOS[f.objetivo].resumo}
          </div>
        </Campo>

        <Campo label="Tempo disponível para musculação por dia">
          <div style={{ display: "flex", gap: 8 }}>
            {[20, 30, 45, 60].map((m) => {
              const trava = prem.gratis && m !== GRATIS.minutosPadrao;
              return (
                <button key={m} className="chip" style={{ flex: 1 }}
                  data-on={(prem.gratis ? m === GRATIS.minutosPadrao : f.minutosTreino === m) ? 1 : 0}
                  onClick={() => (trava ? prem.abrirPaywall("tempo") : set("minutosTreino", m))}>
                  {trava && <Cadeado size={11} style={{ marginRight: 4 }} />}{m} min
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 12, color: C.mut, marginTop: 7, lineHeight: 1.5 }}>
            Sem contar o cardio — é só o tempo de musculação. Ajusto a quantidade de exercícios pra caber nisso.
          </div>
        </Campo>

        <Campo label={`Dias de treino — escolha de 1 a 7 (${f.dias.length})`}>
          <div style={{ display: "flex", gap: 6 }}>
            {DIAS.map((d, i) => (
              <button key={i} className="chip" style={{ flex: 1, padding: "9px 0" }}
                data-on={f.dias.includes(i) ? 1 : 0} onClick={() => toggleDia(i)}>{d}</button>
            ))}
          </div>
        </Campo>
      </div>

      <div style={{ fontSize: 12, color: C.mut, marginTop: 22, lineHeight: 1.55 }}>
        As rotinas são sugestões gerais e não substituem a orientação de um médico ou educador físico.
        Ao continuar, você declara ter lido o{" "}
        <a href="/aviso-saude.html" target="_blank" rel="noopener noreferrer" style={{ color: C.p15 }}>Aviso de saúde</a>
        {" "}e a{" "}
        <a href="/privacidade.html" target="_blank" rel="noopener noreferrer" style={{ color: C.p15 }}>Política de privacidade</a>.
      </div>

      <button className="btn btn-p btn-full" style={{ marginTop: 14, opacity: valido ? 1 : 0.4 }}
        disabled={!valido}
        onClick={() =>
          onPronto({
            ...f,
            nome: f.nome.trim() || "Atleta",
            idade: +f.idade, peso: +f.peso, altura: +f.altura,
            inicio: hoje(), ciclosExtras: 0,
          })
        }>
        Gerar minha rotina
      </button>
    </div>
  );
}

function Campo({ label, children }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------
   ABA TREINO
--------------------------------------------------------------- */
function Treino({ perfil, treinos, salvarTreinos, salvarPerfil, gami, calcGami, sessaoInicial }) {
  const prem = usePremium();
  const hj = new Date();
  const [diaSel, setDiaSel] = useState(hj.getDay());
  const [configurandoViagem, setConfigurandoViagem] = useState(false);
  const [dataInicioForm, setDataInicioForm] = useState(hoje());
  const [dataFimForm, setDataFimForm] = useState(hoje());
  const [equip, setEquip] = useState("nenhum");
  const [minutos, setMinutos] = useState(30);
  const [log, setLog] = useState({});
  const [aberto, setAberto] = useState(0);
  const [salvo, setSalvo] = useState(false);
  const [descanso, setDescanso] = useState(null);
  const [absAberto, setAbsAberto] = useState(false);
  const [aviso, setAviso] = useState(null);        // toast: "+3 MX" ou "Novo recorde"
  const [resumoXp, setResumoXp] = useState(null);  // card de MX ao concluir
  const audioCtxRef = useRef(null);

  // sessão em andamento: séries marcadas por rotina (chave), guardadas também no
  // armazenamento pra sobreviver ao celular fechar o app. Vale só pro dia de hoje.
  const sessoesRef = useRef(sessaoInicial && sessaoInicial.data === hoje() ? { ...sessaoInicial.logs } : {});
  const logRef = useRef({});
  const chaveRef = useRef("");

  // a viagem fica ativa sozinha durante o período salvo no perfil —
  // sobrevive a fechar o app e volta ao normal sozinha ao passar do fim
  const viagemInfo = useMemo(() => {
    const v = perfil.viagem;
    if (!v) return null;
    if (hoje() < v.inicio || hoje() > v.fim) return null;
    const diasTotal = Math.round((new Date(v.fim + "T12:00:00") - new Date(v.inicio + "T12:00:00")) / 864e5) + 1;
    const diaIndex = Math.round((new Date(hoje() + "T12:00:00") - new Date(v.inicio + "T12:00:00")) / 864e5);
    return { ...v, diasTotal, diaIndex };
  }, [perfil.viagem]);
  const viagem = !!viagemInfo;

  // limpa do perfil uma viagem que já passou, pra não ficar lixo salvo
  useEffect(() => {
    if (perfil.viagem && hoje() > perfil.viagem.fim) {
      salvarPerfil({ ...perfil, viagem: null });
    }
  }, [perfil]);

  const focoDoDia = useMemo(() => {
    if (!viagemInfo || viagemInfo.diasTotal < 3) return null;
    return perfil.ordem[viagemInfo.diaIndex % perfil.ordem.length];
  }, [viagemInfo, perfil.ordem]);

  const iniciarViagem = () => {
    if (!dataInicioForm || !dataFimForm || dataFimForm < dataInicioForm) return;
    salvarPerfil({ ...perfil, viagem: { inicio: dataInicioForm, fim: dataFimForm } });
    setConfigurandoViagem(false);
  };
  const encerrarViagem = () => salvarPerfil({ ...perfil, viagem: null });

  const ciclo = useMemo(() => {
    const dias = Math.floor((new Date(hoje()) - new Date(perfil.inicio)) / 864e5);
    return Math.max(0, Math.floor(dias / prem.diasCiclo)) + (perfil.ciclosExtras || 0);
  }, [perfil, prem.diasCiclo]);

  const mapaDias = useMemo(() => montarSplit(perfil.dias, perfil.ordem), [perfil.dias, perfil.ordem]);

  const plano = mapaDias[diaSel];
  const grupo = plano?.grupos?.[0];

  // plano grátis: tempo de treino e descanso ficam no padrão (Premium escolhe)
  const minTreino = prem.gratis ? GRATIS.minutosPadrao : perfil.minutosTreino || 30;
  const minutosBase = viagem ? minutos : minTreino;

  // descanso escolhido no perfil: valor fixo (ex.: 90s) ou automático (+ ajuste antigo)
  const ajusteDesc = useMemo(
    () => (prem.gratis ? 0 : perfil.descansoFixo ? { fixo: perfil.descansoFixo } : perfil.ajusteDescanso || 0),
    [perfil.descansoFixo, perfil.ajusteDescanso, prem.gratis]
  );

  const exercicios = useMemo(() => {
    if (viagem) return montarViagem(equip, minutos, viagemInfo.diaIndex, perfil.objetivo, perfil.idade, ajusteDesc, focoDoDia);
    if (!plano) return [];
    return montarDia(plano.grupos, ciclo + plano.repeticao, perfil.nivel, perfil.objetivo, perfil.idade, minTreino, perfil.prefMaquina !== false, perfil.enfasePernas || "padrao", ajusteDesc);
  }, [viagem, viagemInfo, focoDoDia, equip, minutos, plano, ciclo, perfil]);

  // mini rotina opcional de abdominais no fim do treino (não entra no tempo de musculação)
  const abdominais = useMemo(() => {
    if (perfil.abdominais === false || !exercicios.length) return [];
    const semente = viagemInfo ? viagemInfo.diaIndex + 1 : ciclo * 7 + diaSel + 1;
    return montarAbdominais(semente, viagem ? equip : "academia", ajusteDesc, exercicios.map((e) => e.nome));
  }, [perfil.abdominais, ajusteDesc, exercicios, viagem, viagemInfo, equip, ciclo, diaSel]);
  const minutosAbs = Math.round(abdominais.reduce((a, e) => a + e.series * (EXEC_I + e.desc), 0) / 60);

  const minutosEstimados = useMemo(
    () => (exercicios.length ? estimarMinutos(exercicios, minutosBase) : 0),
    [exercicios, minutosBase]
  );

  // último desempenho por exercício (série completa, pra pré-preencher)
  const ultimos = useMemo(() => {
    const m = {};
    [...treinos].sort((a, b) => a.data.localeCompare(b.data)).forEach((t) =>
      t.exercicios.forEach((e) => {
        const val = e.series.filter((s) => s.kg > 0 || s.reps > 0);
        if (val.length) m[e.nome] = { data: t.data, series: val, melhor: val.reduce((a, b) => (b.kg > a.kg ? b : a)) };
      })
    );
    return m;
  }, [treinos]);

  useEffect(() => { setSalvo(false); setAberto(0); setDescanso(null); setAbsAberto(false); setResumoXp(null); }, [diaSel, viagem, equip, minutos]);

  // some sozinho: o recorde fica um pouco mais na tela que o "+3 MX"
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), aviso.tipo === "pr" ? 3800 : 1500);
    return () => clearTimeout(id);
  }, [aviso]);

  // descanso baseado em horário real (não em contagem por setTimeout) —
  // assim, mesmo que a tela bloqueada congele o JS por um tempo, ao
  // reabrir o app o valor se corrige sozinho e o alerta dispara na hora
  const [tique, setTique] = useState(0);
  const restanteDescanso = descanso ? Math.max(0, Math.ceil((descanso.fim - Date.now()) / 1000)) : 0;

  useEffect(() => {
    if (!descanso) return;
    const id = setInterval(() => setTique((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [descanso]);

  // recalcula assim que a aba volta a ficar visível/em foco — é o que
  // corrige o cronômetro depois da tela ter ficado bloqueada
  useEffect(() => {
    const aoRetomar = () => { if (document.visibilityState === "visible") setTique((n) => n + 1); };
    document.addEventListener("visibilitychange", aoRetomar);
    window.addEventListener("focus", aoRetomar);
    return () => {
      document.removeEventListener("visibilitychange", aoRetomar);
      window.removeEventListener("focus", aoRetomar);
    };
  }, []);

  // dispara o alerta quando o tempo realmente zera — inclusive "atrasado",
  // se a tela tiver ficado bloqueada até passar do horário previsto
  useEffect(() => {
    if (descanso && restanteDescanso <= 0) {
      vibrarFimDescanso();
      tocarBipDescanso(audioCtxRef.current);
      setDescanso(null);
    }
  }, [restanteDescanso, descanso]);

  const iniciarDescanso = (segundos, nomeExercicio) => {
    if (!audioCtxRef.current) audioCtxRef.current = criarAudioContext();
    setDescanso({ fim: Date.now() + segundos * 1000, total: segundos, exercicio: nomeExercicio });
    agendarAvisoDescanso(segundos, nomeExercicio); // só no app das lojas
  };
  // descanso acabou ou foi pulado: cancela o aviso agendado
  useEffect(() => { if (!descanso) cancelarAvisoDescanso(); }, [descanso]);

  // identifica "qual rotina está na tela" (modo, dia e exercícios) — só restauramos
  // as séries marcadas se for exatamente a mesma rotina
  const chaveSessao = useMemo(
    () => [
      viagem ? "v" : "n", diaSel,
      ...exercicios.map((e) => `${e.nome}:${e.series}`), "|",
      ...abdominais.map((e) => `${e.nome}:${e.series}`),
    ].join("~"),
    [viagem, diaSel, exercicios, abdominais]
  );
  chaveRef.current = chaveSessao;

  const persistirSessoes = () => {
    const logs = sessoesRef.current;
    if (Object.keys(logs).length) store.set("gym:sessao", { data: hoje(), logs });
    else store.delete("gym:sessao");
  };
  const guardarSessao = (novoLog) => {
    const algumOk = Object.values(novoLog).some((arr) => (arr || []).some((x) => x?.ok));
    if (algumOk) sessoesRef.current[chaveRef.current] = novoLog;
    else delete sessoesRef.current[chaveRef.current];
    persistirSessoes();
  };

  // pré-preenche kg/reps com a última vez que cada exercício foi feito —
  // ou, se essa rotina já tinha séries marcadas hoje, restaura o que estava marcado
  useEffect(() => {
    const salvaNaSessao = sessoesRef.current[chaveSessao];
    if (salvaNaSessao) { setLog(salvaNaSessao); return; }
    const inicial = {};
    [...exercicios, ...abdominais].forEach((e) => {
      const ult = ultimos[e.nome];
      if (!ult) return;
      inicial[e.nome] = Array.from({ length: e.series }).map((_, i) => {
        const s = ult.series[i] || ult.series[ult.series.length - 1];
        return s ? { kg: String(s.kg), reps: String(s.reps), ok: false } : { kg: "", reps: "", ok: false };
      });
    });
    setLog(inicial);
  }, [chaveSessao, ultimos]);

  logRef.current = log;
  const setSerie = (ex, i, campo, v) => {
    const base = logRef.current;
    const arr = [...(base[ex] || [])];
    arr[i] = { ...(arr[i] || { kg: "", reps: "", ok: false }), [campo]: v };
    const novo = { ...base, [ex]: arr };
    logRef.current = novo;
    setLog(novo);
    guardarSessao(novo);
  };

  const volume = Object.values(log).flat().filter((s) => s?.ok).reduce((a, s) => a + (+s?.kg || 0) * (+s?.reps || 0), 0);
  const seriesFeitas = Object.values(log).flat().filter((s) => s?.ok).length;
  // app das lojas: mantém a tela acesa enquanto há treino em andamento
  const treinando = !!descanso || (seriesFeitas > 0 && !salvo);
  useEffect(() => { manterTelaLigada(treinando); }, [treinando]);
  useEffect(() => () => { manterTelaLigada(false); }, []);

  // exercícios em que a carga marcada hoje já passou o recorde histórico
  // (a 1ª vez que se faz um exercício só cria a base — não conta como recorde)
  const recordesAoVivo = useMemo(() => {
    const set = new Set();
    Object.entries(log).forEach(([nome, series]) => {
      const hist = gami.maxPorEx[nome];
      if (hist === undefined) return;
      const mx = (series || []).filter((s) => s?.ok).reduce((a, s) => Math.max(a, +s.kg || 0), 0);
      if (mx > hist) set.add(nome);
    });
    return set;
  }, [log, gami]);

  // chamado ao marcar uma série: decide entre "+3 MX" e "Novo recorde"
  const avisarSerie = (nome, idx, kgTexto) => {
    const kg = +kgTexto || 0;
    const hist = gami.maxPorEx[nome];
    const outras = (log[nome] || []).filter((s, k) => k !== idx && s?.ok).reduce((a, s) => Math.max(a, +s.kg || 0), 0);
    if (hist !== undefined && kg > hist && kg > outras) {
      setAviso({ id: Date.now(), tipo: "pr", txt: `Novo recorde! ${nome} · ${kg} kg` });
    } else {
      setAviso({ id: Date.now(), tipo: "xp", txt: `+${MX.serie} MX` });
    }
  };

  const concluir = () => {
    const exs = [...exercicios, ...abdominais]
      .map((e) => ({
        nome: e.nome,
        series: (log[e.nome] || []).filter((s) => s && s.ok).map((s) => ({ kg: +s.kg || 0, reps: +s.reps || 0 })),
      }))
      .filter((e) => e.series.length);
    if (!exs.length) return;
    const novo = { id: Date.now(), data: hoje(), grupo: viagem ? "viagem" : grupo, rotulo: viagem ? null : plano?.nome, ciclo, viagem, exercicios: exs, volume };
    const todos = [...treinos, novo];
    delete sessoesRef.current[chaveSessao];   // treino concluído: não há mais nada em andamento
    persistirSessoes();
    salvarTreinos(todos);

    // resumo de MX: compara o antes e o depois do histórico
    const depois = calcGami(todos);
    const d = depois.porTreino[novo.id];
    setResumoXp({
      ...d,
      xpTotal: depois.xp,
      nivel: depois.nivel,
      subiu: depois.nivel.indice > gami.nivel.indice,
      streak: depois.streak,
      infoSemana: depois.semana,
      novas: depois.conquistas.filter((c) => c.ok && !gami.conquistas.find((a) => a.id === c.id)?.ok),
    });
    setAviso(null);
    setSalvo(true);
  };

  const linhaExercicio = (e, i) => {
              const ult = ultimos[e.nome];
              const abertoAqui = aberto === i;
              return (
                <div className="ex" key={e.nome + i}>
                  <div className="ex-top" onClick={() => setAberto(abertoAqui ? -1 : i)}>
                    <div className="ex-num mono">{String(i + 1).padStart(2, "0")}</div>
                    <div style={{ flex: 1 }}>
                      <div className="ex-nome">{e.nome}</div>
                      <div className="ex-meta">
                        {e.series} × {e.reps}{e.unid === "s" ? "s" : ""} · {e.desc}s descanso{e.alvo ? ` · ${e.alvo}` : ""}
                        {e.eq && e.eq !== "maquina" && (
                          <span style={{ color: C.p15 }}> · {e.eq === "halteres" ? "halteres" : e.eq === "livre" ? "barra livre" : "peso do corpo"}</span>
                        )}
                        {recordesAoVivo.has(e.nome) && (
                          <span style={{ color: C.p15, fontWeight: 600 }}> · recorde!</span>
                        )}
                      </div>
                    </div>
                    {prem.gratis ? (
                      <button className="vid-btn" aria-label={`Vídeo de ${e.nome} (Premium)`}
                        onClick={(ev) => { ev.stopPropagation(); prem.abrirPaywall("video"); }}>
                        <Cadeado size={16} />
                      </button>
                    ) : (
                    <a className="vid-btn" aria-label={`Ver vídeo de ${e.nome} no YouTube`}
                      href={linkYoutube(e.nome)} target="_blank" rel="noopener noreferrer"
                      onClick={(ev) => ev.stopPropagation()}>
                      <Youtube size={17} />
                    </a>
                    )}
                    <ChevronDown size={17} color={C.mut}
                      style={{ transform: abertoAqui ? "rotate(180deg)" : "none", transition: ".2s", flexShrink: 0 }} />
                  </div>

                  {abertoAqui && (
                    <div className="ex-body">
                      {ult && (
                        <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginBottom: 11 }}>
                          Último ({fmtData(ult.data)}): {ult.melhor.kg}kg × {ult.melhor.reps}
                        </div>
                      )}
                      <div className="serie-row" style={{ marginBottom: 6 }}>
                        <div />
                        <div className="eyebrow" style={{ fontSize: 10 }}>Carga kg</div>
                        <div className="eyebrow" style={{ fontSize: 10 }}>{e.unid === "s" ? "Seg" : "Reps"}</div>
                        <div />
                      </div>
                      {Array.from({ length: e.series }).map((_, s) => {
                        const v = (log[e.nome] || [])[s] || {};
                        return (
                          <div className="serie-row" key={s}>
                            <div className="serie-n">{s + 1}</div>
                            <input className="f mono" inputMode="decimal" placeholder={ult ? String(ult.melhor.kg) : "—"}
                              value={v.kg || ""} onChange={(ev) => setSerie(e.nome, s, "kg", ev.target.value.replace(",", "."))} />
                            <input className="f mono" inputMode="numeric" placeholder={e.reps.split("-")[0]}
                              value={v.reps || ""} onChange={(ev) => setSerie(e.nome, s, "reps", ev.target.value.replace(/\D/g, ""))} />
                            <div className="chk" data-on={v.ok ? 1 : 0} onClick={() => {
                              const marcando = !v.ok;
                              setSerie(e.nome, s, "ok", marcando);
                              if (marcando) {
                                avisarSerie(e.nome, s, v.kg);
                                iniciarDescanso(e.desc, e.nome);
                              }
                            }}>
                              <Check size={17} color={v.ok ? "#fff" : C.mut} strokeWidth={3} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
  };

  return (
    <div className="wrap" style={{ paddingTop: 26 }}>
      <div className="row">
        <div>
          <div className="eyebrow">Ciclo {ciclo + 1} · Semana {Math.floor(((new Date(hoje()) - new Date(perfil.inicio)) / 864e5 % prem.diasCiclo) / 7) + 1} de {prem.diasCiclo / 7}</div>
          <h1 className="disp" style={{ fontSize: 27, marginTop: 5 }}>Olá, {perfil.nome}</h1>
          <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 6, display: "flex", alignItems: "center", gap: 7 }}>
            <Anilha cor={gami.nivel.atual.cor} size={14} />
            {gami.nivel.atual.nome} · {nfmt(gami.xp)} MX
            {gami.streak.atual > 0 && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: C.p15 }}>
                · <Flame size={12} /> {gami.streak.atual}
              </span>
            )}
          </div>
        </div>
        <button className="btn btn-sm" title="Trocar exercícios agora"
          onClick={() => (prem.gratis ? prem.abrirPaywall("ciclo") : salvarPerfil({ ...perfil, ciclosExtras: (perfil.ciclosExtras || 0) + 1 }))}>
          {prem.gratis ? <Cadeado size={14} /> : <RefreshCw size={14} />} Trocar
        </button>
      </div>

      {/* SIGNATURE: a semana como uma barra carregada */}
      <div className="rack" style={{ marginTop: 14 }}>
        <div className="rack-bar" />
        {DIAS.map((d, i) => {
          const pl = mapaDias[i];
          return (
            <button key={i} className="plate-col" data-on={pl ? 1 : 0} data-hoje={diaSel === i ? 1 : 0}
              style={{ color: pl ? GRUPOS[pl.grupos[0]].cor : C.line }}
              onClick={() => setDiaSel(i)}
              aria-label={pl ? `${d} — ${pl.nome}` : `${d} — descanso`}>
              <div className="plate" style={{
                height: pl ? Math.max(...pl.grupos.map((g) => GRUPOS[g].alt)) : 26,
                background: pl ? fundoDoPlano(pl.grupos) : C.line,
              }}>
                {pl && <span>{pl.curto}</span>}
              </div>
              <div className="plate-lbl">{d}</div>
            </button>
          );
        })}
      </div>

      {/* modo viagem */}
      {viagem ? (
        <div className="banner" style={{
          width: "100%", marginTop: 8, textAlign: "left",
          background: "rgba(199,125,255,.14)", border: `1px solid ${C.travel}`,
        }}>
          <Plane size={18} color={C.travel} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.travel }}>
              Viagem — dia {viagemInfo.diaIndex + 1} de {viagemInfo.diasTotal}
            </div>
            <div style={{ fontSize: 12, color: C.mut, marginTop: 2 }}>
              {fmtData(viagemInfo.inicio)} até {fmtData(viagemInfo.fim)}
              {focoDoDia ? ` · Foco de hoje: ${GRUPOS[focoDoDia].nome}` : " · Corpo inteiro"}
            </div>
          </div>
          <button className="btn btn-sm" onClick={encerrarViagem}>Encerrar</button>
        </div>
      ) : configurandoViagem ? (
        <div className="card" style={{ marginTop: 8, padding: 14, borderColor: C.travel }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 11 }}>
            <Plane size={17} color={C.travel} />
            <div style={{ fontSize: 14, fontWeight: 600, color: C.travel }}>Configurar viagem</div>
          </div>
          <div className="grid2">
            <Campo label="Início">
              <input type="date" className="f mono" value={dataInicioForm} min={hoje()}
                onChange={(e) => {
                  setDataInicioForm(e.target.value);
                  if (dataFimForm < e.target.value) setDataFimForm(e.target.value);
                }} />
            </Campo>
            <Campo label="Fim">
              <input type="date" className="f mono" value={dataFimForm} min={dataInicioForm}
                onChange={(e) => setDataFimForm(e.target.value)} />
            </Campo>
          </div>
          <div style={{ fontSize: 12, color: C.mut, marginTop: 10, lineHeight: 1.5 }}>
            Com 3 dias ou mais, cada dia foca um grupo muscular diferente, igual à rotina normal. Menos que isso, treino de corpo inteiro.
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => setConfigurandoViagem(false)}>Cancelar</button>
            <button className="btn btn-p" style={{ flex: 1 }} onClick={iniciarViagem}>Iniciar viagem</button>
          </div>
        </div>
      ) : (
        <button className="banner" onClick={() => { if (prem.gratis) { prem.abrirPaywall("viagem"); return; } setConfigurandoViagem(true); setDataInicioForm(hoje()); setDataFimForm(hoje()); }}
          style={{ width: "100%", marginTop: 8, cursor: "pointer", textAlign: "left", background: "rgba(23,146,91,.12)", border: `1px solid ${C.p10}` }}>
          <Plane size={18} color={C.p10} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.travel, display: "flex", alignItems: "center", gap: 6 }}>Modo viagem{prem.gratis && <Cadeado size={13} />}</div>
            <div style={{ fontSize: 12, color: C.mut, marginTop: 2 }}>Defina as datas pra rotinas adaptadas ao hotel</div>
          </div>
        </button>
      )}

      {viagem && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 11 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 7 }}>O que tem disponível hoje</div>
            <div style={{ display: "flex", gap: 7 }}>
              {[["nenhum", "Só o corpo"], ["halteres", "Halteres"], ["completa", "Academia"]].map(([v, l]) => (
                <button key={v} className="chip" style={{ flex: 1 }} data-on={equip === v ? 1 : 0} onClick={() => setEquip(v)}>{l}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 7 }}>Tempo que você tem</div>
            <div style={{ display: "flex", gap: 7 }}>
              {[20, 30, 45].map((m) => (
                <button key={m} className="chip" style={{ flex: 1 }} data-on={minutos === m ? 1 : 0} onClick={() => setMinutos(m)}>{m} min</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* título do treino */}
      <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", gap: 10 }}>
        <div style={{ width: 4, height: 26, borderRadius: 2, background: viagem ? (focoDoDia ? GRUPOS[focoDoDia].cor : C.travel) : plano ? fundoDoPlano(plano.grupos) : C.line }} />
        <h2 className="disp" style={{ fontSize: 25 }}>
          {viagem ? (focoDoDia ? GRUPOS[focoDoDia].nome : "Corpo inteiro") : plano ? plano.nome : "Descanso"}
        </h2>
        <span className="mono" style={{ fontSize: 12, color: C.mut }}>
          {exercicios.length ? `${exercicios.length} ex. · ≈${minutosEstimados}min` : ""}
        </span>
      </div>

      {!exercicios.length ? (
        <div className="card" style={{ marginTop: 12, padding: 22, textAlign: "center" }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Dia livre</div>
          <div style={{ fontSize: 13, color: C.mut, marginTop: 6, lineHeight: 1.5 }}>
            Descanso faz parte do treino. Se quiser treinar mesmo assim, toque numa anilha acima ou ligue o modo viagem.
          </div>
        </div>
      ) : (
        <>
          <div className="card" style={{ marginTop: 12 }}>
            {exercicios.map((e, i) => linhaExercicio(e, i))}
          </div>

          {abdominais.length > 0 && (
            <div className="card" style={{ marginTop: 12 }}>
              <button onClick={() => setAbsAberto(!absAberto)}
                style={{
                  width: "100%", background: "none", border: 0, color: "inherit", cursor: "pointer",
                  textAlign: "left", fontFamily: "inherit", padding: "14px 15px",
                  display: "flex", alignItems: "center", gap: 12,
                }}>
                <div style={{ flex: 1 }}>
                  <div className="ex-nome">
                    Abdominais <span style={{ color: C.mut, fontWeight: 500 }}>· opcional</span>
                  </div>
                  <div className="ex-meta">{abdominais.length} exercícios · ≈{minutosAbs} min</div>
                </div>
                <ChevronDown size={17} color={C.mut}
                  style={{ transform: absAberto ? "rotate(180deg)" : "none", transition: ".2s", flexShrink: 0 }} />
              </button>
              {absAberto && (
                <div style={{ borderTop: `1px solid ${C.line}` }}>
                  {abdominais.map((e, k) => linhaExercicio(e, exercicios.length + k))}
                </div>
              )}
            </div>
          )}

          <div className="card" style={{ marginTop: 12, padding: 13 }}>
            <div className="row">
              <div style={{ display: "flex", gap: 20 }}>
                <div>
                  <div className="disp" style={{ fontSize: 21 }}>{nfmt(volume)}<span style={{ fontSize: 12, color: C.mut }}> kg</span></div>
                  <div className="stat-l">Volume de hoje</div>
                </div>
                <div>
                  <div className="disp" style={{ fontSize: 21 }}>{seriesFeitas}</div>
                  <div className="stat-l">Séries feitas</div>
                </div>
              </div>
              {descanso ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                  <button onClick={() => setDescanso(null)} aria-label="Pular descanso"
                    style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: "50%",
                      background: `conic-gradient(${C.p10} ${(1 - restanteDescanso / descanso.total) * 360}deg, ${C.line} 0deg)`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: "50%", background: C.card,
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>{restanteDescanso}</span>
                      </div>
                    </div>
                  </button>
                  <span className="stat-l" style={{ fontSize: 9 }}>Descanso</span>
                </div>
              ) : (
                <Timer size={20} color={C.mut} />
              )}
            </div>
          </div>

          {resumoXp && <ResumoXp r={resumoXp} />}

          <button className="btn btn-p btn-full" style={{ marginTop: 12, marginBottom: 20, opacity: salvo ? 0.5 : 1 }}
            onClick={concluir} disabled={salvo}>
            {salvo ? <><Check size={16} /> Treino registrado</> : "Concluir treino"}
          </button>
        </>
      )}

      {aviso && (
        <div key={aviso.id} className={`toast ${aviso.tipo === "pr" ? "toast-pr" : "toast-xp"}`} role="status">
          {aviso.tipo === "pr" ? <Trophy size={16} /> : <Zap size={14} color={C.p15} />}
          {aviso.txt}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   GAMIFICAÇÃO — peças visuais
--------------------------------------------------------------- */
const ICONES_CONQUISTA = { Dumbbell, Zap, Medal, Trophy, Award, Target, Flame, Star, Activity, Scale, Plane, Crown };

// disco de anilha: a "moeda" do app
function Anilha({ cor, size = 56, apagada = false }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: cor, flexShrink: 0,
      display: "flex", alignItems: "center", justifyContent: "center",
      boxShadow: `inset 0 0 0 ${Math.max(1, size * 0.07)}px rgba(0,0,0,.2)`,
      opacity: apagada ? 0.28 : 1,
    }}>
      <div style={{ width: size * 0.26, height: size * 0.26, borderRadius: "50%", background: C.card }} />
    </div>
  );
}

function BarraXp({ pct, cor }) {
  return (
    <div className="xpbar" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(2, Math.min(100, pct * 100))}%`, background: cor }} />
    </div>
  );
}

// aparece logo depois de "Concluir treino"
function ResumoXp({ r }) {
  const prem = usePremium();
  const linhas = [
    [`${r.series} séries × ${MX.serie}`, r.xpSeries],
    ["Treino completo", r.base],
    ...r.recordes.map((x) => [`Recorde · ${x.nome} (${x.kg} kg)`, MX.recorde]),
    ...(r.semana ? [["Meta da semana batida", r.semana]] : []),
  ];
  const n = r.nivel;
  return (
    <div className="card" style={{ marginTop: 12, padding: 16, borderColor: C.p15 }}>
      <div className="row">
        <div>
          <div className="eyebrow">Treino concluído</div>
          <div className="disp" style={{ fontSize: 34, color: C.p15, marginTop: 4 }}>+{r.xp} MX</div>
        </div>
        <Anilha cor={n.atual.cor} size={52} />
      </div>

      <div style={{ marginTop: 12 }}>
        {linhas.map(([txt, v], i) => (
          <div key={i} className="row" style={{ padding: "5px 0", fontSize: 13, borderTop: i ? `1px solid ${C.line}` : "none" }}>
            <span style={{ color: C.mut }}>{txt}</span>
            <span className="mono" style={{ fontWeight: 600 }}>+{v}</span>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 14 }}>
        <BarraXp pct={n.pct} cor={n.prox ? n.prox.cor : n.atual.cor} />
        <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 7 }}>
          {nfmt(r.xpTotal)} MX · {n.prox ? `faltam ${nfmt(n.faltam)} pra ${n.prox.kg} kg` : "nível máximo"}
        </div>
      </div>

      {r.subiu && (
        <div className="banner" style={{ marginTop: 12, background: "rgba(229,168,18,.14)", border: `1px solid ${C.p15}` }}>
          <Trophy size={18} color={C.p15} />
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>Subiu de nível! Agora você é {n.atual.nome}.</div>
        </div>
      )}

      {r.novas.filter((c) => prem.conquistaLiberada(c.id)).map((c) => {
        const Ico = ICONES_CONQUISTA[c.icone] || Star;
        return (
          <div key={c.id} className="banner" style={{ marginTop: 10, background: C.bg2, border: `1px solid ${C.line}` }}>
            <Ico size={18} color={C.p15} />
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Conquista: {c.nome}</div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 2 }}>{c.desc}</div>
            </div>
          </div>
        );
      })}

      {r.streak.atual > 0 && (
        <div style={{ fontSize: 12, color: C.mut, marginTop: 12 }}>
          Sequência: {r.streak.atual} {r.streak.atual === 1 ? "semana" : "semanas"} · esta semana {r.infoSemana.feitos}/{r.infoSemana.meta} treinos
        </div>
      )}
    </div>
  );
}

// cards de nível, sequência e conquistas — topo da aba Progresso
function PainelGamificacao({ gami }) {
  const prem = usePremium();
  const n = gami.nivel;
  const s = gami.streak;
  const sem = gami.semana;
  const letras = ["S", "T", "Q", "Q", "S", "S", "D"];
  const liberadas = gami.conquistas.filter((c) => prem.conquistaLiberada(c.id));
  const feitas = liberadas.filter((c) => c.ok).length;

  return (
    <>
      {/* nível */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Anilha cor={n.atual.cor} size={64} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="eyebrow">Nível {n.indice + 1} de {NIVEIS.length}</div>
            <div className="disp" style={{ fontSize: 23, marginTop: 3 }}>{n.atual.nome}</div>
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <BarraXp pct={n.pct} cor={n.prox ? n.prox.cor : n.atual.cor} />
          <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 7 }}>
            {nfmt(gami.xp)} MX · {n.prox ? `faltam ${nfmt(n.faltam)} pra ${n.prox.kg} kg` : "nível máximo"}
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.mut, marginTop: 12, lineHeight: 1.5 }}>
          MX = Malhix Pontos. Você ganha treinando, no cardio e ao se pesar.
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
          {NIVEIS.map((nv, i) => (
            <div key={nv.kg} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
              <Anilha cor={nv.cor} size={i === n.indice ? 34 : 28} apagada={i > n.indice} />
              <span className="mono" style={{ fontSize: 10, color: i === n.indice ? C.txt : C.mut }}>
                {nv.kg === 0 ? "barra" : `${nv.kg}`}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* sequência semanal */}
      <div className="card" style={{ marginTop: 12, padding: 16 }}>
        <div className="row">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Flame size={22} color={s.atual > 0 ? C.p15 : C.mut} />
            <div>
              <div className="eyebrow" style={{ fontSize: 10 }}>Sequência semanal</div>
              <div className="disp" style={{ fontSize: 22, marginTop: 3 }}>
                {s.atual} {s.atual === 1 ? "semana" : "semanas"}
              </div>
              <div className="mono" style={{ fontSize: 11, color: C.mut, marginTop: 3 }}>
                melhor: {s.melhor} · esta semana {sem.feitos}/{sem.meta}
              </div>
            </div>
          </div>
          <div title="Um escudo salva sua sequência se você perder uma semana"
            style={{
              display: "flex", alignItems: "center", gap: 5, padding: "6px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0,
              border: `1px solid ${s.escudos ? C.p20 : C.line}`, color: s.escudos ? C.p20 : C.mut,
              background: s.escudos ? "rgba(30,99,200,.14)" : "transparent",
            }}>
            <Shield size={14} /> {s.escudos ? "1 escudo" : "sem escudo"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
          {sem.dias.map((d, i) => (
            <div key={d.iso} className="dia-pill" data-on={d.feito ? 1 : 0} data-hoje={d.hoje ? 1 : 0}
              aria-label={`${DIAS[(i + 1) % 7]}${d.feito ? " — treinou" : ""}`}>
              {d.feito ? <Check size={14} strokeWidth={3} /> : letras[i]}
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12, color: C.mut, marginTop: 12, lineHeight: 1.5 }}>
          Bata a meta de treinos da semana ({sem.meta}) pra manter a sequência e ganhar +{MX.semana} MX.
          A cada 4 semanas seguidas você ganha 1 escudo, que cobre uma semana perdida.
        </div>
      </div>

      {/* conquistas */}
      <div className="row" style={{ marginTop: 22, marginBottom: 10 }}>
        <div className="eyebrow">Conquistas</div>
        <div className="mono" style={{ fontSize: 12, color: C.mut }}>{feitas}/{liberadas.length}{prem.gratis ? ` · +${gami.conquistas.length - liberadas.length} Premium` : ""}</div>
      </div>
      <div className="grid3">
        {gami.conquistas.map((c) => {
          const Ico = ICONES_CONQUISTA[c.icone] || Star;
          if (!prem.conquistaLiberada(c.id)) {
            return (
              <button key={c.id} className="card" onClick={() => prem.abrirPaywall("conquistas")}
                style={{ padding: "13px 8px", textAlign: "center", opacity: 0.55, cursor: "pointer", font: "inherit", color: "inherit" }}>
                <div style={{ width: 38, height: 38, borderRadius: "50%", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", background: C.bg2 }}>
                  <Cadeado size={18} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, marginTop: 8, lineHeight: 1.2 }}>{c.nome}</div>
                <div className="mono" style={{ fontSize: 10, color: C.mut, marginTop: 4 }}>Premium</div>
              </button>
            );
          }
          return (
            <div key={c.id} className="card" style={{ padding: "13px 8px", textAlign: "center", opacity: c.ok ? 1 : 0.5, borderColor: c.ok ? C.p15 : C.line }}>
              <div style={{
                width: 38, height: 38, borderRadius: "50%", margin: "0 auto",
                display: "flex", alignItems: "center", justifyContent: "center",
                background: c.ok ? "rgba(229,168,18,.16)" : C.bg2,
              }}>
                <Ico size={19} color={c.ok ? C.p15 : C.mut} />
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, marginTop: 8, lineHeight: 1.2 }}>{c.nome}</div>
              <div className="mono" style={{ fontSize: 10, color: C.mut, marginTop: 4, lineHeight: 1.3 }}>
                {c.ok ? "desbloqueada" : `${Math.min(c.atual, c.alvo)}/${c.alvo}`}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------
   ABA PROGRESSO
--------------------------------------------------------------- */
function Progresso({ perfil, treinos, salvarTreinos, gami }) {
  const prem = usePremium();
  // plano grátis: só os últimos 3 meses aparecem (o resto fica guardado, só oculto)
  const vis = useMemo(() => (prem.corte ? treinos.filter((t) => t.data >= prem.corte) : treinos), [treinos, prem.corte]);
  const ocultos = treinos.length - vis.length;
  const semanas = useMemo(() => {
    const m = {};
    treinos.forEach((t) => {
      const k = inicioSemana(t.data);
      m[k] = (m[k] || 0) + t.volume;
    });
    const hojeSem = inicioSemana(hoje());
    const out = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date(hojeSem + "T12:00:00");
      d.setDate(d.getDate() - i * 7);
      const k = d.toISOString().slice(0, 10);
      out.push({ sem: fmtData(k), volume: Math.round(m[k] || 0) });
    }
    return out;
  }, [treinos]);

  const semanaAtual = treinos.filter((t) => inicioSemana(t.data) === inicioSemana(hoje()));
  const volTotal = treinos.reduce((a, t) => a + t.volume, 0);

  const recordes = useMemo(() => {
    const m = {};
    vis.forEach((t) =>
      t.exercicios.forEach((e) =>
        e.series.forEach((s) => {
          if (s.kg > 0 && (!m[e.nome] || s.kg > m[e.nome].kg)) m[e.nome] = { kg: s.kg, reps: s.reps, data: t.data };
        })
      )
    );
    return Object.entries(m).sort((a, b) => b[1].data.localeCompare(a[1].data)).slice(0, 10);
  }, [vis]);

  if (!treinos.length)
    return (
      <div className="wrap" style={{ paddingTop: 26 }}>
        <h1 className="disp" style={{ fontSize: 27 }}>Progresso</h1>
        <div style={{ marginTop: 16 }}><PainelGamificacao gami={gami} /></div>
        <CartaoRanking gami={gami} niveis={NIVEIS} />
        <div className="card" style={{ marginTop: 16, padding: 26, textAlign: "center" }}>
          <Trophy size={26} color={C.mut} />
          <div style={{ fontSize: 14, fontWeight: 600, marginTop: 12 }}>Nada registrado ainda</div>
          <div style={{ fontSize: 13, color: C.mut, marginTop: 6, lineHeight: 1.5 }}>
            Registre seu primeiro treino na aba Treino e os números aparecem aqui.
          </div>
        </div>
      </div>
    );

  return (
    <div className="wrap" style={{ paddingTop: 26 }}>
      <h1 className="disp" style={{ fontSize: 27 }}>Progresso</h1>

      <div style={{ marginTop: 16 }}><PainelGamificacao gami={gami} /></div>
        <CartaoRanking gami={gami} niveis={NIVEIS} />

      <div className="grid3" style={{ marginTop: 22 }}>
        <div className="card stat">
          <div className="stat-v">{semanaAtual.length}<span style={{ fontSize: 14, color: C.mut }}>/{perfil.dias.length}</span></div>
          <div className="stat-l">Esta semana</div>
        </div>
        <div className="card stat">
          <div className="stat-v">{treinos.length}</div>
          <div className="stat-l">Total</div>
        </div>
        <div className="card stat">
          <div className="stat-v" style={{ fontSize: 22 }}>{nfmt(volTotal / 1000)}<span style={{ fontSize: 12, color: C.mut }}>t</span></div>
          <div className="stat-l">Volume total</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12, padding: "16px 8px 8px" }}>
        <div className="eyebrow" style={{ paddingLeft: 8, marginBottom: 12 }}>Volume por semana (kg)</div>
        <ResponsiveContainer width="100%" height={165}>
          <BarChart data={semanas} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke={C.line} vertical={false} />
            <XAxis dataKey="sem" tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }}
              contentStyle={{ background: C.bg2, border: `1px solid ${C.line}`, borderRadius: 10, fontSize: 12, color: C.txt }} />
            <Bar dataKey="volume" fill={C.p15} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="eyebrow" style={{ marginTop: 22, marginBottom: 10 }}>Recordes de carga</div>
      <div className="card">
        {recordes.map(([nome, r]) => (
          <div key={nome} className="ex" style={{ padding: "12px 15px", display: "flex", alignItems: "center", gap: 10 }}>
            <Flame size={15} color={C.p25} style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{nome}</div>
            <div className="mono" style={{ fontSize: 13 }}>{r.kg}kg × {r.reps}</div>
          </div>
        ))}
      </div>

      <div className="eyebrow" style={{ marginTop: 22, marginBottom: 10 }}>Últimos treinos</div>
      <div className="card" style={{ marginBottom: 20 }}>
        {[...vis].reverse().slice(0, 12).map((t) => (
          <div key={t.id} className="ex" style={{ padding: "12px 15px", display: "flex", alignItems: "center", gap: 11 }}>
            <div style={{ width: 6, height: 26, borderRadius: 3, background: t.viagem ? C.travel : GRUPOS[t.grupo]?.cor || C.mut }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {t.viagem ? "Viagem — corpo inteiro" : t.rotulo || GRUPOS[t.grupo]?.nome || t.grupo}
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 2 }}>
                {fmtData(t.data)} · {t.exercicios.length} exercícios · {nfmt(t.volume)} kg
              </div>
            </div>
            <button className="btn btn-sm" style={{ padding: 8 }} aria-label="Apagar treino"
              onClick={() => salvarTreinos(treinos.filter((x) => x.id !== t.id))}>
              <Trash2 size={14} color={C.mut} />
            </button>
          </div>
        ))}
        {ocultos > 0 && <LinhaOculta n={ocultos} onClick={() => prem.abrirPaywall("historico")} />}
      </div>
    </div>
  );
}

// aviso de registros antigos escondidos no plano grátis
function LinhaOculta({ n, onClick }) {
  return (
    <button className="ex" onClick={onClick}
      style={{ width: "100%", padding: "12px 15px", display: "flex", alignItems: "center", gap: 9, background: "none", border: "none", cursor: "pointer", color: C.mut, font: "inherit", fontSize: 13, textAlign: "left" }}>
      <Cadeado size={14} />
      <span>{n} {n === 1 ? "registro anterior oculto" : "registros anteriores ocultos"} · liberar com Premium</span>
    </button>
  );
}

/* ---------------------------------------------------------------
   ABA CARDIO
--------------------------------------------------------------- */
function Cardio({ perfil, cardios, salvarCardios }) {
  const prem = usePremium();
  const [tipo, setTipo] = useState("esteira");
  const [intensidade, setIntensidade] = useState("media");
  const [minutos, setMinutos] = useState("");

  const pesoAtual = perfil.peso || 70;

  const ordenados = useMemo(() => [...cardios].sort((a, b) => b.data.localeCompare(a.data)), [cardios]);
  const visCardio = prem.corte ? ordenados.filter((c) => c.data >= prem.corte) : ordenados;
  const ocultosCardio = ordenados.length - visCardio.length;
  const hojeEntradas = useMemo(() => cardios.filter((c) => c.data === hoje()), [cardios]);
  const semanaEntradas = useMemo(
    () => cardios.filter((c) => inicioSemana(c.data) === inicioSemana(hoje())),
    [cardios]
  );

  const minHoje = hojeEntradas.reduce((a, c) => a + c.minutos, 0);
  const minSemana = semanaEntradas.reduce((a, c) => a + c.minutos, 0);
  const kcalSemana = semanaEntradas.reduce((a, c) => a + calcularCalorias(c.tipo, c.minutos, pesoAtual, c.intensidade), 0);

  const semanas = useMemo(() => {
    const m = {};
    cardios.forEach((c) => {
      const k = inicioSemana(c.data);
      m[k] = (m[k] || 0) + calcularCalorias(c.tipo, c.minutos, pesoAtual, c.intensidade);
    });
    const hojeSem = inicioSemana(hoje());
    const out = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date(hojeSem + "T12:00:00");
      d.setDate(d.getDate() - i * 7);
      const k = d.toISOString().slice(0, 10);
      out.push({ sem: fmtData(k), kcal: Math.round(m[k] || 0) });
    }
    return out;
  }, [cardios, pesoAtual]);

  const registrar = () => {
    const min = parseInt(minutos, 10);
    if (!min || min <= 0) return;
    const outros = cardios.filter((c) => !(c.data === hoje() && c.tipo === tipo));
    salvarCardios([...outros, { data: hoje(), tipo, minutos: min, intensidade }]);
    setMinutos("");
  };

  const apagar = (data, t) => salvarCardios(cardios.filter((c) => !(c.data === data && c.tipo === t)));

  return (
    <div className="wrap" style={{ paddingTop: 26, paddingBottom: 20 }}>
      <h1 className="disp" style={{ fontSize: 27 }}>Cardio</h1>

      <div className="card" style={{ marginTop: 16, padding: 14 }}>
        <div className="eyebrow" style={{ marginBottom: 9 }}>Registrar cardio de hoje</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {TIPOS_CARDIO.map(([v, l]) => (
            <button key={v} className="chip" data-on={tipo === v ? 1 : 0} onClick={() => setTipo(v)}>{l}</button>
          ))}
        </div>
        <div className="eyebrow" style={{ marginBottom: 7 }}>Intensidade (como você sentiu o esforço)</div>
        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
          {NIVEIS_INTENSIDADE.map(([v, l]) => (
            <button key={v} className="chip" style={{ flex: 1 }} data-on={intensidade === v ? 1 : 0} onClick={() => setIntensidade(v)}>{l}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="f mono" inputMode="numeric" placeholder="30 (minutos)" value={minutos}
            onChange={(e) => setMinutos(e.target.value.replace(/\D/g, ""))} />
          <button className="btn btn-p" style={{ flexShrink: 0 }} onClick={registrar}>
            <Plus size={16} /> Registrar
          </button>
        </div>

        {hojeEntradas.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
            {hojeEntradas.map((c) => (
              <div key={c.tipo} style={{
                background: C.bg2, border: `1px solid ${C.line}`, borderRadius: 10, padding: "9px 11px",
                display: "flex", alignItems: "center", gap: 10,
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {TIPOS_CARDIO.find((t) => t[0] === c.tipo)?.[1] || c.tipo}
                    <span style={{ color: C.mut, fontWeight: 500 }}>
                      {" "}· {NIVEIS_INTENSIDADE.find((n) => n[0] === (c.intensidade || "media"))?.[1]}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 1 }}>
                    {c.minutos} min · ~{calcularCalorias(c.tipo, c.minutos, pesoAtual, c.intensidade)} kcal
                  </div>
                </div>
                <button onClick={() => apagar(c.data, c.tipo)} aria-label="Apagar" style={{ background: "none", border: 0, cursor: "pointer", padding: 2 }}>
                  <Trash2 size={13} color={C.mut} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {!cardios.length ? (
        <div className="card" style={{ marginTop: 16, padding: 26, textAlign: "center" }}>
          <Activity size={26} color={C.mut} />
          <div style={{ fontSize: 14, fontWeight: 600, marginTop: 12 }}>Nada registrado ainda</div>
          <div style={{ fontSize: 13, color: C.mut, marginTop: 6, lineHeight: 1.5 }}>
            Registre seu cardio aqui em cima pra ver o progresso e a estimativa de calorias.
          </div>
        </div>
      ) : (
        <>
          <div className="grid3" style={{ marginTop: 16 }}>
            <div className="card stat">
              <div className="stat-v">{minHoje}<span style={{ fontSize: 12, color: C.mut }}> min</span></div>
              <div className="stat-l">Hoje</div>
            </div>
            <div className="card stat">
              <div className="stat-v">{minSemana}<span style={{ fontSize: 12, color: C.mut }}> min</span></div>
              <div className="stat-l">Esta semana</div>
            </div>
            <div className="card stat">
              <div className="stat-v" style={{ fontSize: 22 }}>~{nfmt(kcalSemana)}</div>
              <div className="stat-l">Kcal na semana</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 12, padding: "16px 8px 8px" }}>
            <div className="eyebrow" style={{ paddingLeft: 8, marginBottom: 12 }}>Calorias estimadas por semana</div>
            <ResponsiveContainer width="100%" height={165}>
              <BarChart data={semanas} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke={C.line} vertical={false} />
                <XAxis dataKey="sem" tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }}
                  contentStyle={{ background: C.bg2, border: `1px solid ${C.line}`, borderRadius: 10, fontSize: 12, color: C.txt }} />
                <Bar dataKey="kcal" fill={C.p20} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div style={{ fontSize: 11, color: C.mut, padding: "0 8px", marginTop: 4, lineHeight: 1.5 }}>
              Estimativa baseada na intensidade que você marcou em cada registro e no seu peso atual ({nfmt(pesoAtual)}kg) — ainda é uma referência, não uma medição exata.
            </div>
          </div>

          <div className="eyebrow" style={{ marginTop: 22, marginBottom: 10 }}>Histórico</div>
          <div className="card" style={{ marginBottom: 20 }}>
            {visCardio.slice(0, 20).map((c) => (
              <div key={c.data + c.tipo} className="ex" style={{ padding: "12px 15px", display: "flex", alignItems: "center", gap: 11 }}>
                <div style={{ width: 6, height: 26, borderRadius: 3, background: C.p20 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {TIPOS_CARDIO.find((t) => t[0] === c.tipo)?.[1] || c.tipo}
                    <span style={{ color: C.mut, fontWeight: 500 }}>
                      {" "}· {NIVEIS_INTENSIDADE.find((n) => n[0] === (c.intensidade || "media"))?.[1]}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: C.mut, marginTop: 2 }}>
                    {fmtData(c.data)} · {c.minutos} min · ~{calcularCalorias(c.tipo, c.minutos, pesoAtual, c.intensidade)} kcal
                  </div>
                </div>
                <button className="btn btn-sm" style={{ padding: 8 }} aria-label="Apagar cardio"
                  onClick={() => apagar(c.data, c.tipo)}>
                  <Trash2 size={14} color={C.mut} />
                </button>
              </div>
            ))}
            {ocultosCardio > 0 && <LinhaOculta n={ocultosCardio} onClick={() => prem.abrirPaywall("historico")} />}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   ABA PESO
--------------------------------------------------------------- */
function Peso({ perfil, pesos, salvarPesos, salvarPerfil }) {
  const prem = usePremium();
  const [v, setV] = useState("");
  const ordenados = useMemo(() => [...pesos].sort((a, b) => a.data.localeCompare(b.data)), [pesos]);
  const visPeso = prem.corte ? ordenados.filter((p) => p.data >= prem.corte) : ordenados;
  const ocultosPeso = ordenados.length - visPeso.length;
  const atual = ordenados.length ? ordenados[ordenados.length - 1].kg : perfil.peso;
  const primeiro = ordenados.length ? ordenados[0].kg : perfil.peso;
  const imc = atual / Math.pow(perfil.altura / 100, 2);
  const delta = atual - primeiro;

  const add = () => {
    const kg = parseFloat(v);
    if (!kg || kg < 25 || kg > 350) return;
    const novos = [...pesos.filter((p) => p.data !== hoje()), { data: hoje(), kg }];
    salvarPesos(novos);
    salvarPerfil({ ...perfil, peso: kg });
    setV("");
  };

  return (
    <div className="wrap" style={{ paddingTop: 26 }}>
      <h1 className="disp" style={{ fontSize: 27 }}>Peso corporal</h1>

      <div className="grid3" style={{ marginTop: 16 }}>
        <div className="card stat">
          <div className="stat-v">{atual.toFixed(1)}</div>
          <div className="stat-l">Atual (kg)</div>
        </div>
        <div className="card stat">
          <div className="stat-v" style={{ color: delta > 0 ? C.p15 : delta < 0 ? C.p10 : C.txt }}>
            {delta > 0 ? "+" : ""}{delta.toFixed(1)}
          </div>
          <div className="stat-l">Variação</div>
        </div>
        <div className="card stat">
          <div className="stat-v">{imc.toFixed(1)}</div>
          <div className="stat-l">IMC</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12, padding: 13 }}>
        <div className="eyebrow" style={{ marginBottom: 9 }}>Registrar peso de hoje</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="f mono" inputMode="decimal" placeholder={atual.toFixed(1)} value={v}
            onChange={(e) => setV(e.target.value.replace(",", "."))} />
          <button className="btn btn-p" style={{ flexShrink: 0 }} onClick={add}><Plus size={16} /> Salvar</button>
        </div>
      </div>

      {visPeso.length >= 2 && (
        <div className="card" style={{ marginTop: 12, padding: "16px 8px 8px" }}>
          <div className="eyebrow" style={{ paddingLeft: 8, marginBottom: 12 }}>Evolução</div>
          <ResponsiveContainer width="100%" height={175}>
            <LineChart data={visPeso.map((p) => ({ d: fmtData(p.data), kg: p.kg }))}
              margin={{ top: 4, right: 12, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={C.line} vertical={false} />
              <XAxis dataKey="d" tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
              <YAxis domain={["dataMin - 1.5", "dataMax + 1.5"]} tick={{ fill: C.mut, fontSize: 10, fontFamily: "IBM Plex Mono" }}
                axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: C.bg2, border: `1px solid ${C.line}`, borderRadius: 10, fontSize: 12, color: C.txt }} />
              <Line type="monotone" dataKey="kg" stroke={C.p20} strokeWidth={2.5} dot={{ r: 3, fill: C.p20 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {ordenados.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 22, marginBottom: 10 }}>Histórico</div>
          <div className="card" style={{ marginBottom: 20 }}>
            {[...visPeso].reverse().map((p) => (
              <div key={p.data} className="ex" style={{ padding: "11px 15px", display: "flex", alignItems: "center", gap: 10 }}>
                <Calendar size={14} color={C.mut} />
                <div className="mono" style={{ flex: 1, fontSize: 13, color: C.mut }}>{fmtData(p.data)}</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{p.kg.toFixed(1)} kg</div>
                <button className="btn btn-sm" style={{ padding: 7 }} aria-label="Apagar registro"
                  onClick={() => salvarPesos(pesos.filter((x) => x.data !== p.data))}>
                  <Trash2 size={13} color={C.mut} />
                </button>
              </div>
            ))}
            {ocultosPeso > 0 && <LinhaOculta n={ocultosPeso} onClick={() => prem.abrirPaywall("historico")} />}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   ABA PERFIL — cards que abrem uma janela de edição (com Salvar)
--------------------------------------------------------------- */
const CAMPOS_CARD = {
  dados: ["nome", "idade", "peso", "altura"],
  obj: ["nivel", "objetivo"],
  tempo: ["minutosTreino", "descansoFixo", "ajusteDescanso"],
  dias: ["dias", "ordem"],
  ex: ["prefMaquina", "abdominais", "enfasePernas"],
};
const NOMES_NIVEL = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };
const OPCOES_DESCANSO = [45, 60, 75, 90, 120, 150];

// "Seg a Sex" quando os dias são seguidos; senão lista os dias
function resumoDias(dias) {
  const ord = ORDEM_SEMANA.filter((d) => dias.includes(d));
  const idx = ord.map((d) => ORDEM_SEMANA.indexOf(d));
  const seguidos = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (ord.length >= 3 && seguidos) return `${DIAS[ord[0]]} a ${DIAS[ord[ord.length - 1]]}`;
  return ord.map((d) => DIAS[d]).join(" · ");
}

// janela que sobe de baixo; o corpo rola e os botões ficam sempre visíveis
function Sheet({ titulo, onFechar, onSalvar, erro, soFechar, children }) {
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e) => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = anterior; window.removeEventListener("keydown", esc); };
  }, []);
  return (
    <div className="sheet-bd" onClick={onFechar}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row" style={{ marginBottom: 14 }}>
          <h2 className="disp" style={{ fontSize: 21 }}>{titulo}</h2>
          <button className="btn btn-sm" style={{ padding: 7 }} onClick={onFechar} aria-label="Fechar"><X size={16} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {erro && <div role="alert" style={{ color: C.p25, fontSize: 12.5, marginTop: 12, lineHeight: 1.5 }}>{erro}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {soFechar ? (
            <button className="btn btn-p" style={{ flex: 1 }} onClick={onFechar}>Fechar</button>
          ) : (
            <>
              <button className="btn" style={{ flex: 1 }} onClick={onFechar}>Cancelar</button>
              <button className="btn btn-p" style={{ flex: 1 }} onClick={onSalvar}>Salvar</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// interruptor no estilo verde (título roxo ligado / cinza desligado)
function Interruptor({ ligado, onClick, Icone, titulo, desc }) {
  return (
    <button className="banner" onClick={onClick}
      style={{
        width: "100%", marginTop: 10, cursor: "pointer", textAlign: "left", color: "inherit", fontFamily: "inherit",
        background: ligado ? "rgba(23,146,91,.12)" : C.bg2,
        border: `1px solid ${ligado ? C.p10 : C.line}`,
      }}>
      <Icone size={18} color={ligado ? C.p10 : C.mut} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: ligado ? C.travel : C.mut }}>{titulo}</div>
        <div style={{ fontSize: 12, color: C.mut, marginTop: 2 }}>{desc}</div>
      </div>
      <div style={{ width: 38, height: 22, borderRadius: 99, background: ligado ? C.p10 : C.line, position: "relative", flexShrink: 0 }}>
        <div style={{
          position: "absolute", top: 3, left: ligado ? 19 : 3, width: 16, height: 16,
          borderRadius: 99, background: ligado ? "#0B3D26" : C.mut, transition: ".2s",
        }} />
      </div>
    </button>
  );
}

function Perfil({ perfil, salvarPerfil, treinos, salvarTreinos, pesos, salvarPesos, cardios, salvarCardios, gami }) {
  const prem = usePremium();
  const p = perfil;
  const [aberto, setAberto] = useState(null);   // qual card está aberto
  const [d, setD] = useState(null);             // rascunho: só vale ao tocar em Salvar
  const [erro, setErro] = useState(null);
  const [confirmar, setConfirmar] = useState(false);
  const [pendente, setPendente] = useState(null);
  const [msgBackup, setMsgBackup] = useState(null);
  const [msgRenovar, setMsgRenovar] = useState(null);
  const arquivoRef = useRef(null);

  const abrir = (k) => {
    const rascunho = {};
    (CAMPOS_CARD[k] || []).forEach((c) => { rascunho[c] = perfil[c]; });
    if (k === "dados") {
      rascunho.idade = String(perfil.idade ?? "");
      rascunho.peso = String(perfil.peso ?? "");
      rascunho.altura = String(perfil.altura ?? "");
    }
    if (k === "tempo") {
      rascunho.minutosTreino = perfil.minutosTreino || 30;
      rascunho.descansoFixo = perfil.descansoFixo || null;
      rascunho.ajusteDescanso = perfil.ajusteDescanso || 0;
    }
    setD(rascunho); setErro(null); setMsgRenovar(null); setAberto(k);
  };
  const fechar = () => {
    setAberto(null); setD(null); setErro(null);
    setConfirmar(false); setPendente(null); setMsgBackup(null); setMsgRenovar(null);
  };
  const dd = (k, v) => { setD((x) => ({ ...x, [k]: v })); setErro(null); };

  const salvar = () => {
    let novo = { ...d };
    if (aberto === "dados") {
      const nome = String(d.nome || "").trim();
      const idade = parseInt(d.idade, 10);
      const peso = parseFloat(String(d.peso).replace(",", "."));
      const altura = parseInt(d.altura, 10);
      if (!nome) return setErro("Informe seu nome.");
      if (!(idade >= 12 && idade <= 100)) return setErro("A idade deve ficar entre 12 e 100 anos.");
      if (!(peso >= 30 && peso <= 300)) return setErro("O peso deve ficar entre 30 e 300 kg.");
      if (!(altura >= 120 && altura <= 230)) return setErro("A altura deve ficar entre 120 e 230 cm.");
      novo = { nome, idade, peso, altura };
    }
    salvarPerfil({ ...perfil, ...novo });
    fechar();
  };

  /* ---------- backup ---------- */
  const exportarBackup = () => {
    const dados = { versao: 1, exportadoEm: new Date().toISOString(), perfil: p, treinos, pesos, cardios };
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `malhix-backup-${hoje()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setMsgBackup({ ok: true, texto: "Backup exportado — confira a pasta de downloads do celular." });
  };

  const selecionarArquivo = (e) => {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      try {
        const dados = JSON.parse(leitor.result);
        if (!dados || typeof dados !== "object" || !dados.perfil) {
          setMsgBackup({ ok: false, texto: "Esse arquivo não parece um backup do Malhix." });
          return;
        }
        setPendente(dados);
        setMsgBackup(null);
      } catch {
        setMsgBackup({ ok: false, texto: "Não consegui ler esse arquivo." });
      }
    };
    leitor.readAsText(arquivo);
  };

  const confirmarImportacao = () => {
    if (!pendente) return;
    salvarPerfil(pendente.perfil || null);
    salvarTreinos(pendente.treinos || []);
    salvarPesos(pendente.pesos || []);
    salvarCardios(pendente.cardios || []);
    setPendente(null);
    setMsgBackup({ ok: true, texto: "Backup importado com sucesso." });
  };

  /* ---------- dias e ordem (sobre o rascunho) ---------- */
  const mover = (i, dir) => {
    const o = [...d.ordem];
    const j = i + dir;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    dd("ordem", o);
  };
  const toggleDia = (dia) => {
    const tem = d.dias.includes(dia);
    if (tem && d.dias.length > 1) dd("dias", d.dias.filter((x) => x !== dia));
    else if (!tem) dd("dias", [...d.dias, dia].sort((a, b) => a - b));
  };

  /* ---------- resumos dos cards ---------- */
  const descansoResumo = p.descansoFixo
    ? `descanso ${p.descansoFixo}s`
    : p.ajusteDescanso ? `descanso auto ${p.ajusteDescanso > 0 ? "+" : ""}${p.ajusteDescanso}s` : "descanso automático";
  const cards = [
    { k: "dados", nome: "Dados pessoais", Icone: User, cor: C.p20, l1: `${p.idade} anos · ${nfmt(p.peso)} kg`, l2: `${p.altura} cm` },
    { k: "obj", nome: "Objetivo e nível", Icone: Target, cor: C.p25, l1: OBJETIVOS[p.objetivo]?.label || "—", l2: NOMES_NIVEL[p.nivel] || "—" },
    { k: "tempo", nome: "Tempos", Icone: Clock, cor: C.p15, l1: `${p.minutosTreino || 30} min de treino`, l2: descansoResumo },
    { k: "dias", nome: "Dias e ordem", Icone: Calendar, cor: C.p10, l1: `${p.dias.length} ${p.dias.length === 1 ? "dia" : "dias"} por semana`, l2: resumoDias(p.dias) },
    { k: "ex", nome: "Exercícios", Icone: Dumbbell, cor: C.travel, l1: p.prefMaquina !== false ? "Máquinas guiadas" : "Máquinas e livres", l2: p.abdominais !== false ? "com abdominais" : "sem abdominais" },
    { k: "bk", nome: "Dados e backup", Icone: Database, cor: C.p5, l1: "Exportar, importar", l2: "e apagar" },
  ];

  const TITULOS = {
    dados: "Dados pessoais", obj: "Objetivo e nível", tempo: "Tempos",
    dias: "Dias e ordem", ex: "Exercícios", bk: "Dados e backup",
  };

  return (
    <div className="wrap" style={{ paddingTop: 26, paddingBottom: 20 }}>
      <div className="eyebrow">Perfil</div>
      <h1 className="disp" style={{ fontSize: 27, marginTop: 5 }}>Olá, {p.nome}</h1>

      <div className="card" style={{ marginTop: 14, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}>
        <Anilha cor={gami.nivel.atual.cor} size={46} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{gami.nivel.atual.nome}</div>
          <div className="mono" style={{ fontSize: 12, color: C.mut, marginTop: 2 }}>
            {nfmt(gami.xp)} MX · {gami.streak.atual} {gami.streak.atual === 1 ? "semana seguida" : "semanas seguidas"}
          </div>
        </div>
      </div>

      <CartaoConta />

      <div className="grid2" style={{ marginTop: 14 }}>
        {cards.map(({ k, nome, Icone, cor, l1, l2 }) => (
          <button key={k} className="card perfil-card" onClick={() => abrir(k)}>
            <div style={{
              width: 40, height: 40, borderRadius: "50%", margin: "0 auto",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: `color-mix(in srgb, ${cor} 18%, transparent)`,
            }}>
              <Icone size={20} color={cor} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 9, lineHeight: 1.2 }}>{nome}</div>
            <div className="mono" style={{ fontSize: 11, color: C.mut, marginTop: 5, lineHeight: 1.4 }}>
              {l1}<br />{l2}
            </div>
          </button>
        ))}
      </div>

      <div style={{ textAlign: "center", fontSize: 12.5, color: C.mut, marginTop: 20, lineHeight: 1.8 }}>
        <a href="/aviso-saude.html" target="_blank" rel="noopener noreferrer" style={{ color: C.mut }}>Aviso de saúde</a>
        {"  ·  "}
        <a href="/privacidade.html" target="_blank" rel="noopener noreferrer" style={{ color: C.mut }}>Política de privacidade</a>
      </div>

      {/* ---------- janelas de edição ---------- */}
      {aberto && d && aberto !== "bk" && (
        <Sheet titulo={TITULOS[aberto]} onFechar={fechar} onSalvar={salvar} erro={erro}>
          {aberto === "dados" && (
            <>
              <Campo label="Nome">
                <input className="f" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }} value={d.nome || ""}
                  onChange={(e) => dd("nome", e.target.value)} />
              </Campo>
              <div className="grid2" style={{ marginTop: 14 }}>
                <Campo label="Idade">
                  <input className="f mono" inputMode="numeric" value={d.idade}
                    onChange={(e) => dd("idade", e.target.value.replace(/\D/g, ""))} />
                </Campo>
                <Campo label="Peso (kg)">
                  <input className="f mono" inputMode="decimal" value={d.peso}
                    onChange={(e) => dd("peso", e.target.value.replace(/[^\d.,]/g, ""))} />
                </Campo>
              </div>
              <div style={{ marginTop: 14 }}>
                <Campo label="Altura (cm)">
                  <input className="f mono" inputMode="numeric" value={d.altura}
                    onChange={(e) => dd("altura", e.target.value.replace(/\D/g, ""))} />
                </Campo>
              </div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 10, lineHeight: 1.5 }}>
                Usados para adaptar as rotinas e estimar o gasto de calorias.
              </div>
            </>
          )}

          {aberto === "obj" && (
            <>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Experiência</div>
              <div style={{ display: "flex", gap: 7 }}>
                {Object.entries(NOMES_NIVEL).map(([v, l]) => (
                  <button key={v} className="chip" style={{ flex: 1 }} data-on={d.nivel === v ? 1 : 0} onClick={() => dd("nivel", v)}>{l}</button>
                ))}
              </div>
              <div className="eyebrow" style={{ marginTop: 18, marginBottom: 8 }}>Objetivo</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                {LISTA_OBJETIVOS.map(([v, l]) => (
                  <button key={v} className="chip" data-on={d.objetivo === v ? 1 : 0} onClick={() => dd("objetivo", v)}>{l}</button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 10, lineHeight: 1.5 }}>
                {OBJETIVOS[d.objetivo]?.resumo}
              </div>
            </>
          )}

          {aberto === "tempo" && (
            <>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Tempo disponível para musculação</div>
              <div style={{ display: "flex", gap: 7 }}>
                {[20, 30, 45, 60].map((m) => {
                  const trava = prem.gratis && m !== GRATIS.minutosPadrao;
                  return (
                    <button key={m} className="chip" style={{ flex: 1 }}
                      data-on={(prem.gratis ? m === GRATIS.minutosPadrao : d.minutosTreino === m) ? 1 : 0}
                      onClick={() => (trava ? prem.abrirPaywall("tempo") : dd("minutosTreino", m))}>
                      {trava && <Cadeado size={11} style={{ marginRight: 4 }} />}{m} min
                    </button>
                  );
                })}
              </div>
              {prem.gratis && <div style={{ fontSize: 12, color: C.mut, marginTop: 8 }}>No plano grátis o treino é de 30 min. Outros tempos: Premium.</div>}

              <div className="eyebrow" style={{ marginTop: 18, marginBottom: 8 }}>Descanso entre séries</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button className="chip" data-on={(prem.gratis || !d.descansoFixo) ? 1 : 0}
                  onClick={() => { dd("descansoFixo", null); dd("ajusteDescanso", 0); }}>Automático</button>
                {OPCOES_DESCANSO.map((v) => (
                  <button key={v} className="chip" data-on={(!prem.gratis && d.descansoFixo === v) ? 1 : 0}
                    onClick={() => (prem.gratis ? prem.abrirPaywall("tempo") : (dd("descansoFixo", v), dd("ajusteDescanso", 0)))}>
                    {prem.gratis && <Cadeado size={11} style={{ marginRight: 4 }} />}{v}s
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 10, lineHeight: 1.5 }}>
                {d.descansoFixo
                  ? `Todos os exercícios descansam ${d.descansoFixo}s (abdominais, no máximo 45s). Descansos mais longos reduzem quantos exercícios cabem no seu tempo.`
                  : "Cada exercício tem o seu: os compostos descansam mais que os isolados, conforme seu objetivo e sua idade."}
              </div>
              {!d.descansoFixo && d.ajusteDescanso !== 0 && (
                <div style={{ fontSize: 12, color: C.p15, marginTop: 8, lineHeight: 1.5 }}>
                  Você tem um ajuste de {d.ajusteDescanso > 0 ? "+" : ""}{d.ajusteDescanso}s sobre o automático. Toque em Automático para removê-lo.
                </div>
              )}
            </>
          )}

          {aberto === "dias" && (
            <>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Dias de treino ({d.dias.length} por semana)</div>
              <div style={{ display: "flex", gap: 6 }}>
                {DIAS.map((nome, i) => (
                  <button key={i} className="chip" style={{ flex: 1, padding: "9px 0" }}
                    data-on={d.dias.includes(i) ? 1 : 0} onClick={() => toggleDia(i)}>{nome}</button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 8, lineHeight: 1.6 }}>
                {d.dias.length >= 5
                  ? "Um grupo muscular por dia, na ordem abaixo."
                  : `Divisão automática: ${SPLITS_CURTOS[d.dias.length].map((x) => x.nome).join(" · ")}.`}
                {d.dias.length >= 6 && " Os primeiros grupos se repetem na semana — mantenha ao menos 1 dia de descanso."}
                {d.dias.length <= 2 && " Com poucos dias cada treino cobre mais músculos; considere aumentar o tempo disponível."}
              </div>

              <div className="eyebrow" style={{ marginTop: 18, marginBottom: 8 }}>Ordem dos grupos musculares</div>
              {d.dias.length < 5 && (
                <div style={{ fontSize: 12, color: C.mut, marginBottom: 8, lineHeight: 1.5 }}>
                  Com menos de 5 dias a divisão é automática; esta ordem vale para o modo viagem.
                </div>
              )}
              <div className="card">
                {d.ordem.map((g, i) => (
                  <div key={g} className="ex" style={{ padding: "11px 13px", display: "flex", alignItems: "center", gap: 11 }}>
                    <div style={{ width: 6, height: 24, borderRadius: 3, background: GRUPOS[g].cor }} />
                    <div className="mono" style={{ fontSize: 11, color: C.mut, width: 30 }}>
                      {(() => {
                        const dia = Object.entries(montarSplit(d.dias, d.ordem)).find(([, pl]) => pl.grupos.length === 1 && pl.grupos[0] === g && pl.repeticao === 0)?.[0];
                        return dia !== undefined ? DIAS[dia] : "—";
                      })()}
                    </div>
                    <div style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{GRUPOS[g].nome}</div>
                    <button className="btn btn-sm" style={{ padding: "5px 9px" }} onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
                    <button className="btn btn-sm" style={{ padding: "5px 9px" }} onClick={() => mover(i, 1)} aria-label="Descer">↓</button>
                  </div>
                ))}
              </div>
            </>
          )}

          {aberto === "ex" && (
            <>
              <Interruptor ligado={d.prefMaquina !== false} onClick={() => dd("prefMaquina", d.prefMaquina === false)}
                Icone={Dumbbell} titulo="Priorizar aparelhos guiados"
                desc="Menos halteres e barra livre, mais máquina — só sai da máquina se faltar opção" />
              <Interruptor ligado={d.abdominais !== false} onClick={() => dd("abdominais", d.abdominais === false)}
                Icone={Activity} titulo="Abdominais no fim do treino"
                desc="Mini rotina opcional de 3 exercícios, que você abre só se quiser" />

              <div className="eyebrow" style={{ marginTop: 18, marginBottom: 8 }}>Ênfase em pernas</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                {[
                  ["padrao", "Padrão"],
                  ["gluteo", "Mais glúteo"],
                  ["quad_posterior", "Mais quadríceps/posterior"],
                ].map(([v, l]) => (
                  <button key={v} className="chip" data-on={(d.enfasePernas || "padrao") === v ? 1 : 0}
                    onClick={() => dd("enfasePernas", v)}>{l}</button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: C.mut, marginTop: 8, lineHeight: 1.5 }}>
                {(d.enfasePernas || "padrao") === "gluteo"
                  ? "Prioriza hip thrust, afundo e cadeira abdutora. Academias com máquinas guiadas costumam ter poucos aparelhos dedicados a glúteo, então às vezes ainda entra algo genérico pra completar."
                  : (d.enfasePernas || "padrao") === "quad_posterior"
                  ? "Prioriza leg press, hack, agachamento, extensora, flexora e stiff — é onde as academias com máquinas guiadas têm mais opção de aparelho."
                  : "Mistura equilibrada entre quadríceps, posterior e glúteo, sem favorecer nenhum."}
              </div>

              <div className="eyebrow" style={{ marginTop: 18, marginBottom: 8 }}>Renovar exercícios</div>
              <div style={{ fontSize: 12.5, color: C.mut, lineHeight: 1.5 }}>
                {prem.gratis
                  ? "No plano grátis a rotina troca sozinha a cada 6 meses. No Premium ela renova a cada 4 semanas e você pode trocar quando quiser."
                  : "A rotina troca sozinha a cada 4 semanas. Toque abaixo para trocar antes disso (vale na hora, sem precisar salvar)."}
              </div>
              <button className="btn btn-full" style={{ marginTop: 10 }}
                onClick={() => {
                  if (prem.gratis) { prem.abrirPaywall("ciclo"); return; }
                  salvarPerfil({ ...perfil, ciclosExtras: (perfil.ciclosExtras || 0) + 1 });
                  setMsgRenovar("Exercícios renovados — veja na aba Treino.");
                }}>
                {prem.gratis ? <Cadeado size={15} /> : <RefreshCw size={15} />} Avançar para o próximo ciclo
              </button>
              {msgRenovar && <div style={{ fontSize: 12, color: C.p10, marginTop: 8 }}>{msgRenovar}</div>}
            </>
          )}
        </Sheet>
      )}

      {aberto === "bk" && (
        <Sheet titulo={TITULOS.bk} onFechar={fechar} soFechar>
          <div style={{ fontSize: 13, color: C.mut, lineHeight: 1.5 }}>
            Seus dados ficam só neste celular. Exporte de vez em quando — principalmente antes de trocar de aparelho.
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
            <button className="btn" style={{ flex: 1 }} onClick={exportarBackup}>
              <Download size={15} /> Exportar
            </button>
            <button className="btn" style={{ flex: 1 }} onClick={() => arquivoRef.current?.click()}>
              <Upload size={15} /> Importar
            </button>
            <input ref={arquivoRef} type="file" accept="application/json" style={{ display: "none" }} onChange={selecionarArquivo} />
          </div>
          {msgBackup && (
            <div style={{ fontSize: 12, color: msgBackup.ok ? C.p10 : C.p25, marginTop: 10, lineHeight: 1.5 }}>
              {msgBackup.texto}
            </div>
          )}

          {pendente && (
            <div className="card" style={{ marginTop: 14, padding: 14, borderColor: C.p15 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Confirmar importação</div>
              <div style={{ fontSize: 13, color: C.mut, marginTop: 5, lineHeight: 1.5 }}>
                Isso substitui TODOS os dados deste celular pelos do arquivo — {pendente.treinos?.length || 0} treinos,
                {" "}{pendente.pesos?.length || 0} registros de peso e {pendente.cardios?.length || 0} de cardio.
                {pendente.exportadoEm && ` Exportado em ${new Date(pendente.exportadoEm).toLocaleDateString("pt-BR")}.`}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
                <button className="btn" style={{ flex: 1 }} onClick={() => setPendente(null)}>Cancelar</button>
                <button className="btn" style={{ flex: 1, background: C.p15, borderColor: C.p15, color: "#1A1400" }}
                  onClick={confirmarImportacao}>
                  Substituir dados
                </button>
              </div>
            </div>
          )}

          <div className="eyebrow" style={{ marginTop: 22, marginBottom: 8 }}>Zona de risco</div>
          <div className="card" style={{ padding: 14, borderColor: confirmar ? C.p25 : C.line }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Apagar todos os dados</div>
            <div style={{ fontSize: 13, color: C.mut, marginTop: 5, lineHeight: 1.5 }}>
              {confirmar ? "Isso apaga perfil, treinos, cardio e pesos. Não dá para desfazer." : "Recomeça do zero, incluindo histórico."}
            </div>
            {confirmar ? (
              <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
                <button className="btn" style={{ flex: 1 }} onClick={() => setConfirmar(false)}>Cancelar</button>
                <button className="btn" style={{ flex: 1, background: C.p25, borderColor: C.p25, color: "#fff" }}
                  onClick={async () => {
                    salvarTreinos([]); salvarPesos([]); salvarCardios([]); salvarPerfil(null);
                    await store.delete("gym:perfil");
                    await store.delete("gym:sessao");
                  }}>
                  Apagar tudo
                </button>
              </div>
            ) : (
              <button className="btn btn-full" style={{ marginTop: 11 }} onClick={() => setConfirmar(true)}>
                <Trash2 size={15} /> Apagar dados
              </button>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
