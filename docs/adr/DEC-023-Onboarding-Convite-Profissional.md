---
tags: [fechou, adr, dec-023, onboarding, convite, seguranca]
created: 2026-07-28
updated: 2026-10-19
status: vigente
---

# DEC-023 — Onboarding Self-Service de Profissionais via Link de Convite

> **Objetivo deste documento:** Especificar o fluxo seguro de convite de profissionais por link temporário e o isolamento criptográfico entre token de convite e token de sessão.

---

## 1. Contexto e Problema
Criar senhas manualmente para cada profissional na tela da gestora gera atrito e compartilhamento inseguro de senhas. Por outro lado, assinar um JWT de convite com os mesmos claims de um JWT de sessão permitiria que o token da URL fosse injetado no cookie `fechou_session` para autenticar sem aceitar o convite.

## 2. Decisão Técnica
1. **Emissão (`POST /api/profissionais/convite`, papel `gestor`):** Gera um JWT de curta duração (`48h`) contendo obrigatoriamente `{ purpose: 'invite', salonId, profissionalId, nome, salonNome }` e retorna a URL `/aceitar-convite?token=...`.
2. **Isolamento de Escopo:** O Middleware Edge (`src/middleware.ts`) **rejeita** qualquer token no cookie `fechou_session` que contenha `purpose === 'invite'` (ou que não possua `userId` válido de sessão).
3. **Aceite (`GET/POST /api/auth/aceitar-convite`):** Exige `payload.purpose === 'invite'`, verifica no banco que `profissional.salonId === payload.salonId` e `profissional.ativo === true`, grava o hash `bcrypt` da senha escolhida pela profissional no registro `User(role: 'profissional')` e emite um novo token de sessão real.

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Incluir e validar `purpose: 'invite'` em toda emissão e leitura do token de convite.
- **DON'T:** Nunca incluir `role: 'profissional'` sem `purpose: 'invite'` no token de convite nem aceitar token de sessão na rota de convite.

## 4. Verificação Automatizada
- Testes unitários e de rota garantindo que um token de convite enviado no cookie `fechou_session` recebe `401 Unauthorized` no Middleware.
