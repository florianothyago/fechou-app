---
lifecycle: reference
---
# Docker local do Fechou

Este ambiente é só para aprender e testar neste computador. Não conecte número de WhatsApp nem envie mensagens reais. Ele não configura integrações automaticamente; o envio do Fechou está desativado e fotos usam memória, sendo perdidas ao reiniciar o aplicativo.

## Glossário

- **Imagem:** pacote pronto com programa e dependências. **Container:** processo isolado criado a partir de uma imagem.
- **Dockerfile:** receita para montar uma imagem. **Camada:** resultado de uma etapa dessa receita; o **cache** reaproveita etapas que não mudaram.
- **Multi-stage:** receita com etapas separadas para compilar e executar, deixando ferramentas de construção fora da imagem final.
- **Compose:** arquivo que sobe vários serviços juntos. **Serviço:** definição de um processo, como app ou banco.
- **Volume:** espaço persistente para dados. **Rede:** conexão privada pela qual os serviços se encontram pelo nome.
- **Mapeamento de porta:** ligação entre uma porta do computador e outra do container; `127.0.0.1` limita o acesso ao próprio computador.
- **Healthcheck:** verificação periódica de que um serviço responde. **Variável de ambiente:** configuração passada ao processo; **.env** é um arquivo local com essas configurações.
- **Standalone:** saída do Next que reúne o servidor e arquivos necessários para executar o aplicativo.

## Caminho das conversas

```text
Navegador → app → Postgres do Fechou
              app ↔ Evolution ↔ n8n (possível futuramente; não configurado)
                          ↓
                   Postgres da Evolution
```

## Primeiro uso

1. Abra o Docker Desktop e aguarde iniciar.
2. Na pasta do projeto, rode `cp .env.docker.example .env.docker`. Os valores são fictícios e locais. Não reutilize senhas em produção; não use caracteres especiais na senha do banco sem codificá-los na URL.
3. Rode `npm run docker:up`. Na primeira vez, baixar imagens e construir o aplicativo pode demorar. O serviço `migrate` aplica as alterações do banco e termina.
4. Abra http://127.0.0.1:3200 para o Fechou, http://127.0.0.1:8085 para a Evolution e http://127.0.0.1:5679 para o n8n. O primeiro acesso ao n8n pede criação de conta local.

## Dia a dia

- Subir: `npm run docker:up`. Depois de alterações no código ele reconstrói a imagem.
- Ver estado: `docker compose -f compose.local.yaml --env-file .env.docker ps -a`.
- Ver registros: `npm run docker:logs`; para sair, pressione Ctrl+C.
- Parar: `npm run docker:down`. Os volumes continuam guardados.
- Apagar tudo **deste projeto**, inclusive bancos, fluxos e dados locais, de forma irreversível: `docker compose -f compose.local.yaml --env-file .env.docker down -v`. Confirme antes que está na pasta correta e que o nome no arquivo é `fechou-local`. Não execute em outros projetos.
- Porta ocupada: descubra o processo com `lsof -nP -iTCP:3200 -sTCP:LISTEN` (troque o número pela porta indicada). Pare somente o processo que você reconhecer, ou combine outra porta e ajuste o arquivo e os endereços relacionados.

## Para quando a VPS for escolhida

VPS é um servidor virtual remoto. Antes de usá-la, definir domínio, HTTPS (conexão criptografada) e proxy (intermediário de acesso) para publicar com segurança; backup (cópia recuperável) e teste de restauração para proteger dados; armazenamento de segredos próprio para evitar credenciais nos arquivos; e agendamento do expurgo de fotos para cumprir a retenção. A configuração local não resolve essas decisões nem comprova prontidão para produção. Consulte [OPS-03](../specs/mvp-v3/operations/OPS-03-IMPLANTACAO-NO-SALAO.md).

## Vagas para testes paralelos

Uma vaga (slot) separa o banco e a porta do aplicativo para que pessoas ou agentes rodem testes ao mesmo tempo. A vaga 0 é a padrão e mantém o banco anterior. Cada vaga de 1 a 9 tem projeto e volume Docker próprios.

| Vaga | Porta PostgreSQL | Porta do aplicativo |
| --- | --- | --- |
| 0 | 55435 | 3101 |
| 1–9 | 55441–55449, respectivamente | 3111–3119, respectivamente |

Para preparar uma vaga nova, execute `FECHOU_TEST_SLOT=1 npm run db:e2e:up` e depois `FECHOU_TEST_SLOT=1 npm run db:e2e:migrate`. Use a mesma variável em `npm run test:integration:e2e` ou `npm run test:e2e`. Escolha uma vaga diferente para cada execução concorrente. Uma mensagem avisa se a porta já estiver ocupada.

Para apagar o container e o volume de uma vaga criada para testes, execute `FECHOU_TEST_SLOT=1 npm run db:e2e:down`. O comando confere a identificação descartável antes de remover e recusa a vaga 0. O volume guarda os dados do banco; apagá-lo elimina os dados daquela vaga.
