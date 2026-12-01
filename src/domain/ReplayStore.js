class ReplayStore {
  constructor() {
    this.reset(null);
  }

  reset(match) {
    this.currentMatch = match;
    this.events = [];
    this.eventIds = new Set();
    this.statsEventIds = new Set();
    this.stats = {
      blue: { goals: 0, shots: 0, saves: 0, assists: 0, demos: 0 },
      orange: { goals: 0, shots: 0, saves: 0, assists: 0, demos: 0 }
    };
  }

  append(event) {
    if (!this.currentMatch || event.matchId !== this.currentMatch.id) return;
    if (this.eventIds.has(event.id)) return;
    this.eventIds.add(event.id);
    this.events.push(event);
    this.events.sort((left, right) => left.sequence - right.sequence);
  }

  count(event) {
    if (!this.currentMatch || event.matchId !== this.currentMatch.id) return;
    if (this.statsEventIds.has(event.id)) return;
    this.statsEventIds.add(event.id);
    const teamStats = this.stats[event.teamId];
    const statKey = {
      goal: 'goals',
      shot: 'shots',
      save: 'saves',
      assist: 'assists',
      demo: 'demos'
    }[event.type];
    if (statKey && teamStats) teamStats[statKey] += 1;
  }

  snapshot(nsqStatus) {
    const goals = this.stats.blue.goals + '-' + this.stats.orange.goals;
    return {
      match: this.currentMatch,
      events: this.events,
      stats: this.stats,
      score: goals,
      nsq: nsqStatus
    };
  }
}

module.exports = new ReplayStore();
