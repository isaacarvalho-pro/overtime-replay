const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const replayStore = require('./domain/ReplayStore');
const replayService = require('./services/ReplayService');
const NsqClientSingleton = require('./infrastructure/NsqClientSingleton');

const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const port = Number(process.env.PORT || 3000);
const nsqClient = NsqClientSingleton.getInstance();

nsqClient.startReaders(
  (event) => replayStore.append(event),
  (event) => replayStore.count(event)
);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};

function sendJson(response, statusCode, value) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024 * 1024) throw new Error('A requisição é muito grande.');
  }
  return body ? JSON.parse(body) : {};
}

function serveStatic(request, response) {
  const requestPath = decodeURIComponent((request.url || '/').split('?')[0]);
  const relative = requestPath === '/' ? 'index.html' : requestPath.replace(/^\/+/, '');
  const filePath = path.resolve(publicDir, relative);
  if (!filePath.startsWith(publicDir + path.sep) && filePath !== path.join(publicDir, 'index.html')) {
    response.writeHead(403);
    response.end('Acesso negado');
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404);
      response.end('Página não encontrada');
      return;
    }
    response.writeHead(200, {
      'content-type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
      'cache-control': 'no-cache'
    });
    response.end(content);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  try {
    if (request.method === 'GET' && url.pathname === '/api/state') {
      return sendJson(response, 200, replayService.snapshot());
    }
    if (request.method === 'GET' && url.pathname === '/api/health') {
      return sendJson(response, 200, {
        application: 'online',
        nsq: nsqClient.getStatus()
      });
    }
    if (request.method === 'POST' && url.pathname === '/api/actions') {
      const input = await readJson(request);
      const event = await replayService.performAction(input);
      return sendJson(response, 202, { accepted: true, eventId: event.id, sequence: event.sequence });
    }
    if (request.method === 'POST' && url.pathname === '/api/reset') {
      const match = replayService.resetMatch();
      return sendJson(response, 200, { reset: true, matchId: match.id });
    }
    if (request.method === 'POST' && url.pathname === '/api/time/advance') {
      const state = replayService.advanceTime(30);
      return sendJson(response, 200, { advanced: true, clock: state.clock, status: state.status });
    }
    if (request.method === 'POST' && url.pathname === '/api/demo') {
      replayService.resetMatch();
      const sequence = [
        { type: 'kickoff', teamId: 'blue', playerId: 'blue-1' },
        { type: 'shot', teamId: 'blue', playerId: 'blue-1', advanceBefore: 28 },
        { type: 'save', teamId: 'orange', playerId: 'orange-1', advanceBefore: 45 },
        { type: 'assist', teamId: 'blue', playerId: 'blue-2', advanceBefore: 55 },
        { type: 'goal', teamId: 'blue', playerId: 'blue-1' },
        { type: 'shot', teamId: 'orange', playerId: 'orange-2', advanceBefore: 70 },
        { type: 'goal', teamId: 'orange', playerId: 'orange-2' }
      ];
      for (const action of sequence) {
        if (action.advanceBefore) replayService.advanceTime(action.advanceBefore);
        const { advanceBefore, ...eventAction } = action;
        await replayService.performAction(eventAction);
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      return sendJson(response, 202, { accepted: true, actions: sequence.length });
    }
    if (request.method === 'GET' || request.method === 'HEAD') return serveStatic(request, response);
    return sendJson(response, 404, { error: 'Rota não encontrada.' });
  } catch (error) {
    return sendJson(response, 400, { error: error.message || 'Não foi possível processar a requisição.' });
  }
});

server.listen(port, () => {
  console.log('Overtime Replay em http://localhost:' + port);
});

function shutdown() {
  server.close(() => {
    nsqClient.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
