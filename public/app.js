const teamSelect = document.getElementById('team-select');
const playerSelect = document.getElementById('player-select');
const timelineList = document.getElementById('timeline-list');
const toast = document.getElementById('toast');
let lastState = null;
let toastTimer = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function showToast(message, kind) {
  toast.textContent = message;
  toast.className = 'toast show' + (kind ? ' ' + kind : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

async function api(path, options) {
  const response = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options && options.headers) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Falha na comunicação com o servidor.');
  return data;
}

function updatePlayerChoices(match) {
  const selectedTeam = match.teams.find((team) => team.id === teamSelect.value) || match.teams[0];
  playerSelect.innerHTML = selectedTeam.players
    .map((player) => '<option value="' + escapeHtml(player.id) + '">' + escapeHtml(player.name) + '</option>')
    .join('');
  playerSelect.value = selectedTeam.players[0].id;
}

function renderNqs(status) {
  const entries = [
    ['publisher-state', status.publisher],
    ['broker-state', status.publisher],
    ['timeline-state', status.timeline],
    ['statistics-state', status.statistics]
  ];
  for (const [id, value] of entries) {
    const element = document.getElementById(id);
    element.classList.toggle('connected', value === 'connected');
    element.classList.toggle('connecting', value === 'connecting');
  }
  const pill = document.getElementById('nsq-pill');
  const statusText = document.getElementById('nsq-status');
  pill.className = 'nsq-pill ' + (status.publisher === 'connected' ? 'connected' : status.publisher === 'connecting' ? 'connecting' : 'offline');
  statusText.textContent = status.publisher === 'connected' ? 'BROKER ONLINE' : status.publisher === 'connecting' ? 'CONECTANDO' : 'OFFLINE';
}

function renderStats(stats) {
  const pairs = [
    ['goals', 'blue-goals', 'orange-goals'],
    ['shots', 'blue-shots', 'orange-shots'],
    ['saves', 'blue-saves', 'orange-saves'],
    ['assists', 'blue-assists', 'orange-assists']
  ];
  for (const [key, blueId, orangeId] of pairs) {
    document.getElementById(blueId).textContent = stats.blue[key];
    document.getElementById(orangeId).textContent = stats.orange[key];
  }
  const blueTotal = Object.values(stats.blue).reduce((sum, value) => sum + value, 0);
  const orangeTotal = Object.values(stats.orange).reduce((sum, value) => sum + value, 0);
  const total = blueTotal + orangeTotal;
  document.getElementById('broker-count').textContent = String(lastState ? lastState.events.length : total).padStart(2, '0');
  const bluePercent = total === 0 ? 50 : Math.round((blueTotal / total) * 100);
  document.getElementById('blue-possession').style.width = bluePercent + '%';
  document.getElementById('orange-possession').style.width = (100 - bluePercent) + '%';
}

function renderTimeline(events) {
  document.getElementById('event-count').textContent = String(events.length).padStart(2, '0');
  const progress = Math.min(100, events.length * 12);
  document.getElementById('timeline-progress').style.width = progress + '%';
  if (events.length === 0) {
    timelineList.innerHTML = '<div class="empty-state"><span class="empty-ball">◉</span><strong>ARE YOU READY?</strong><span>Registre a primeira jogada para iniciar o replay.</span></div>';
    return;
  }
  timelineList.innerHTML = events.slice(-9).reverse().map((event) => {
    const teamClass = event.teamColor === 'orange' ? 'orange' : 'blue';
    const symbol = { kickoff: '⚑', goal: '✦', shot: '↗', save: '◈', assist: '⌁', demo: '✹' }[event.type] || '•';
    return '<article class="event-row ' + teamClass + ' ' + escapeHtml(event.type) + '">' +
      '<time>' + escapeHtml(event.clock) + '</time>' +
      '<span class="event-marker">' + symbol + '</span>' +
      '<span class="event-copy"><strong>' + escapeHtml(event.label) + '</strong><small>' + escapeHtml(event.playerName) + ' · ' + escapeHtml(event.teamShortName) + '</small></span>' +
      '<span class="event-sequence">#' + String(event.sequence).padStart(2, '0') + '</span>' +
      '</article>';
  }).join('');
}

function render(state) {
  if (!state || !state.match) return;
  lastState = state;
  const match = state.match;
  const blue = match.teams.find((team) => team.id === 'blue');
  const orange = match.teams.find((team) => team.id === 'orange');
  const stats = state.stats;
  const blueScore = stats.blue.goals;
  const orangeScore = stats.orange.goals;
  const kickoffConsumed = state.events.some((event) => event.type === 'kickoff');
  const hasKickoff = state.kickoffStarted || kickoffConsumed;

  document.getElementById('arena-name').textContent = match.arena.toUpperCase();
  document.getElementById('blue-name').textContent = blue.name;
  document.getElementById('orange-name').textContent = orange.name;
  document.getElementById('blue-score').textContent = blueScore;
  document.getElementById('orange-score').textContent = orangeScore;
  const winner = blueScore > orangeScore ? 'BLUE VENCE' : orangeScore > blueScore ? 'ORANGE VENCE' : 'EMPATE';
  const matchLabel = {
    ready: 'AGUARDANDO KICKOFF',
    live: 'PARTIDA EM ANDAMENTO',
    overtime: 'PRORROGAÇÃO / GOL DE OURO',
    finished: 'FIM DE JOGO / ' + winner
  }[state.status] || 'AGUARDANDO KICKOFF';
  document.getElementById('match-state').textContent = kickoffConsumed && state.status === 'live'
    ? 'KICKOFF / PARTIDA AO VIVO'
    : matchLabel;
  document.getElementById('match-clock').textContent = state.clock;
  const percent = state.progressPercent;
  document.getElementById('progress-fill').style.width = percent + '%';
  const progressLabel = state.status === 'ready' ? '5:00 ATÉ O KICKOFF'
    : state.status === 'live' ? state.clock + ' RESTANTES'
      : state.status === 'overtime' ? 'PRORROGAÇÃO'
        : 'FIM DE JOGO';
  document.getElementById('progress-text').textContent = percent + '% · ' + progressLabel;
  renderStats(stats);
  renderTimeline(state.events);
  renderNqs(state.nsq);
  document.querySelectorAll('[data-action]:not([data-action="kickoff"])').forEach((button) => {
    button.disabled = !hasKickoff;
  });
  document.querySelector('[data-action="kickoff"]').disabled = hasKickoff;
  document.getElementById('advance-button').disabled = !hasKickoff || state.status === 'finished';

  if (!teamSelect.dataset.ready) {
    teamSelect.dataset.ready = 'true';
    updatePlayerChoices(match);
  }
}

async function refreshState() {
  try {
    render(await api('/api/state'));
  } catch (error) {
    document.getElementById('nsq-pill').className = 'nsq-pill offline';
    document.getElementById('nsq-status').textContent = 'API OFFLINE';
  }
}

async function submitAction(type, button) {
  button.disabled = true;
  try {
    await api('/api/actions', {
      method: 'POST',
      body: JSON.stringify({
        type,
        teamId: teamSelect.value,
        playerId: playerSelect.value
      })
    });
    showToast('Jogada publicada em match-events.', 'success');
    await refreshState();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => submitAction(button.dataset.action, button));
});

teamSelect.addEventListener('change', () => {
  if (lastState) updatePlayerChoices(lastState.match);
});

document.getElementById('reset-button').addEventListener('click', async () => {
  try {
    await api('/api/reset', { method: 'POST', body: '{}' });
    await refreshState();
    showToast('Nova partida pronta para o kickoff.', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

document.getElementById('advance-button').addEventListener('click', async () => {
  try {
    const result = await api('/api/time/advance', { method: 'POST', body: '{}' });
    await refreshState();
    showToast('Relógio avançou 30 segundos: ' + result.clock, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

document.getElementById('demo-button').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api('/api/demo', { method: 'POST', body: '{}' });
    showToast('Replay de demonstração publicado.', 'success');
    await refreshState();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

refreshState();
setInterval(refreshState, 800);
