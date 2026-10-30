'use client'

import { useQuery } from '@tanstack/react-query'

import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_CADASTRO_MS, STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import {
  decodificarBalcao,
  decodificarCatalogo,
  decodificarClientesDaGestora,
  decodificarClientesDaProfissional,
  decodificarDiaDaProfissional,
  decodificarHorarios,
  decodificarSemana,
  decodificarSessaoDaAgenda,
  type ClienteParaMarcar,
} from './agenda-contract'

/** Chave própria: o `salonId` ainda não é conhecido, então ela não cabe na fábrica `qk` (mesmo motivo da moldura). */
export const CHAVE_SESSAO_DA_AGENDA = ['moldura', 'sessao-da-agenda'] as const

/** `GET /api/auth/me` completo (papel, `profissionalId`, `slug`). A sessão não sobrevive à moldura. */
export function useSessaoDaAgenda() {
  return useQuery({
    queryKey: CHAVE_SESSAO_DA_AGENDA,
    queryFn: ({ signal }) => requestJson('/api/auth/me', decodificarSessaoDaAgenda, { signal, cache: 'no-store' }),
    staleTime: 60_000,
    gcTime: 0,
  })
}

/**
 * Balcão do dia ampliado: lacunas, equipe, espera e "agora". Ao vivo: `atendimento.*` e `agendamento.*` invalidam
 * a família `agenda` (mapa único em `shared/live/event-keys.ts`). Trocar de dia mantém o anterior na tela.
 */
export function useBalcao(salaoId: string, data: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.agenda.balcao(salaoId, data ?? 'hoje'),
    queryFn: ({ signal }) =>
      requestJson(`/api/agenda/hoje${data ? `?data=${encodeURIComponent(data)}` : ''}`, decodificarBalcao, { signal, cache: 'no-store' }),
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Ocupação da semana (`GET /api/agenda/semana?inicio=`), só gestora e recepção. */
export function useSemana(salaoId: string, inicio: string | null, habilitado = true) {
  const consulta = useLiveQuery({
    queryKey: qk.agenda.semana(salaoId, inicio ?? ''),
    queryFn: ({ signal }) =>
      requestJson(`/api/agenda/semana?inicio=${encodeURIComponent(inicio ?? '')}`, decodificarSemana, { signal, cache: 'no-store' }),
    enabled: habilitado && inicio !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Dia da profissional logada (`GET /api/profissional/agenda?data=`). Preço e divisão não são decodificados. */
export function useDiaDaProfissional(salaoId: string, data: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.agenda.profissionalDia(salaoId, data ?? ''),
    queryFn: ({ signal }) =>
      requestJson(`/api/profissional/agenda?data=${encodeURIComponent(data ?? '')}`, decodificarDiaDaProfissional, { signal, cache: 'no-store' }),
    enabled: data !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Atendimentos da profissional logada num intervalo de datas civis (`GET /api/profissional/agenda?inicio=&fim=`). */
export function useIntervaloDaProfissional(salaoId: string, inicio: string, fim: string) {
  const consulta = useLiveQuery({
    queryKey: qk.agenda.profissionalIntervalo(salaoId, inicio, fim),
    queryFn: ({ signal }) =>
      requestJson(`/api/profissional/agenda?inicio=${encodeURIComponent(inicio)}&fim=${encodeURIComponent(fim)}`, decodificarDiaDaProfissional, {
        signal,
        cache: 'no-store',
      }),
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Serviços e adicionais do salão (`GET /api/agenda/publica?slug=`), aberto a todos os papéis do balcão. */
export function useCatalogoParaMarcar(salaoId: string, slug: string | null, habilitado: boolean) {
  const consulta = useQuery({
    queryKey: qk.agenda.catalogo(salaoId),
    queryFn: ({ signal }) =>
      requestJson(`/api/agenda/publica?slug=${encodeURIComponent(slug ?? '')}`, decodificarCatalogo, { signal, cache: 'no-store' }),
    enabled: habilitado && slug !== null,
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Horários livres de uma profissional no dia para uma duração (`GET /api/agenda/disponibilidade`). O servidor decide. */
export function useHorariosLivres(salaoId: string, args: { slug: string | null; profissionalId: string | null; data: string | null; duracaoMin: number | null; habilitado: boolean }) {
  const { slug, profissionalId, data, duracaoMin, habilitado } = args
  const pronto = habilitado && !!slug && !!profissionalId && !!data && !!duracaoMin
  const consulta = useQuery({
    queryKey: qk.agenda.horarios(salaoId, profissionalId ?? '', data ?? '', duracaoMin ?? 0),
    queryFn: ({ signal }) =>
      requestJson(
        `/api/agenda/disponibilidade?slug=${encodeURIComponent(slug ?? '')}&profissionalId=${encodeURIComponent(profissionalId ?? '')}&data=${encodeURIComponent(data ?? '')}&duracaoServico=${duracaoMin ?? 0}`,
        decodificarHorarios,
        { signal, cache: 'no-store' },
      ),
    enabled: pronto,
    staleTime: 15_000,
  })
  return { consulta, estado: toReadState(consulta) }
}

/**
 * Clientes para marcar horário.
 * - gestora: `GET /api/clientes` (lista inteira; a busca por nome ou telefone é feita na tela);
 * - profissional: `GET /api/profissional/clientes?q=` (mínimo de 2 caracteres, até 10, só nome, telefone e visitas);
 * - recepção: sem rota liberada (M1), então a consulta fica desligada e a tela mostra "em breve".
 */
export function useClientesParaMarcar(salaoId: string, papel: 'gestor' | 'recepcionista' | 'profissional', termo: string) {
  const busca = termo.trim()
  const habilitado = papel === 'gestor' || (papel === 'profissional' && busca.length >= 2)
  const consulta = useQuery<ClienteParaMarcar[]>({
    queryKey: qk.agenda.clientesParaMarcar(salaoId, papel === 'profissional' ? busca : 'todas'),
    queryFn: ({ signal }) =>
      papel === 'profissional'
        ? requestJson(`/api/profissional/clientes?q=${encodeURIComponent(busca)}`, decodificarClientesDaProfissional, { signal, cache: 'no-store' })
        : requestJson('/api/clientes', decodificarClientesDaGestora, { signal, cache: 'no-store' }),
    enabled: habilitado,
    staleTime: papel === 'gestor' ? STALE_TIME_CADASTRO_MS : 30_000,
  })
  return { consulta, estado: toReadState(consulta), habilitado }
}
