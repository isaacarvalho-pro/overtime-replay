const { randomUUID } = require('node:crypto');

class MatchActionCommand {
  constructor(type, label, description) {
    this.type = type;
    this.label = label;
    this.description = description;
  }

  execute(match, input, clock) {
    const team = match.findTeam(input.teamId);
    if (!team) throw new Error('Selecione uma equipe válida.');
    const player = team.players.find((item) => item.id === input.playerId) || team.players[0];
    const sequence = match.nextEventSequence();
    return {
      id: randomUUID(),
      matchId: match.id,
      sequence,
      type: this.type,
      label: this.label,
      description: this.description,
      teamId: team.id,
      teamName: team.name,
      teamShortName: team.shortName,
      teamColor: team.color,
      playerId: player.id,
      playerName: player.name,
      clock,
      occurredAt: new Date().toISOString()
    };
  }
}

class ShotCommand extends MatchActionCommand {
  constructor() {
    super('shot', 'CHUTE', 'Finalização em direção ao gol.');
  }
}

class SaveCommand extends MatchActionCommand {
  constructor() {
    super('save', 'DEFESA', 'Defesa decisiva para manter o placar.');
  }
}

class GoalCommand extends MatchActionCommand {
  constructor() {
    super('goal', 'GOL', 'A bola balança a rede!');
  }
}

class AssistCommand extends MatchActionCommand {
  constructor() {
    super('assist', 'ASSISTÊNCIA', 'Passe preciso que criou a jogada.');
  }
}

class DemoActionCommand extends MatchActionCommand {
  constructor() {
    super('demo', 'DEMOLIÇÃO', 'Colisão forte abriu espaço na arena.');
  }
}

class KickoffCommand extends MatchActionCommand {
  constructor() {
    super('kickoff', 'KICKOFF', 'Bola em jogo. A partida começou.');
  }
}

function createActionCommand(type) {
  const commands = {
    shot: ShotCommand,
    save: SaveCommand,
    goal: GoalCommand,
    assist: AssistCommand,
    demo: DemoActionCommand,
    kickoff: KickoffCommand
  };
  const CommandClass = commands[type];
  if (!CommandClass) throw new Error('Tipo de jogada inválido.');
  return new CommandClass();
}

module.exports = { createActionCommand };
