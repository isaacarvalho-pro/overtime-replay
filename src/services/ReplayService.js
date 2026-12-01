const { createDemoMatch } = require('../domain/Match');
const { createActionCommand } = require('../domain/ActionCommands');
const replayStore = require('../domain/ReplayStore');
const NsqEventPublisherAdapter = require('../infrastructure/NsqEventPublisherAdapter');
const NsqClientSingleton = require('../infrastructure/NsqClientSingleton');

class ReplayService {
  constructor() {
    this.match = createDemoMatch();
    this.kickoffStarted = false;
    this.startedAt = null;
    this.timeOffsetSeconds = 0;
    replayStore.reset(this.match);
    this.publisher = new NsqEventPublisherAdapter();
  }

  async performAction(input) {
    if (input.type === 'kickoff' && this.kickoffStarted) {
      throw new Error('O kickoff desta partida já foi realizado.');
    }
    if (input.type !== 'kickoff' && !this.kickoffStarted) {
      throw new Error('Faça o kickoff para iniciar a partida antes de registrar jogadas.');
    }
    const clockState = this.clockState();
    if (input.type !== 'kickoff' && clockState.status === 'finished') {
      throw new Error('A partida terminou. Use RESET MATCH para começar outra.');
    }
    const command = createActionCommand(input.type);
    const event = command.execute(this.match, input, clockState.clock);
    await this.publisher.publishMatchEvent(event);
    if (input.type === 'kickoff') {
      this.kickoffStarted = true;
      this.startedAt = Date.now();
      this.timeOffsetSeconds = 0;
    }
    return event;
  }

  advanceTime(seconds = 30) {
    const step = Number(seconds);
    if (!this.kickoffStarted) throw new Error('Faça o kickoff antes de avançar o tempo.');
    if (!Number.isInteger(step) || step < 1 || step > 300) {
      throw new Error('O avanço deve ser entre 1 e 300 segundos.');
    }
    if (this.clockState().status === 'finished') {
      throw new Error('A partida terminou. Use RESET MATCH para começar outra.');
    }
    this.timeOffsetSeconds += step;
    return this.snapshot();
  }

  resetMatch() {
    this.match = createDemoMatch();
    this.kickoffStarted = false;
    this.startedAt = null;
    this.timeOffsetSeconds = 0;
    replayStore.reset(this.match);
    return this.match;
  }

  snapshot() {
    const state = replayStore.snapshot(NsqClientSingleton.getInstance().getStatus());
    return { ...state, ...this.clockState(state) };
  }

  clockState(state = replayStore.snapshot(NsqClientSingleton.getInstance().getStatus())) {
    const durationSeconds = this.match.durationSeconds;
    const elapsedSeconds = this.kickoffStarted
      ? Math.floor((Date.now() - this.startedAt) / 1000) + this.timeOffsetSeconds
      : 0;
    const blueGoals = state.stats.blue.goals;
    const orangeGoals = state.stats.orange.goals;
    let status = 'ready';
    if (this.kickoffStarted) {
      if (elapsedSeconds < durationSeconds) status = 'live';
      else if (blueGoals === orangeGoals) status = 'overtime';
      else status = 'finished';
    }

    const remainingSeconds = Math.max(0, durationSeconds - elapsedSeconds);
    const clock = status === 'overtime'
      ? 'OT +' + formatClock(elapsedSeconds - durationSeconds)
      : status === 'finished' ? '0:00' : formatClock(remainingSeconds);
    return {
      kickoffStarted: this.kickoffStarted,
      status,
      clock,
      elapsedSeconds,
      remainingSeconds,
      progressPercent: Math.min(100, Math.round((elapsedSeconds / durationSeconds) * 100)),
      overtime: status === 'overtime'
    };
  }
}

function formatClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes + ':' + String(remainder).padStart(2, '0');
}

module.exports = new ReplayService();
