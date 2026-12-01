const nsq = require('nsqjs');

// Singleton: writer e estado de conexão únicos para este processo da aplicação.
class NsqClientSingleton {
  constructor() {
    if (NsqClientSingleton.instance) return NsqClientSingleton.instance;

    this.writer = new nsq.Writer(
      process.env.NSQD_HOST || '127.0.0.1',
      Number(process.env.NSQD_PORT || 4150)
    );
    this.status = {
      publisher: 'connecting',
      timeline: 'connecting',
      statistics: 'connecting'
    };
    this.readerStarted = false;
    this.writer.on('ready', () => {
      this.status.publisher = 'connected';
      console.log('[NSQ] publicador conectado');
    });
    this.writer.on('error', (error) => {
      this.status.publisher = 'disconnected';
      console.error('[NSQ] erro no publicador:', error.message);
    });
    this.writer.on('closed', () => {
      this.status.publisher = 'disconnected';
    });
    this.writer.connect();
    NsqClientSingleton.instance = this;
  }

  static getInstance() {
    if (!NsqClientSingleton.instance) NsqClientSingleton.instance = new NsqClientSingleton();
    return NsqClientSingleton.instance;
  }

  getWriter() {
    return this.writer;
  }

  startReaders(onTimelineEvent, onStatisticsEvent) {
    if (this.readerStarted) return;
    this.readerStarted = true;
    const nsqdTCPAddresses = process.env.NSQD_TCP_ADDRESS || '127.0.0.1:4150';
    this.startReader('timeline', nsqdTCPAddresses, onTimelineEvent);
    this.startReader('statistics', nsqdTCPAddresses, onStatisticsEvent);
  }

  startReader(channel, nsqdTCPAddresses, onEvent) {
    const reader = new nsq.Reader('match-events', channel, {
      nsqdTCPAddresses,
      maxInFlight: 1,
      messageTimeout: 5000
    });
    reader.on('ready', () => {
      this.status[channel] = 'connected';
      console.log('[NSQ] consumidor ' + channel + ' conectado');
    });
    reader.on('error', (error) => {
      this.status[channel] = 'disconnected';
      console.error('[NSQ] erro no consumidor ' + channel + ':', error.message);
    });
    reader.on('nsqd_closed', () => {
      this.status[channel] = 'disconnected';
    });
    reader.on('nsqd_connected', () => {
      this.status[channel] = 'connected';
    });
    reader.on('message', (message) => {
      try {
        onEvent(message.json());
        message.finish();
      } catch (error) {
        console.error('[NSQ] mensagem re-enfileirada:', error.message);
        message.requeue(1000);
      }
    });
    reader.connect();
    this[channel + 'Reader'] = reader;
  }

  getStatus() {
    return { ...this.status };
  }

  close() {
    this.writer.close();
    if (this.timelineReader) this.timelineReader.close();
    if (this.statisticsReader) this.statisticsReader.close();
  }
}

module.exports = NsqClientSingleton;
