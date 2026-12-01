const { randomUUID } = require('node:crypto');

class Match {
  constructor({ id, arena, durationSeconds, teams }) {
    this.id = id || randomUUID();
    this.arena = arena;
    this.durationSeconds = durationSeconds;
    this.teams = teams;
    this.createdAt = new Date().toISOString();
    this.eventSequence = 0;
  }

  findTeam(teamId) {
    return this.teams.find((team) => team.id === teamId);
  }

  nextEventSequence() {
    this.eventSequence += 1;
    return this.eventSequence;
  }
}

// Builder: centraliza a montagem e validação da partida e das equipes.
class MatchBuilder {
  constructor() {
    this.arena = 'Neo Tokyo';
    this.durationSeconds = 300;
    this.teams = [];
  }

  withArena(arena) {
    this.arena = arena;
    return this;
  }

  withDuration(durationSeconds) {
    this.durationSeconds = durationSeconds;
    return this;
  }

  addTeam(team) {
    this.teams.push({
      ...team,
      players: [...(team.players || [])]
    });
    return this;
  }

  build() {
    if (!this.arena.trim()) throw new Error('A partida precisa ter uma arena.');
    if (!Number.isInteger(this.durationSeconds) || this.durationSeconds < 60) {
      throw new Error('A duração deve ser um número inteiro de pelo menos 60 segundos.');
    }
    if (this.teams.length !== 2) throw new Error('A partida precisa ter duas equipes.');
    for (const team of this.teams) {
      if (!team.id || !team.name || team.players.length === 0) {
        throw new Error('Cada equipe precisa de identificação, nome e jogadores.');
      }
    }
    return new Match({
      id: randomUUID(),
      arena: this.arena,
      durationSeconds: this.durationSeconds,
      teams: this.teams
    });
  }
}

function createDemoMatch() {
  return new MatchBuilder()
    .withArena('Neo Tokyo')
    .withDuration(300)
    .addTeam({
      id: 'blue',
      name: 'AERIAL ACES',
      shortName: 'AAC',
      color: 'blue',
      players: [
        { id: 'blue-1', name: 'Isaac' },
        { id: 'blue-2', name: 'Comet' },
        { id: 'blue-3', name: 'Pulse' }
      ]
    })
    .addTeam({
      id: 'orange',
      name: 'ORBITAL STRIKERS',
      shortName: 'ORB',
      color: 'orange',
      players: [
        { id: 'orange-1', name: 'Nova' },
        { id: 'orange-2', name: 'Blitz' },
        { id: 'orange-3', name: 'Echo' }
      ]
    })
    .build();
}

module.exports = { Match, MatchBuilder, createDemoMatch };
