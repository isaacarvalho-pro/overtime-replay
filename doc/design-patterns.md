# Padrões de projeto — Overtime Replay

**Domínio:** simulação de uma partida de futebol com carros. As entidades principais são Match, Team, Player e MatchEvent. Cada ação registrada durante a partida vira um evento assíncrono processado pelo NSQ.

## Singleton — criacional

**Aplicação:** NsqClientSingleton mantém uma instância do cliente NSQ por processo Node.js. O publicador e os consumidores compartilham o mesmo estado de conexão.

**Justificativa:** evita criar vários publicadores concorrentes com configurações diferentes e deixa visível o estado da integração com o broker. A classe oferece getInstance() para obter o cliente único.

## Builder — criacional

**Aplicação:** MatchBuilder monta a partida por etapas: arena, duração e duas equipes com seus jogadores. O método build() valida os dados e produz o objeto Match.

**Justificativa:** a partida reúne vários elementos do domínio e precisa nascer com uma configuração coerente. O Builder mantém essa montagem fora da lógica de publicação e facilita criar outras partidas sem construtores longos.

## Adapter — estrutural

**Aplicação:** NsqEventPublisherAdapter oferece ao serviço de replay uma operação de domínio, publishMatchEvent(event), e converte o evento para o formato serializado publicado pelo cliente nsqjs no tópico match-events.

**Justificativa:** o serviço de partida não precisa conhecer detalhes do cliente NSQ, da conexão TCP ou da serialização da mensagem. Se a tecnologia de mensageria mudar, a integração fica concentrada no Adapter.

## Command — comportamental

**Aplicação:** cada jogada é representada por um comando concreto: ShotCommand, SaveCommand, GoalCommand, AssistCommand ou DemoActionCommand. O comando valida a equipe, identifica o jogador e produz um MatchEvent com sequência e tempo de partida.

**Justificativa:** transforma ações do usuário em operações explícitas e separadas. A interface pode solicitar um tipo de ação sem conhecer como o evento é formado ou enviado ao NSQ; novos tipos de jogada podem ser adicionados criando outros comandos.

## Integração com NSQ

O servidor publica os eventos no tópico match-events. O canal timeline atualiza o replay ordenado pela sequência da partida; o canal statistics agrega gols, chutes, defesas e assistências. Como os canais recebem fluxos independentes, cada consumidor pode evoluir sem acoplar a interface aos demais processamentos. As telas mostram o estado produzido após o consumo das mensagens.

## Referências

- GAMMA, Erich et al. Design Patterns: Elements of Reusable Object-Oriented Software. Addison-Wesley, 1994.
- [NSQ — Design](https://nsq.io/overview/design.html).
- [NSQ — Client Libraries](https://nsq.io/clients/client_libraries.html).
- [nsqjs — documentação do cliente Node.js](https://github.com/dudleycarr/nsqjs).
