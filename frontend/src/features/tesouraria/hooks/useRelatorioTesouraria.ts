import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { invalidarCachesTesourariaEAderido } from "@/shared/utils/cacheInvalidation";
import { relatorioTesourariaService } from "../services/relatorioTesourariaService";
import {
  AderidoMetricaDesempenho,
  ResumoGeralDesempenho,
} from "../types/desempenho";
import { RESUMO_GERAL_DESEMPENHO_VAZIO } from "../utils/desempenhoDataUtils";

export interface UseRelatorioTesourariaRetorno {
  resumoGeral: ResumoGeralDesempenho;
  aderidos: AderidoMetricaDesempenho[];
  relatorio: {
    resumoGeral: ResumoGeralDesempenho;
    aderidos: AderidoMetricaDesempenho[];
    rankingAderidos: AderidoMetricaDesempenho[];
  };
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
}

export interface UseRelatorioTesourariaParams {
  /** Controla se a query deve disparar automaticamente (lazy load para aba Aderidos). */
  enabled?: boolean;
}

/**
 * Hook orquestrador do relatório financeiro consolidado da Tesouraria.
 * Compartilha o estado e cache do React Query da chave `["tesouraria", "relatorio"]`
 * entre as páginas e abas que necessitam dos indicadores gerais e da lista de aderidos.
 *
 * @param {UseRelatorioTesourariaParams} [params] - Opções de ativação da query.
 * @returns {UseRelatorioTesourariaRetorno} Dados de resumo, aderidos e callbacks de recarga.
 */
export function useRelatorioTesouraria({
  enabled = true,
}: UseRelatorioTesourariaParams = {}): UseRelatorioTesourariaRetorno {
  const queryClient = useQueryClient();

  const { data, isLoading: carregando, error } = useQuery({
    queryKey: ["tesouraria", "relatorio"],
    queryFn: async () => {
      return relatorioTesourariaService.obterRelatorioTesouraria();
    },
    enabled,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const resumoGeral = data?.resumoGeral || RESUMO_GERAL_DESEMPENHO_VAZIO;
  const aderidos = data?.aderidos || [];
  const erro = error instanceof Error ? error.message : null;

  const relatorio = useMemo(
    () => ({
      resumoGeral,
      aderidos,
      rankingAderidos: aderidos,
    }),
    [aderidos, resumoGeral],
  );

  const recarregar = useCallback(async () => {
    await invalidarCachesTesourariaEAderido(queryClient);
  }, [queryClient]);

  return {
    resumoGeral,
    aderidos,
    relatorio,
    carregando,
    erro,
    recarregar,
  };
}
