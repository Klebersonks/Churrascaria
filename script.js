const PRECO = { carne: 60, refri: 8, agua: 4 };   // R$ por kg, litro e litro
const ABRE = 960;                                 // 16:00, em minutos
const FECHA = d => new Date(d + 'T00:00').getDay() === 6 ? 1440 : 1380;  // sábado 00:00, demais 23:00

const $ = id => document.getElementById(id);
const L = n => n.toFixed(2).replace('.', ',');
const R = n => 'R$ ' + L(n);
const hora = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const fmtData = (d, o) => new Date(d + 'T00:00').toLocaleDateString('pt-BR', o);
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

let reservas = [];            // guardadas só na memória (RAM): somem ao recarregar a página
let mesa = 0, atual, filtro = '';

function ir(id) {
  document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === id));
  const n = ['reserva', 'pessoas', 'resumo'].indexOf(id);
  $('passos').hidden = n < 0;
  [...$('passos').children].forEach((li, i) => li.classList.toggle('on', i <= n));
}

function calcular(pessoas) {
  const gramas = p => p.idade < 12 ? 200 : p.sexo === 'M' ? 500 : 300;
  const sub = pessoas.reduce((s, p) => s + gramas(p), 0) / 1000;
  const carne = sub * 1.2;                        // +20% de margem
  const refri = pessoas.length * 0.6;
  const agua = pessoas.length * 0.5;
  const custo = carne * PRECO.carne + refri * PRECO.refri + agua * PRECO.agua;
  return { sub, carne, refri, agua, custo };
}

const cards = c => `<div class="cards">
  <div><b>${L(c.carne)} kg</b>carne (com 20%)</div>
  <div><b>${L(c.refri)} L</b>refrigerante</div>
  <div><b>${L(c.agua)} L</b>água</div>
  <div><b>${R(c.custo)}</b>custo estimado</div></div>`;

/* ---------- reserva ---------- */
const opcoes = (de, ate) => {
  let h = '';
  for (let m = de; m <= ate; m += 30) h += `<option value="${m}">${hora(m)}</option>`;
  return h;
};
const ocupada = (n, d, ini, fim) =>
  reservas.some(r => r.mesa === n && r.data === d && ini < r.fim && fim > r.ini);

function mesasLivres() {
  const d = $('data').value, ini = +$('ini').value, fim = +$('fim').value;
  document.querySelectorAll('.mesa').forEach(b => {
    const n = +b.dataset.n, oc = ini && fim && ocupada(n, d, ini, fim);
    b.disabled = !ini || !fim || oc;
    b.classList.toggle('oc', !!oc);
    if (b.disabled && n === mesa) mesa = 0;
    b.classList.toggle('sel', n === mesa);
  });
}

function ajustaFim() {
  $('fim').innerHTML = opcoes(+$('ini').value + 30, FECHA($('data').value));
  mesasLivres();
}

$('data').min = new Date().toLocaleDateString('sv');
$('data').onchange = () => {
  const d = $('data').value, dia = new Date(d + 'T00:00').getDay();
  const agora = new Date(), hoje = d === agora.toLocaleDateString('sv');
  const de = hoje ? Math.max(ABRE, Math.ceil((agora.getHours() * 60 + agora.getMinutes()) / 30) * 30) : ABRE;
  const ate = FECHA(d) - 30;
  const erro = !d ? '' : dia === 1 ? 'Fechamos às segundas. Escolha de terça a domingo.'
    : de > ate ? 'Já encerramos por hoje. Escolha outra data.' : '';
  $('erroReserva').textContent = erro;
  $('ini').disabled = $('fim').disabled = !d || !!erro;
  $('ini').innerHTML = $('fim').innerHTML = '';
  if (d && !erro) { $('ini').innerHTML = opcoes(de, ate); ajustaFim(); }
  else mesasLivres();
};
$('ini').onchange = ajustaFim;
$('fim').onchange = mesasLivres;

$('mesas').innerHTML = [1, 2, 3, 4, 5, 6]
  .map(n => `<button class="mesa" data-n="${n}" disabled>Mesa ${n}</button>`).join('');
$('mesas').onclick = e => {
  if (!e.target.dataset.n) return;
  mesa = +e.target.dataset.n;
  mesasLivres();
};

$('btnContinuar').onclick = () => {
  const erro = $('ini').disabled || !$('data').value ? 'Escolha uma data válida.' : !mesa ? 'Escolha uma mesa.' : '';
  $('erroReserva').textContent = erro;
  if (erro) return;
  atual = { id: Date.now(), data: $('data').value, mesa, ini: +$('ini').value, fim: +$('fim').value, pessoas: [] };
  $('tituloMesa').textContent = `Mesa ${mesa} · ${fmtData(atual.data)} · ${hora(atual.ini)} às ${hora(atual.fim)}`;
  lista();
  ir('pessoas');
};

/* ---------- convidados ---------- */
const lista = () => $('lista').innerHTML = atual.pessoas.map((p, i) =>
  `<li>${esc(p.nome)} · ${p.idade} anos · ${p.sexo === 'M' ? 'Masc.' : 'Fem.'}
   <button class="x" data-i="${i}">✕</button></li>`).join('');

$('formPessoa').onsubmit = e => {
  e.preventDefault();
  const nome = $('nome').value.trim();
  if (nome.split(/\s+/).length < 2) return alert('Digite o nome completo.');
  if (atual.pessoas.length >= 10) return alert('Mesa lotada (máximo de 10).');
  atual.pessoas.push({ nome, idade: +$('idade').value, sexo: $('sexo').value });
  e.target.reset();
  lista();
};

$('lista').onclick = e => {
  if (e.target.dataset.i) { atual.pessoas.splice(e.target.dataset.i, 1); lista(); }
};

$('btnFinalizar').onclick = () => {
  if (!atual.pessoas.some(p => p.idade >= 18)) return alert('A mesa precisa de pelo menos um adulto (18+).');
  reservas.push(atual);
  $('resumo').innerHTML = `<div class="ticket">
      <span class="selo">✔ Reserva confirmada</span>
      <h2>Sua reserva foi feita!</h2>
      <p class="grande">Mesa ${atual.mesa}</p>
      <p>${fmtData(atual.data, { weekday: 'long', day: '2-digit', month: 'long' })}</p>
      <p>${hora(atual.ini)} às ${hora(atual.fim)}</p>
      <p>${atual.pessoas.map(p => esc(p.nome)).join(', ')}</p>
      <small>Reserva nº ${String(atual.id).slice(-5)} · Apresente seu nome na chegada.</small>
    </div>
    <button onclick="novo()">Voltar ao início</button>`;
  ir('resumo');
};

function novo() {
  mesa = 0;
  $('data').value = '';
  $('data').onchange();
  ir('home');
}

/* ---------- admin ---------- */
const SENHA = 'ADM123';

$('btnAdm').onclick = () => {
  $('formLogin').reset();
  $('erroSenha').textContent = '';
  ir('login');
  $('senha').focus();
};

$('formLogin').onsubmit = e => {
  e.preventDefault();
  if ($('senha').value === SENHA) painel();
  else $('erroSenha').textContent = 'Senha incorreta.';
};

function painel() {
  const rs = reservas.filter(r => !filtro || r.data === filtro)
    .sort((a, b) => a.data.localeCompare(b.data) || a.ini - b.ini);
  const todos = rs.flatMap(r => r.pessoas), t = calcular(todos);
  const itens = rs.map(r => { const c = calcular(r.pessoas); return `
    <article class="res">
      <div class="topo"><span><b>Mesa ${r.mesa}</b> · ${fmtData(r.data)} · ${hora(r.ini)}–${hora(r.fim)}</span>
        <button class="x" data-del="${r.id}">✕</button></div>
      <p class="conv">${r.pessoas.map(p => `${esc(p.nome)} (${p.idade}, ${p.sexo})`).join(' · ')}</p>
      <div class="mini">
        <span><b>${L(c.sub)} kg</b>carne base</span>
        <span><b>${L(c.carne)} kg</b>com +20%</span>
        <span><b>${L(c.refri)} L</b>refrigerante</span>
        <span><b>${L(c.agua)} L</b>água</span>
        <span><b>${R(c.custo)}</b>custo</span>
      </div></article>`; }).join('');
  $('admin').innerHTML = `<h2>Painel do Bené</h2>
    <label>Filtrar por data <input type="date" id="filtro" value="${filtro}"></label>` +
    (!todos.length ? '<p>Nenhuma reserva encontrada.</p>' : `
    <p>${rs.length} reserva(s) · ${todos.length} cliente(s)</p>
    ${cards(t)}
    <p>Custo médio por cliente: <b>${R(t.custo / todos.length)}</b></p>
    <h3>Reservas</h3>${itens}`) + '<button data-ir="home">Sair</button>';
  $('filtro').onchange = e => { filtro = e.target.value; painel(); };
  ir('admin');
}

document.onclick = e => {
  const { ir: tela, del } = e.target.dataset;
  if (tela) ir(tela);
  if (del) { reservas = reservas.filter(r => r.id != del); painel(); }
};
