 
// ========= Utilidades =========
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stripAccents(str) {
  return String(str || '').normalize('NFD').replace(/\p{Diacritic}/gu, '');
}
function normalize(s) {
  return stripAccents(String(s || '').toLowerCase().trim())
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cpfMask(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function maskCPF(cpf) {
  const d = String(cpf || '').replace(/\D/g, '');
  if (d.length !== 11) return '—';
  return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '***.***.***-$4');
}

function isValidCPF(cpf) {
  const v = String(cpf || '').replace(/\D/g, '');
  if (!v || v.length !== 11 || /^(\d)\1{10}$/.test(v)) return false;
  let sum = 0, rest;
  for (let i = 1; i <= 9; i++) sum += parseInt(v.substring(i - 1, i), 10) * (11 - i);
  rest = (sum * 10) % 11; if (rest === 10 || rest === 11) rest = 0;
  if (rest !== parseInt(v.substring(9, 10), 10)) return false;
  sum = 0;
  for (let i = 1; i <= 10; i++) sum += parseInt(v.substring(i - 1, i), 10) * (12 - i);
  rest = (sum * 10) % 11; if (rest === 10 || rest === 11) rest = 0;
  return rest === parseInt(v.substring(10, 11), 10);
}

function escapeHTML(s) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s).replace(/[&<>"']/g, m => map[m]);
}

// ========= Banco de perguntas =========
const QUESTIONS = [
  {
    title: 'Qual é a regra?',
    hints: [
      'Minha contagem começa no dia em que você conversa com o cliente.',
      'Tenho um prazo máximo para que o pagamento seja feito — não dá pra deixar pra depois.',
      'Se o cliente pagar no mesmo dia, as chances de sucesso disparam.'
    ],
    accepted: [
      'd+4 dias uteis','d+ 4 dias uteis','d+4','d + 4','d4','d mais 4','d 4',
      'd+4 dias','d+ 4 dias','d+4 uteis'
    ],
    canonical: 'D+ 4 dias úteis'
  },
  {
    title: 'Qual prazo máximo para envio de boleto?',
    hints: [
      'Minha contagem começa no dia em que você conversa com o cliente.',
      'Tenho um prazo máximo para que o pagamento seja feito — não dá pra deixar pra depois.',
      'Se o cliente pagar no mesmo dia, as chances de sucesso disparam.'
    ],
    accepted: [
      'd+4 dias uteis','d+ 4 dias uteis','d+4','d + 4','d4','d mais 4','d 4',
      'd+4 dias','d+ 4 dias','d+4 uteis'
    ],
    canonical: 'D+ 4 dias úteis'
  },
  {
    title: 'Qual é o tipo de acordo?',
    hints: [
      'Só apareço quando há sinistro.',
      'Sou acionado em casos de roubo, acidente ou perda total.',
      'A seguradora pode assumir a quitação do contrato — se tudo estiver coberto.'
    ],
    accepted: [
      'acordo de quitacao com seguradora','quitacao com seguradora','acordo com seguradora',
      'quitação com seguradora','acordo de quitacao','acordo quitacao seguradora','quitar com seguradora'
    ],
    canonical: 'Acordo de Quitação com Seguradora'
  },
  {
    title: 'Qual modalidade de cash eu sou?',
    hints: [
      'Meu boleto pode incluir parcelas em atraso e parcelas a vencer.',
      'Só funciono se as parcelas estiverem em sequência.',
      'Sou ideal para quem quer resolver tudo de uma vez — inclusive o futuro.'
    ],
    accepted: ['cash parcial','parcial'],
    canonical: 'Cash Parcial'
  },
  {
    title: 'Qual modalidade de cash eu sou?',
    hints: [
      'Devo sempre ser sua primeira opção oferecida ao cliente.',
      'Posso gerar boleto com todas as parcelas em atraso.',
      'Após o pagamento o cliente ficará com o contrato em dia.'
    ],
    accepted: ['cash atualizacao','cash atualização','atualizacao','atualização'],
    canonical: 'Cash Atualização'
  },
  {
    title: 'Qual é a modalidade?',
    hints: [
      'Sou ideal para quem quer resolver tudo de uma vez — inclusive o futuro.',
      'Meu boleto pode incluir parcelas em atraso e parcelas a vencer.',
      'Só funciono se as parcelas estiverem em sequência.'
    ],
    accepted: [
      'cash antecipacao','cash antecipação','antecipacao','antecipação',
      'cash quitacao','cash quitação','quitacao','quitação',
      'cash antecipacao ou quitacao','cash antecipação ou quitação',
      'antecipacao ou quitacao','antecipação ou quitação'
    ],
    canonical: 'Cash Antecipação ou Quitação'
  }
];

// ========= Estado global =========
const state = {
  player: { name: '', cpf: '' },
  current: 0,
  hintLevel: 1, // 1..3
  score: 0,
  attemptsInThisQuestion: 0,
  history: [] // {idx,title,finalAnswer,points,hintLevel,attempts}
};
const POINTS = {1:100, 2:60, 3:40};

// ========= Elementos =========
const screens = {
  s1: document.querySelector('#tela-1'),
  s2: document.querySelector('#tela-2'),
  s3: document.querySelector('#tela-3')
};
const els = {
  form: document.querySelector('#player-form'),
  name: document.querySelector('#playerName'),
  cpf: document.querySelector('#playerCPF'),
  hudName: document.querySelector('#hudName'),
  hudScore: document.querySelector('#hudScore'),
  hudStage: document.querySelector('#hudStage'),
  hudTotal: document.querySelector('#hudTotal'),
  qTitle: document.querySelector('#t2-title'),
  hint1: document.querySelector('#hint1'),
  hint2: document.querySelector('#hint2'),
  hint3: document.querySelector('#hint3'),
  answer: document.querySelector('#answerInput'),
  btnTry: document.querySelector('#btnTry'),
  btnNextHint: document.querySelector('#btnNextHint'),
  feedback: document.querySelector('#feedback'),
  btnNextQuestion: document.querySelector('#btnNextQuestion'),
  resName: document.querySelector('#resName'),
  resCPF: document.querySelector('#resCPF'),
  resScore: document.querySelector('#resScore'),
  resTableBody: document.querySelector('#resTableBody'),
  rankingList: document.querySelector('#rankingList'),
  btnReplay: document.querySelector('#btnReplay'),
};

// ========= Inicialização =========
els.hudTotal.textContent = QUESTIONS.length;

els.cpf.addEventListener('input', (e) => {
  e.target.value = cpfMask(e.target.value);
});

els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = els.name.value.trim();
  const cpf = els.cpf.value.trim();
  if (!name) { alert('Informe seu nome para começar.'); return; }
  if (cpf && !isValidCPF(cpf)) { alert('CPF inválido. Confira os dígitos.'); return; }

  state.player.name = name;
  state.player.cpf = cpf;
  els.hudName.textContent = name;

  switchTo(2);
  loadQuestion(0);
});

els.btnTry.addEventListener('click', onTryAnswer);
els.answer.addEventListener('keydown', (e) => { if (e.key === 'Enter') onTryAnswer(); });

els.btnNextHint.addEventListener('click', () => {
  if (state.hintLevel < 3) {
    state.hintLevel++;
    revealHints();
    setFeedback(`Pista ${state.hintLevel} liberada.`, '');
    els.answer.focus();
  } else {
    setFeedback('Essa foi a última pista — tente responder!', '');
    els.answer.focus();
  }
});

els.btnNextQuestion.addEventListener('click', () => {
  const next = state.current + 1;
  if (next < QUESTIONS.length) {
    loadQuestion(next);
  } else {
    finishGame();
  }
});

els.btnReplay.addEventListener('click', () => {
  resetGame();
});

function switchTo(n) {
  screens.s1.classList.toggle('active', n === 1);
  screens.s2.classList.toggle('active', n === 2);
  screens.s3.classList.toggle('active', n === 3);
}

function loadQuestion(index) {
  state.current = index;
  state.hintLevel = 1;
  state.attemptsInThisQuestion = 0;
  els.btnNextQuestion.classList.add('hidden');
  els.btnNextHint.disabled = false;
  els.feedback.textContent = '';
  els.answer.value = '';
  els.answer.disabled = false;
  els.btnTry.disabled = false;

  const q = QUESTIONS[index];
  els.hudStage.textContent = String(index + 1);
  els.qTitle.textContent = q.title;
  els.hint1.textContent = 'Pista 1: ' + q.hints[0];
  els.hint2.textContent = 'Pista 2: ' + q.hints[1];
  els.hint3.textContent = 'Pista 3: ' + q.hints[2];

  revealHints();
  els.answer.focus();
}

function revealHints() {
  els.hint1.classList.remove('hidden');
  els.hint2.classList.toggle('hidden', state.hintLevel < 2);
  els.hint3.classList.toggle('hidden', state.hintLevel < 3);
}

function onTryAnswer() {
  const q = QUESTIONS[state.current];
  const attempt = normalize(els.answer.value);
  if (!attempt) {
    setFeedback('Digite uma resposta para tentar.', 'err');
    els.answer.focus();
    return;
  }
  state.attemptsInThisQuestion++;

  const ok = q.accepted.some(acc => normalize(acc) === attempt);

  if (ok) {
    const pts = POINTS[state.hintLevel] || 0;
    state.score += pts;
    els.hudScore.textContent = String(state.score);
    setFeedback(`✔️ Correto! Você acertou na Pista ${state.hintLevel} (+${pts} pontos).`, 'ok');

    // Registrar histórico
    state.history.push({
      idx: state.current + 1,
      title: q.title,
      finalAnswer: q.canonical,
      hintLevel: state.hintLevel,
      attempts: state.attemptsInThisQuestion,
      points: pts
    });

    // Travar entrada até próxima questão
    els.answer.disabled = true;
    els.btnTry.disabled = true;
    els.btnNextHint.disabled = true;
    els.btnNextQuestion.classList.remove('hidden');
  } else {
    if (state.hintLevel < 3) {
      setFeedback('❌ Quase lá! Revele a próxima pista ou tente de novo.', 'err');
    } else {
      setFeedback('❌ Ainda não. Dica: releia as pistas com calma e tente novamente.', 'err');
    }
  }
}

function setFeedback(msg, cls) {
  els.feedback.className = 'feedback' + (cls ? ' ' + cls : '');
  els.feedback.textContent = msg;
}

function finishGame() {
  // Preencher resultados
  els.resName.textContent = state.player.name || '—';
  els.resCPF.textContent = maskCPF(state.player.cpf);
  els.resScore.textContent = String(state.score);

  // Tabela
  els.resTableBody.innerHTML = '';
  state.history.forEach((h, i) => {
    const tr = document.createElement('tr');
    const fb = feedbackPerQuestion(h);
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${escapeHTML(h.title)}</td>
      <td>${escapeHTML(h.finalAnswer)}</td>
      <td>Pista ${h.hintLevel}</td>
      <td>${h.points}</td>
      <td>${escapeHTML(fb)}</td>
    `;
    els.resTableBody.appendChild(tr);
  });

  // Ranking local
  updateRankingLocal();
  switchTo(3);
}

function feedbackPerQuestion(h) {
  if (h.hintLevel === 1) return 'Acertou de primeira! Excelente leitura de contexto.';
  if (h.hintLevel === 2) return 'Boa! A segunda pista destravou o raciocínio.';
  return 'Mandou bem! A terceira pista confirmou a resposta.';
}

function updateRankingLocal() {
  try {
    const key = 'cosmos_ranking_v1';
    const store = JSON.parse(localStorage.getItem(key) || '[]');
    store.push({
      name: state.player.name,
      cpf: state.player.cpf,
      score: state.score,
      date: new Date().toISOString()
    });
    store.sort((a, b) => (b.score - a.score) || a.name.localeCompare(b.name));
    const top = store.slice(0, 5);
    localStorage.setItem(key, JSON.stringify(store));

    els.rankingList.innerHTML = '';
    top.forEach((r, idx) => {
      const li = document.createElement('li');
      li.textContent = `${idx + 1}. ${r.name} — ${r.score} pts (${maskCPF(r.cpf)})`;
      els.rankingList.appendChild(li);
    });
  } catch (err) {
    console.error('Ranking local indisponível', err);
    els.rankingList.innerHTML = '<li>Ranking indisponível neste navegador.</li>';
  }
}

function resetGame() {
  state.player = { name: '', cpf: '' };
  state.current = 0;
  state.hintLevel = 1;
  state.score = 0;
  state.attemptsInThisQuestion = 0;
  state.history = [];

  els.name.value = '';
  els.cpf.value = '';
  els.hudName.textContent = '—';
  els.hudScore.textContent = '0';
  els.answer.value = '';
  els.feedback.textContent = '';

  switchTo(1);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
