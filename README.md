# Overtime Replay

Simulador de replay de uma partida de futebol com carros, inspirado em Rocket League. O jogador registra chutes, defesas, gols, assistências e demolições. O servidor publica cada jogada no NSQ; consumidores independentes montam a linha do tempo e as estatísticas.

> Projeto acadêmico independente. Não é afiliado à Rocket League, à Psyonix ou à Epic Games. A ilustração da arena é original.

## Autor

- **Nome:** Isaac Carvalho da Mota
- **Matrícula:** 202410004585

## Tecnologias

- Node.js 18 ou superior
- NSQ 1.3.0: nsqd, nsqlookupd e nsqadmin
- nsqjs
- HTML, CSS e JavaScript
- Docker Compose para iniciar os componentes NSQ

## Executar localmente

1. Inicie o Docker Desktop.
2. Na pasta do projeto, execute o comando: docker compose up -d
3. Instale as dependências com npm install.
4. Inicie o servidor com npm start.
5. Acesse [http://localhost:3000](http://localhost:3000).
6. Acompanhe o broker em [http://localhost:4171](http://localhost:4171).

Para encerrar o NSQ, execute docker compose down. Os dados locais da fila ficam no volume Docker nsq-data.

## Demonstração

- Pressione **KICKOFF** para começar a partida.
- O relógio conta cinco minutos em tempo real; **AVANÇAR +30S** acelera a demonstração.
- Depois do kickoff, use os controles de equipe, jogador e jogada para registrar ações.
- Use **RODAR DEMO** para começar uma partida nova e publicar uma sequência de jogadas com intervalos simulados.
- Use os controles de equipe, jogador e jogada para enviar ações individuais.
- Observe o placar, as estatísticas e o replay timeline atualizarem após o consumo das mensagens.
- No NSQ Admin, mostre o tópico match-events e os canais timeline e statistics. Pause um canal, publique uma jogada e veja Depth aumentar; retome-o para demonstrar o consumo da fila.
- Use **RESET MATCH** para iniciar outra partida.

As partidas de demonstração usam nomes e ações fictícias. A linha do tempo e as estatísticas ficam em memória enquanto o servidor está em execução.

## Padrões de projeto

Os padrões criacionais Singleton e Builder, um estrutural Adapter e um comportamental Command estão explicados em [doc/design-patterns.md](doc/design-patterns.md).

## Apresentação do seminário

O arquivo HTML da apresentação sobre NSQ está em [apresentacao/seminario_nsq.html](apresentacao/seminario_nsq.html). Baixe-o e abra no navegador para apresentar os slides.

## Fluxo

Interface → comando da jogada → Adapter → tópico NSQ match-events → canais timeline e statistics → atualização do replay, placar e estatísticas.
