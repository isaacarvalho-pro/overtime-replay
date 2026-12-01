const NsqClientSingleton = require('./NsqClientSingleton');

// Adapter: oferece uma interface de domínio e traduz a publicação para nsqjs.
class NsqEventPublisherAdapter {
  constructor(client = NsqClientSingleton.getInstance()) {
    this.client = client;
  }

  publishMatchEvent(event) {
    return new Promise((resolve, reject) => {
      this.client.getWriter().publish('match-events', JSON.stringify(event), (error) => {
        if (error) return reject(error);
        resolve();
      });
    });
  }
}

module.exports = NsqEventPublisherAdapter;
