# Acessos Demo · Studio Exemplo

Ambiente de demonstração e validação local (`127.0.0.1:55434`).

## Salão
- **Nome:** Studio Exemplo
- **Slug:** `studio-exemplo`
- **Link público de agendamento:** `http://localhost:3000/studio-exemplo/agendar`
- **Link com profissional pré-selecionada:** `http://localhost:3000/studio-exemplo/agendar?pro=bruna`

---

## Contas de Acesso

| Papel | Nome | E-mail | Senha | Vínculo | O que testar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Gestora** | Carla Gestora | `demo@fechou.local` | `Demo1234!` | Proprietária / Gestão | Visão geral do dia, fechamento de comandas, agenda em grade/semana, CRM/clientes, extrato financeiro, fechamento de caixa, pagamento de repasses, cadastros e configurações gerais do salão. |
| **Recepção** | Mariana Recepção | `recepcao@fechou.local` | `Demo1234!` | Recepcionista | Agenda do balcão, encaixes rápidos, fila de espera ("chegou sem horário"), atendimento de balcão e conferência de comandas. |
| **Profissional** | Bruna Hair | `bruna@fechou.local` | `Demo1234!` | Comissionada | Painel da profissional no celular (`/pro`), atendimentos de hoje, comanda em andamento, cálculo de comissões, saldo acumulado e extrato de repasses. |
| **Profissional** | Camila Nails | `camila@fechou.local` | `Demo1234!` | Comissionada | Painel móvel de manicure, bloqueio de horários de almoço, visualização da agenda e histórico pessoal de atendimentos. |
| **Profissional** | Dani Mechas | `dani@fechou.local` | `Demo1234!` | Sublocada (aluguel R$ 1.200) | Extrato e ganhos de profissional sublocada, retenção de taxa e repasse sem comissão percentual sobre serviço próprio. |

---

## Reserva Pública do Cliente
- **Fluxo completo de reserva:** `http://localhost:3000/studio-exemplo/agendar`
- **Etapas:** Vitrine de serviços → Detalhes & Adicionais → Escolha de profissional ("Com quem?") → Data & Horário ("Quando?") → Dados da cliente → Confirmação com link de autoatendimento.
- **Autoatendimento da cliente (Minha Reserva):** `http://localhost:3000/studio-exemplo/reagendar/[token]` (gerado após a confirmação para remarcar ou cancelar sem falar com o salão).
