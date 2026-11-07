---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# OPS-01 — Dependências verificadas e CI reproduzível

Base ee09ad4. READY para triagem/correções locais, antes de exposição pública. Ownership exclusivo: `package.json`, `package-lock.json`, `.github/workflows/**` e testes específicos de instalação; nenhum outro agente executa install/update enquanto este lote estiver ativo. Leitura: DEVSECOPS, Testing, scripts de banco/E2E, lockfile e AUDIT-SNAPSHOT.json desta pasta.

## Evidência e contrato

`npm audit --omit=dev --json` reexecutado em 2026-10-27 reportou 11 achados agregados (1 crítico, 9 altos, 1 moderado), incluindo Next instalado 16.3.0. É classificação do advisory/dependency graph, não prova de exploração no Fechou. Não usar as contagens históricas de outubro como resultado atual; reexecutar antes/depois e registrar alcance real. O CI publicado de ee09ad4 estava verde; houve correção prévia da entrada opcional SWC para npm 10.9.9.

## Fatias para executor menor

- **DEP-A inventário:** localizar uso/imports das dependências afetadas, versão instalada e advisory oficial, vetor aplicável à configuração real. Classificar exposição runtime/build/ferramenta e justificar; nada é dispensado só porque `npm test` passa. Remover dependência direta comprovadamente não usada pode ser menor risco que upgrade major, mas conferir import dinâmico/scripts/build. Documento de triagem com paths e resultado do audit, sem PII.
- **DEP-B runtime:** corrigir Next/eslint-config-next e demais pacotes alcançáveis com releases compatíveis verificadas no registry/documentação oficial. Não adivinhar versão corrigida a partir desta spec; usar range do advisory atual. Um grupo de dependências acopladas por vez. Preservar Node 22 de CI e compatibilidade do ambiente local, npm10 e versão de Prisma Client/schema. Sem `npm audit fix --force` indiscriminado ou major do Prisma como atalho.
- **DEP-C clean install:** validar lockfile em checkout/diretório isolado sem node_modules, com npm 10.9.9 utilizado pelo CI e npm11 local. Não apagar node_modules do agente que está rodando testes. Comparar diff por versão/metadata e manter entradas opcionais de Linux/arm/musl; patch de uma plataforma não pode quebrar outra.
- **CI-A E2E:** estender workflow existente com job navegador em PostgreSQL exclusivo. Reutilizar fixtures/Playwright, porta/URL/config validadas e artefatos privados sanitizados. Runner local exige Docker; no Actions usar modo CI explicitamente guardado, banco do service identificado e recusar variáveis remotas, sem enfraquecer allowlist para aceitar qualquer host. Não tentar subir Docker Compose privilegiado dentro do service nem copiar .env real. CI existente quality/integration permanece com a mesma força; E2E integra conforme jornadas estiverem prontas, com matriz explícita dos casos ainda pendentes.

## Aceites

AC-OPS1.1: clean install sem EUSAGE nas versões declaradas, TypeScript/lint/arquitetura/unitários/build/worker-check e PostgreSQL reais passam no SHA. AC-OPS1.2: achados críticos/altos relevantes à exposição do piloto resolvidos e audit antes/depois registrado; residual só com justificativa técnica específica e aceite humano, não supressão de advisory. AC-OPS1.3: job E2E executa os cenários presentes contra backend/PG reais; artefatos não contêm tokens/senhas/contatos. AC-OPS1.4: install dos dois jobs mantém lockfile estável e nenhuma atualização sem rastreio.

Reversão preserva lockfile anterior na branch e artefatos; não publicar runtime sabidamente vulnerável para destravar release. Parar se correção exigir alteração incompatível de produto/schema/serviço. Não iniciar deploy ou adquirir infraestrutura.

> Execute DEP-A/B/C ou CI-A atribuído. Você é o único dono do lockfile/workflow; preserve trabalho alheio e use ambiente isolado para instalação. Verifique fontes primárias das versões/advisories atuais, faça mudanças mínimas agrupadas, rode gates e registre achados residuais. Não esconda falha com skip, override sem prova ou aumento de timeout.
