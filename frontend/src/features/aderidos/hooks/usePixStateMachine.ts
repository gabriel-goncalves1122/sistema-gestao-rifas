import { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../../shared/config/firebase";

import { checkoutPixService } from "../services/checkoutPixService";
import { storageService } from "@/shared/services/storageService";
import { copiarTextoParaAreaTransferencia } from "@/shared/utils/arquivosBrowser";
import { extrairMensagemErro } from "@/shared/utils/errors";
import { CheckoutPixCobranca } from "../types/checkoutPix";
import { obterMensagemErroPix } from "../utils/errorsPix";
import { checkoutStorage } from "../utils/checkoutStorage";
import { mapearStatusBancoPix } from "../utils/statusPixUtils";

export type PixStatus =
  | "idle"
  | "gerando"
  | "aguardando_pagamento"
  | "enviando_comprovante"
  | "sucesso"
  | "erro"
  | "expirado"
  | "cancelado";

interface DadosGerarCobrancaPix {
  nome: string;
  telefone: string;
  email?: string;
  documento?: string;
}

interface UsePixStateMachineParams {
  sessaoCheckoutId: string;
  numerosRifas: string[];
  invalidarDadosPainel: () => Promise<void>;
  onSuccess?: () => void;
}

/**
 * Hook controlador da Máquina de Estados Finita (FSM) do Checkout Pix do aderido.
 * Governa todo o ciclo de vida da compra com suporte a Gateway Automático e Pix Offline com Comprovante.
 */
export function usePixStateMachine({
  sessaoCheckoutId,
  numerosRifas,
  invalidarDadosPainel,
  onSuccess,
}: UsePixStateMachineParams) {
  const [cobrancaPix, setCobrancaPix] = useState<CheckoutPixCobranca | null>(
    () => checkoutStorage.get().cobrancaPix,
  );
  const [status, setStatus] = useState<PixStatus>(() => {
    const saved = checkoutStorage.get().cobrancaPix;
    if (!saved) return "idle";
    if (saved.status === "pago") return "sucesso";
    if (saved.status === "expirado") return "expirado";
    if (saved.status === "cancelado") return "cancelado";
    return "aguardando_pagamento";
  });

  const [erro, setErro] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);
  const isMounted = useRef(true);
  const currentGeracaoId = useRef<string | null>(null);
  const pendingAborts = useRef<Set<string>>(new Set());
  const ultimoUploadComprovanteRef = useRef<{
    chave: string;
    comprovanteUrl: string;
  } | null>(null);
  const invalidarDadosPainelRef = useRef(invalidarDadosPainel);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    invalidarDadosPainelRef.current = invalidarDadosPainel;
  }, [invalidarDadosPainel]);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    checkoutStorage.update({ cobrancaPix });
  }, [cobrancaPix]);

  /**
   * Reseta o estado local da máquina de estados Pix de volta para `idle`.
   *
   * @param {boolean} [limparSessao=false] - Se `true`, limpa também o ID da sessão de checkout no storage local.
   */
  const resetarFluxo = useCallback((limparSessao: boolean = false) => {
    setCobrancaPix(null);
    setErro(null);
    setStatus("idle");
    setCancelando(false);
    setEnviandoComprovante(false);
    ultimoUploadComprovanteRef.current = null;
    checkoutStorage.update({ cobrancaPix: null });
    if (limparSessao) {
      checkoutStorage.update({ sessaoCheckoutId: null });
    }
  }, []);

  /**
   * Marca o Pix como expirado localmente na interface sem cancelar no backend.
   */
  const marcarComoExpiradoLocal = useCallback(() => {
    setStatus("expirado");
    setCobrancaPix((prev) => (prev ? { ...prev, status: "expirado" } : null));
  }, []);

  const aguardandoPagamentoAtivo = status === "aguardando_pagamento";
  const cobrancaPixId = cobrancaPix?.id ?? null;

  /**
   * Listener em tempo real do Firestore para detectar liquidação ou cancelamento da ordem Pix.
   */
  useEffect(() => {
    if (!cobrancaPixId || !aguardandoPagamentoAtivo) return;

    const pagamentoRef = doc(db, "pagamentos_pix", cobrancaPixId);

    const unsubscribe = onSnapshot(
      pagamentoRef,
      (docSnap) => {
        if (!isMounted.current) return;

        if (checkoutStorage.get().cobrancaPix?.id !== cobrancaPixId) {
          return;
        }

        if (docSnap.exists()) {
          const dados = docSnap.data();
          const novoStatusLocal = mapearStatusBancoPix(
            String(dados.status_pagamento_banco),
          );

          if (novoStatusLocal === "pago") {
            setStatus("sucesso");
            setCobrancaPix((prev) => (prev ? { ...prev, status: "pago" } : null));
            Promise.resolve(invalidarDadosPainelRef.current?.()).catch(console.warn);
          } else if (novoStatusLocal === "cancelado") {
            setStatus("cancelado");
            setCobrancaPix((prev) => (prev ? { ...prev, status: "cancelado" } : null));
            Promise.resolve(invalidarDadosPainelRef.current?.()).catch(console.warn);
          }
        }
      },
      (error) => {
        console.warn("Erro ao ouvir snapshot do pagamento pix:", error);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [cobrancaPixId, aguardandoPagamentoAtivo]);

  /**
   * Dispara a geração de uma nova cobrança Pix no backend.
   *
   * @param {DadosGerarCobrancaPix} dados - Dados cadastrais do pagador.
   */
  const gerarCobranca = useCallback(
    async (dados: DadosGerarCobrancaPix) => {
      if (numerosRifas.length === 0) {
        setErro("Nenhuma rifa selecionada para pagamento.");
        return;
      }

      setStatus("gerando");
      setErro(null);

      const requestId = Date.now().toString();
      currentGeracaoId.current = requestId;

      try {
        const cobranca = await checkoutPixService.criarCobrancaPix({
          nome: dados.nome,
          telefone: dados.telefone,
          email: dados.email,
          documento: dados.documento,
          numerosRifas,
          sessaoCheckoutId,
        });

        // Se o componente desmontou enquanto gerava, ou o usuário fechou o modal
        if (!isMounted.current || pendingAborts.current.has(requestId)) {
          pendingAborts.current.delete(requestId);
          try {
            await checkoutPixService.cancelarCobrancaPix(cobranca.id, false);
          } catch (e) {
            console.error("Falha ao abortar cobrança órfã:", e);
          }
          return;
        }

        setCobrancaPix(cobranca);
        setStatus("aguardando_pagamento");
        invalidarDadosPainel?.();
      } catch (error: unknown) {
        if (!isMounted.current) return;
        setErro(obterMensagemErroPix(error));
        setStatus("erro");
      }
    },
    [numerosRifas, sessaoCheckoutId, invalidarDadosPainel],
  );

  /**
   * Confirma o envio de comprovante bancário obrigatório,
   * fazendo upload seguro e garantindo transição das rifas para status 'pendente' em análise.
   */
  const confirmarEnvioComprovante = useCallback(
    async (
      arquivoComprovante: File,
      hashComprovante?: string | null,
      mimeType?: string,
    ) => {
      if (!cobrancaPix) return;

      if (!arquivoComprovante) {
        setErro("Anexe o comprovante de pagamento antes de enviar.");
        return;
      }

      setEnviandoComprovante(true);
      setErro(null);

      try {
        const chaveArquivo = `${cobrancaPix.id}:${arquivoComprovante.name}:${arquivoComprovante.size}:${arquivoComprovante.lastModified}:${hashComprovante || ""}`;
        let comprovanteUrl =
          ultimoUploadComprovanteRef.current?.chave === chaveArquivo
            ? ultimoUploadComprovanteRef.current.comprovanteUrl
            : "";

        if (!comprovanteUrl) {
          comprovanteUrl = await storageService.uploadComprovante(
            arquivoComprovante,
            mimeType,
          );
          ultimoUploadComprovanteRef.current = {
            chave: chaveArquivo,
            comprovanteUrl,
          };
        }

        await checkoutPixService.confirmarEnvioPix(
          cobrancaPix.id,
          comprovanteUrl,
          hashComprovante,
        );
        ultimoUploadComprovanteRef.current = null;

        if (isMounted.current) {
          setStatus("sucesso");
          setCobrancaPix((prev) => (prev ? { ...prev, status: "pago" } : null));
        }

        try {
          await invalidarDadosPainelRef.current?.();
        } catch (errInvalidacao) {
          console.warn("Falha ao revalidar painel após envio de comprovante:", errInvalidacao);
        }
        onSuccessRef.current?.();
      } catch (error: unknown) {
        if (isMounted.current) {
          setErro(obterMensagemErroPix(error));
        }
      } finally {
        if (isMounted.current) {
          setEnviandoComprovante(false);
        }
      }
    },
    [cobrancaPix],
  );

  /**
   * Solicita o cancelamento da cobrança Pix ativa.
   *
   * @param {boolean} [reterReserva=false] - Se `true`, mantém os bilhetes reservados no carrinho.
   */
  const cancelarCobranca = useCallback(
    async (reterReserva: boolean = false) => {
      if (!cobrancaPix) return;

      setCancelando(true);
      try {
        await checkoutPixService.cancelarCobrancaPix(cobrancaPix.id, reterReserva);
        if (isMounted.current) {
          resetarFluxo(true);
        }
        invalidarDadosPainel?.();
      } catch (error: unknown) {
        if (!isMounted.current) return;

        const mensagemErro = extrairMensagemErro(error, "");
        const isJaAprovado =
          mensagemErro.includes("PAGAMENTO_JA_APROVADO") ||
          mensagemErro.includes("STATUS_INVALIDO_CANCELAMENTO") ||
          mensagemErro.includes("approved");

        if (isJaAprovado) {
          setStatus("sucesso");
          setCobrancaPix((prev) => (prev ? { ...prev, status: "pago" } : null));
          invalidarDadosPainel?.();
          return;
        }

        setErro(obterMensagemErroPix(error));
        setTimeout(() => {
          if (isMounted.current) setErro(null);
        }, 5000);
      } finally {
        if (isMounted.current) setCancelando(false);
      }
    },
    [cobrancaPix, resetarFluxo, invalidarDadosPainel],
  );

  /**
   * Libera totalmente a reserva dos bilhetes e encerra a sessão de checkout Pix.
   * Só apaga o estado local após confirmação do backend (ou se a cobrança já não existir/tiver sido paga),
   * impedindo que falhas transitórias deixem bilhetes travados sem possibilidade de novo cancelamento.
   *
   * @returns {Promise<boolean>} `true` se o cancelamento/liberação foi concluído; `false` se falhou e manteve a sessão ativa.
   */
  const liberarReservaTotal = useCallback(async (): Promise<boolean> => {
    if (cobrancaPix && cobrancaPix.status !== "pago" && status !== "sucesso") {
      setCancelando(true);
      try {
        await checkoutPixService.cancelarCobrancaPix(cobrancaPix.id, false);
        if (isMounted.current) {
          resetarFluxo(true);
        }
        Promise.resolve(invalidarDadosPainelRef.current?.()).catch(console.warn);
        return true;
      } catch (error: unknown) {
        const mensagemErro = extrairMensagemErro(error, "");
        const statusHttp =
          typeof error === "object" && error !== null && "status" in error
            ? Number((error as { status?: unknown }).status)
            : undefined;

        const jaFinalizado =
          statusHttp === 404 ||
          mensagemErro.includes("PAGAMENTO_NOT_FOUND") ||
          mensagemErro.includes("PAGAMENTO_JA_APROVADO") ||
          mensagemErro.includes("STATUS_INVALIDO_CANCELAMENTO");

        if (jaFinalizado) {
          if (isMounted.current) {
            resetarFluxo(true);
          }
          Promise.resolve(invalidarDadosPainelRef.current?.()).catch(console.warn);
          return true;
        }

        if (isMounted.current) {
          setErro(obterMensagemErroPix(error));
        }
        return false;
      } finally {
        if (isMounted.current) {
          setCancelando(false);
        }
      }
    }

    resetarFluxo(true);
    Promise.resolve(invalidarDadosPainelRef.current?.()).catch(console.warn);
    return true;
  }, [cobrancaPix, status, resetarFluxo]);

  /**
   * Registra a solicitação de cancelamento da requisição em voo se o modal fechar.
   */
  const abortarGeracaoPendente = useCallback(() => {
    if (currentGeracaoId.current) {
      pendingAborts.current.add(currentGeracaoId.current);
    }
  }, []);

  /**
   * Copia a chave Pix Copia e Cola para a área de transferência.
   */
  const copiarPix = useCallback((): boolean => {
    if (!cobrancaPix?.copiaECola) return false;
    return copiarTextoParaAreaTransferencia(cobrancaPix.copiaECola);
  }, [cobrancaPix]);

  return {
    status,
    cobrancaPix,
    erro,
    cancelando,
    enviandoComprovante,
    gerarCobranca,
    confirmarEnvioComprovante,
    cancelarCobranca,
    copiarPix,
    resetarFluxo,
    marcarComoExpiradoLocal,
    liberarReservaTotal,
    abortarGeracaoPendente,
  };
}
