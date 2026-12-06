import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { baixarCsv } from "@/shared/utils/arquivosBrowser";
import { invalidarCachesTesourariaEAderido } from "@/shared/utils/cacheInvalidation";
import { normalizarTexto } from "@/shared/utils/formatadores";
import { TransacaoTesouraria } from "../types/auditoriaCompras";
import {
  calcularContagensAuditoria,
  calcularResumoAuditoria,
} from "../utils/auditoriaComprasMetricasUtils";
import { criarCsvAuditoriaCompras } from "../utils/auditoriaComprasExportUtils";
import { auditoriaComprasService } from "../services/auditoriaComprasService";

import { useAuditoriaComprasFiltros } from "./useAuditoriaComprasFiltros";
import { useAuditoriaComprasAcoes } from "./useAuditoriaComprasAcoes";

interface DadosEdicaoComprador {
  nome: string;
  email?: string | null;
  telefone?: string | null;
}

/**
 * Hook de controlador para a página de Auditoria de Compras da Tesouraria.
 * Orquestra carregamento via cache do React Query, filtros, ações de conciliação
 * manual e diálogos de edição e inspeção.
 */
export function useAuditoriaComprasController() {
  const queryClient = useQueryClient();

  const {
    data: historicoTransacoes = [],
    isLoading: carregando,
    isFetching: atualizando,
    isError: erroCarregamento,
    refetch: recarregarHistoricoDireto,
  } = useQuery<TransacaoTesouraria[]>({
    queryKey: ["tesouraria", "auditoria-historico"],
    queryFn: () => auditoriaComprasService.buscarHistoricoDetalhado(),
    staleTime: 60_000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  const recarregarHistorico = useCallback(async () => {
    await recarregarHistoricoDireto();
  }, [recarregarHistoricoDireto]);

  // Modals state
  const [compraSelecionada, setCompraSelecionada] =
    useState<TransacaoTesouraria | null>(null);
  const [compraEdicao, setCompraEdicao] =
    useState<TransacaoTesouraria | null>(null);
  const [compraRecusa, setCompraRecusa] =
    useState<TransacaoTesouraria | null>(null);
  const [comprovanteUrl, setComprovanteUrl] = useState<string | null>(null);

  const carregarHistorico = useCallback(async () => {
    await invalidarCachesTesourariaEAderido(queryClient);
  }, [queryClient]);

  // A tela de Auditoria exibe exclusivamente compras pagas
  const transacoesPagas = useMemo(
    () =>
      historicoTransacoes.filter(
        (compra) => normalizarTexto(compra.status) === "pago",
      ),
    [historicoTransacoes],
  );

  // Hook composition
  const {
    filtros,
    comprasFiltradas,
    filtrosAtivos,
    possuiResultados,
    setFiltros,
    limparFiltros,
  } = useAuditoriaComprasFiltros(transacoesPagas);

  const {
    salvandoEdicao,
    erroEdicao,
    setErroEdicao,
    reenviandoEmailComprovanteId,
    feedbackEmailComprovante,
    setFeedbackEmailComprovante,
    salvarEdicaoComprador,
    reenviarEmailComprovante,
    processandoAcaoId,
    feedbackAcao,
    setFeedbackAcao,
    aceitarCompraManual,
    negarCompraManual,
  } = useAuditoriaComprasAcoes(carregarHistorico);

  const resumo = useMemo(
    () => calcularResumoAuditoria(comprasFiltradas),
    [comprasFiltradas],
  );

  const contagens = useMemo(
    () => calcularContagensAuditoria(transacoesPagas),
    [transacoesPagas],
  );

  const baixarCSV = useCallback(() => {
    if (comprasFiltradas.length === 0) return;

    baixarCsv(
      criarCsvAuditoriaCompras(comprasFiltradas),
      `Auditoria_Compras_${new Date().toISOString().split("T")[0]}.csv`,
    );
  }, [comprasFiltradas]);

  const abrirComprovante = useCallback((compra: TransacaoTesouraria) => {
    if (compra.comprovanteUrl) {
      setComprovanteUrl(compra.comprovanteUrl);
    }
  }, []);

  const abrirEdicao = useCallback(
    (compra: TransacaoTesouraria) => {
      setCompraEdicao(compra);
      setErroEdicao(null);
    },
    [setErroEdicao],
  );

  const fecharEdicao = useCallback(() => {
    if (salvandoEdicao) return;
    setCompraEdicao(null);
    setErroEdicao(null);
  }, [salvandoEdicao, setErroEdicao]);

  const wrapperSalvarEdicaoComprador = useCallback(
    async (dados: DadosEdicaoComprador) => {
      const sucesso = await salvarEdicaoComprador(compraEdicao, dados);
      if (sucesso) {
        setCompraEdicao(null);
      }
      return sucesso;
    },
    [compraEdicao, salvarEdicaoComprador],
  );

  const wrapperNegarCompra = useCallback(
    async (compra: TransacaoTesouraria, motivo: string) => {
      const sucesso = await negarCompraManual(compra, motivo);
      if (sucesso) {
        setCompraRecusa(null);
      }
      return sucesso;
    },
    [negarCompraManual],
  );

  return {
    carregando,
    atualizando,
    erroCarregamento,
    recarregarHistorico,
    filtros,
    comprasFiltradas,
    resumo,
    contagens,
    compraSelecionada,
    compraEdicao,
    comprovanteUrl,
    salvandoEdicao,
    erroEdicao,
    reenviandoEmailComprovanteId,
    feedbackEmailComprovante,
    filtrosAtivos,
    possuiResultados,
    setFiltros,
    limparFiltros,
    baixarCSV,
    abrirComprovante,
    fecharComprovante: () => setComprovanteUrl(null),
    abrirDetalhes: setCompraSelecionada,
    fecharDetalhes: () => setCompraSelecionada(null),
    abrirEdicao,
    fecharEdicao,
    salvarEdicaoComprador: wrapperSalvarEdicaoComprador,
    reenviarEmailComprovante,
    fecharFeedbackEmailComprovante: () => setFeedbackEmailComprovante(null),
    carregarHistorico,
    processandoAcaoId,
    feedbackAcao,
    fecharFeedbackAcao: () => setFeedbackAcao(null),
    aceitarCompraManual,
    negarCompraManual: wrapperNegarCompra,
    compraRecusa,
    abrirRecusa: setCompraRecusa,
    fecharRecusa: () => setCompraRecusa(null),
  };
}
