// ============================================================================
// HOOK: useRifasData
//
// Busca e gerencia os dados remotos do painel do aderido:
// - Lista de rifas do usuario autenticado
// - Notificacoes do usuario autenticado
//
// Usa TanStack Query para cache, revalidacao e optimistic updates.
// Centraliza a logica de fetching, invalidacao e correcao de dados recusados.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { collection, onSnapshot, query, where } from "firebase/firestore";

import { db } from "@/shared/config/firebase";
import { storageService } from "@/shared/services/storageService";
import { useAuthController } from "@/features/auth/hooks/useAuthController";
import { useNotificacoes } from "@/shared/hooks/useNotificacoes";
import { invalidarCachesTesourariaEAderido } from "@/shared/utils/cacheInvalidation";

import { aderidoRifaService } from "../services/aderidoRifaService";
import {
  DadosCorrecaoRecusa,
  NotificacaoAderido,
  RifaAderido,
} from "../types/painelAderido";
import { sanitizarDadosCliente } from "@/shared/utils/sanitizadores";
import {
  filtrarApenasNotificacoesValidas,
  filtrarApenasRifasValidas,
} from "../utils/validadores";

const QUERY_STALE_TIME = 60_000; // 1 minuto; atualizações em tempo real continuam via onSnapshot
const QUERY_GC_TIME = 600_000; // 10 minutos
const REALTIME_DEBOUNCE_MS = 800;

/**
 * Lê um array armazenado em `localStorage` com proteção contra JSON inválido ou bloqueio de storage.
 *
 * @param {string} chave - Chave do registro no `localStorage`.
 * @returns {T[]} Lista restaurada ou array vazio em caso de falha/corrupção.
 */
function lerCacheArraySeguro<T>(chave: string): T[] {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return [];
    const parsed = JSON.parse(bruto);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Persiste dados em `localStorage` ignorando falhas de cota (`QuotaExceededError`) ou modo privado.
 *
 * @param {string} chave - Chave de armazenamento.
 * @param {unknown} valor - Valor serializável em JSON.
 */
function salvarCacheSeguro(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Evita que falhas de QuotaExceededError ou privacidade interrompam queries do painel
  }
}

export function useRifasData() {
  const { buscarNotificacoes, marcarNotificacoesLidas } = useNotificacoes();
  const { usuarioAtual, loading: authCarregando } = useAuthController();
  const queryClient = useQueryClient();
  const usuarioId = usuarioAtual?.uid;
  const consultasAtivas = !authCarregando && Boolean(usuarioId);

  const rifasQueryKey = useMemo(
    () => ["aderidos", "minhas-rifas", usuarioId] as const,
    [usuarioId],
  );

  const notificacoesQueryKey = useMemo(
    () => ["aderidos", "notificacoes", usuarioId] as const,
    [usuarioId],
  );

  const rifasQuery = useQuery({
    queryKey: rifasQueryKey,
    queryFn: async () => {
      const dados = await aderidoRifaService.buscarMinhasRifas();
      const validadas = filtrarApenasRifasValidas(dados);
      if (usuarioId) {
        salvarCacheSeguro(`rifas_cache_${usuarioId}`, validadas);
      }
      return validadas;
    },
    enabled: consultasAtivas,
    staleTime: QUERY_STALE_TIME,
    gcTime: QUERY_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    retry: 1,
  });

  const notificacoesQuery = useQuery({
    queryKey: notificacoesQueryKey,
    queryFn: async () => {
      const dados = await buscarNotificacoes();
      const validadas = filtrarApenasNotificacoesValidas(dados);
      if (usuarioId) {
        salvarCacheSeguro(`notificacoes_cache_${usuarioId}`, validadas);
      }
      return validadas;
    },
    enabled: consultasAtivas,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    staleTime: QUERY_STALE_TIME,
    gcTime: QUERY_GC_TIME,
    retry: 1,
  });

  const minhasRifas = useMemo(() => {
    if (!usuarioId) return [];
    if (rifasQuery.data) return rifasQuery.data;

    // Retorna cache inicial rápido (apenas visual) até a query finalizar
    return lerCacheArraySeguro<RifaAderido>(`rifas_cache_${usuarioId}`);
  }, [rifasQuery.data, usuarioId]);

  const notificacoes = useMemo(() => {
    if (!usuarioId) return [];
    if (notificacoesQuery.data) return notificacoesQuery.data;

    return lerCacheArraySeguro<NotificacaoAderido>(`notificacoes_cache_${usuarioId}`);
  }, [notificacoesQuery.data, usuarioId]);

  const idAderidoRealtime = useMemo(() => {
    const vendedorNaRifa = minhasRifas.find((r) => Boolean(r.vendedor_id))?.vendedor_id;
    return vendedorNaRifa || null;
  }, [minhasRifas]);

  const timerRealtimeRifasRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerRealtimeNotifRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!consultasAtivas || !idAderidoRealtime) return;

    let primeiroSnapshotRifas = true;
    let primeiroSnapshotNotif = true;
    let unsubRifas: (() => void) | undefined;
    let unsubNotif: (() => void) | undefined;

    try {
      const bilhetesQuery = query(
        collection(db, "bilhetes"),
        where("vendedor_id", "==", idAderidoRealtime),
      );
      unsubRifas = onSnapshot(
        bilhetesQuery,
        () => {
          if (primeiroSnapshotRifas) {
            primeiroSnapshotRifas = false;
            return;
          }
          if (timerRealtimeRifasRef.current) {
            clearTimeout(timerRealtimeRifasRef.current);
          }
          timerRealtimeRifasRef.current = setTimeout(() => {
            void queryClient.invalidateQueries({ queryKey: rifasQueryKey });
          }, REALTIME_DEBOUNCE_MS);
        },
        (erro) => {
          console.warn("[useRifasData] Erro no listener de bilhetes:", erro);
        },
      );

      const notifQuery = query(
        collection(db, "notificacoes"),
        where("vendedor_id", "==", idAderidoRealtime),
      );
      unsubNotif = onSnapshot(
        notifQuery,
        () => {
          if (primeiroSnapshotNotif) {
            primeiroSnapshotNotif = false;
            return;
          }
          if (timerRealtimeNotifRef.current) {
            clearTimeout(timerRealtimeNotifRef.current);
          }
          timerRealtimeNotifRef.current = setTimeout(() => {
            void queryClient.invalidateQueries({ queryKey: notificacoesQueryKey });
          }, REALTIME_DEBOUNCE_MS);
        },
        (erro) => {
          console.warn("[useRifasData] Erro no listener de notificações:", erro);
        },
      );
    } catch (erro) {
      console.warn("[useRifasData] Listeners em tempo real indisponíveis:", erro);
    }

    return () => {
      if (timerRealtimeRifasRef.current) {
        clearTimeout(timerRealtimeRifasRef.current);
        timerRealtimeRifasRef.current = null;
      }
      if (timerRealtimeNotifRef.current) {
        clearTimeout(timerRealtimeNotifRef.current);
        timerRealtimeNotifRef.current = null;
      }
      if (typeof unsubRifas === "function") unsubRifas();
      if (typeof unsubNotif === "function") unsubNotif();
    };
  }, [consultasAtivas, idAderidoRealtime, notificacoesQueryKey, queryClient, rifasQueryKey]);

  const invalidarRifas = useCallback(async () => {
    if (!usuarioId) return;
    await queryClient.invalidateQueries({ queryKey: rifasQueryKey });
  }, [queryClient, rifasQueryKey, usuarioId]);

  const invalidarNotificacoes = useCallback(async () => {
    if (!usuarioId) return;
    await queryClient.invalidateQueries({ queryKey: notificacoesQueryKey });
  }, [notificacoesQueryKey, queryClient, usuarioId]);

  const invalidarDadosPainel = useCallback(async () => {
    await invalidarCachesTesourariaEAderido(queryClient);
  }, [queryClient]);

  // ------------------------------------------------------------------
  // Marca notificacoes como lidas (otimista)
  //
  // 1. Atualiza o cache local imediatamente (otimista)
  // 2. Envia os IDs ao backend
  // 3. Se falhar, reverte invalidando o cache para recarregar do servidor
  //
  // Verifica se os IDs pertencem ao usuario antes de enviar (defense-in-depth
  // contra IDOR, mesmo que o backend ja deva validar ownership).
  // ------------------------------------------------------------------
  const marcarNotificacoesLidasOtimista = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;

      const idsPertencemAoUsuario = ids.every((id) =>
        notificacoes.some((n) => n.id === id),
      );

      if (!idsPertencemAoUsuario) return;

      queryClient.setQueryData<NotificacaoAderido[]>(
        notificacoesQueryKey,
        (notificacoesAtuais = notificacoes) =>
          notificacoesAtuais.map((notificacao) => ({
            ...notificacao,
            lida: true,
          })),
      );

      try {
        await marcarNotificacoesLidas(ids);
      } catch {
        await queryClient.invalidateQueries({
          queryKey: notificacoesQueryKey,
        });
      }
    },
    [
      marcarNotificacoesLidas,
      notificacoes,
      notificacoesQueryKey,
      queryClient,
    ],
  );

  // ------------------------------------------------------------------
  // Corrige dados de rifas recusadas
  //
  // Sanitiza os dados antes de enviar para evitar que strings
  // malformadas ou excessivamente longas cheguem ao servidor.
  // ------------------------------------------------------------------
  const corrigirDadosRecusados = useCallback(
    async (numeros: string[], dadosAtualizados: DadosCorrecaoRecusa) => {
      const dadosSanitizados = sanitizarDadosCliente({
        nome: dadosAtualizados.nome,
        telefone: dadosAtualizados.telefone,
        email: dadosAtualizados.email,
      });
      try {
        let comprovanteUrl: string | undefined;
        let hashComprovante: string | null | undefined;

        if (dadosAtualizados.arquivoComprovante) {
          comprovanteUrl = await storageService.uploadComprovante(
            dadosAtualizados.arquivoComprovante,
            dadosAtualizados.mimeTypeComprovante,
          );
          hashComprovante = dadosAtualizados.hashComprovante ?? null;
        }

        await aderidoRifaService.corrigirDadosRifasRecusadas({
          numerosRifas: numeros,
          ...dadosSanitizados,
          ...(comprovanteUrl ? { comprovanteUrl, hashComprovante } : {}),
        });
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const desistirVendaRecusada = useCallback(async (numeros: string[]) => {
    try {
      await aderidoRifaService.desistirRifasRecusadas(numeros);
      return true;
    } catch {
      return false;
    }
  }, []);

  const carregando =
    authCarregando ||
    Boolean(
      usuarioId &&
        (rifasQuery.isLoading || notificacoesQuery.isLoading) &&
        minhasRifas.length === 0 &&
        notificacoes.length === 0,
    );

  const erroCarregamento = Boolean(
    !carregando && rifasQuery.isError && minhasRifas.length === 0,
  );

  const recarregarDados = useCallback(async () => {
    await Promise.all([rifasQuery.refetch(), notificacoesQuery.refetch()]);
  }, [notificacoesQuery, rifasQuery]);

  return {
    usuarioAtual,
    usuarioId,
    carregando,
    erroCarregamento,
    recarregarDados,
    authCarregando,
    minhasRifas,
    notificacoes,
    invalidarRifas,
    invalidarNotificacoes,
    invalidarDadosPainel,
    marcarNotificacoesLidasOtimista,
    corrigirDadosRecusados,
    desistirVendaRecusada,
  };
}
