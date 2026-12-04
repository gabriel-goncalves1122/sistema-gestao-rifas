// ============================================================================
// ARQUIVO: backend/functions/src/modules/tesouraria/repositories/tesourariaRelatorioRepository.ts
// ============================================================================

import * as admin from "firebase-admin";

import { Bilhete, Usuario } from "../../types/models";
import {
  aplicarSelectSeguro,
  CAMPOS_PROJECAO_BILHETE_TESOURARIA,
} from "../helpers/pixTransacoesHelper";
import {
  extrairDocsSnapshot,
  MapaVendedores,
  cpfEhValido,
  criarMapaVendedores,
} from "../helpers/vendedorLookupHelper";
import { DadosAtualizacaoCompradorCompra } from "../types/tesourariaTypes";

const CAMPOS_PROJECAO_USUARIO_RELATORIO = [
  "nome",
  "cpf",
  "email",
  "curso",
  "cargo",
  "modalidade",
  "modalidade_adesao",
  "role",
  "meta",
] as const;

const CAMPOS_PROJECAO_BILHETE_HISTORICO_PAGO = [
  "status",
  "pix_order_id",
  "pix_reference_id",
  "provedor_pagamento",
  "comprovante_url",
  "comprador_id",
  "comprador_nome",
  "comprador_email",
  "comprador_telefone",
  "vendedor_id",
  "vendedor_nome",
  "vendedor_cpf",
  "data_reserva",
  "data_pagamento",
  "valor_bruto",
  "valor_pago",
  "correcao_pendente",
] as const;

const CAMPOS_PROJECAO_BILHETE_HISTORICO = [
  ...CAMPOS_PROJECAO_BILHETE_HISTORICO_PAGO,
  "data_expiracao",
  "status_pagamento_banco",
  "status_validacao",
  "motivo_recusa",
] as const;

const CACHE_VENDEDORES_HISTORICO_TTL_MS = 5 * 60 * 1000;
let cacheMapaVendedoresHistorico: {
  mapa: MapaVendedores;
  expiraEm: number;
} | null = null;

/**
 * Repositório Firestore dedicado às consultas de relatório/histórico da Tesouraria
 * e à atualização transacional de dados cadastrais do comprador e seus bilhetes.
 */
export class TesourariaRelatorioRepository {
  /**
   * Limpa o cache em memória do mapa de vendedores utilizado no histórico.
   */
  static limparCacheVendedoresHistorico(): void {
    cacheMapaVendedoresHistorico = null;
  }

  /**
   * Carrega simultaneamente a coleção de usuários e todos os bilhetes ativos em venda/pagos.
   */
  static async carregarUsuariosEBilhetesRelatorio() {
    const db = admin.firestore();
    const bilhetesQuery = aplicarSelectSeguro(
      db.collection("bilhetes").where("status", "in", ["pago", "pendente", "reservado"]),
      CAMPOS_PROJECAO_BILHETE_TESOURARIA,
    );
    const usuariosQuery = aplicarSelectSeguro(
      db.collection("usuarios"),
      CAMPOS_PROJECAO_USUARIO_RELATORIO,
    );

    const [usuariosSnap, bilhetesSnap] = await Promise.all([
      usuariosQuery.get(),
      bilhetesQuery.get(),
    ]);

    return {
      usuariosDocs: extrairDocsSnapshot<Partial<Usuario>>(usuariosSnap),
      bilhetesDocs: extrairDocsSnapshot<Bilhete>(bilhetesSnap),
    };
  }

  /**
   * Carrega os bilhetes negociados (ou apenas `"pago"` quando filtrado) com projeção enxuta sem `analise_ocr`
   * e, apenas quando necessário, o mapa de vendedores (com cache de 5 minutos) para enriquecimento.
   *
   * @param {{ statusFiltro?: "pago" }} [opcoes] - Filtro opcional de status no servidor.
   */
  static async carregarHistoricoComVendedores(opcoes?: { statusFiltro?: "pago" }) {
    const db = admin.firestore();
    const apenasPagos = opcoes?.statusFiltro === "pago";
    const consultaBase = apenasPagos
      ? db.collection("bilhetes").where("status", "==", "pago")
      : db
          .collection("bilhetes")
          .where("status", "in", ["pago", "pendente", "reservado", "recusado"]);

    const bilhetesQuery = aplicarSelectSeguro(
      consultaBase,
      apenasPagos
        ? CAMPOS_PROJECAO_BILHETE_HISTORICO_PAGO
        : CAMPOS_PROJECAO_BILHETE_HISTORICO,
    );

    const bilhetesSnap = await bilhetesQuery.get();
    const bilhetesDocs = extrairDocsSnapshot<Bilhete>(bilhetesSnap);

    const precisaEnriquecerVendedor = bilhetesDocs.some((doc) => {
      const data = doc.data() as Bilhete;
      return Boolean(
        data.vendedor_id && (!cpfEhValido(data.vendedor_cpf) || !data.vendedor_nome),
      );
    });

    let mapaVendedores: MapaVendedores | null = null;
    if (precisaEnriquecerVendedor) {
      const agora = Date.now();
      if (cacheMapaVendedoresHistorico && cacheMapaVendedoresHistorico.expiraEm > agora) {
        mapaVendedores = cacheMapaVendedoresHistorico.mapa;
      } else {
        const usuariosQuery = aplicarSelectSeguro(
          db.collection("usuarios"),
          CAMPOS_PROJECAO_USUARIO_RELATORIO,
        );
        const usuariosSnap = await usuariosQuery.get();
        const usuariosDocs = extrairDocsSnapshot<Partial<Usuario>>(usuariosSnap);
        if (usuariosDocs.length > 0) {
          mapaVendedores = criarMapaVendedores(usuariosDocs);
          cacheMapaVendedoresHistorico = {
            mapa: mapaVendedores,
            expiraEm: Date.now() + CACHE_VENDEDORES_HISTORICO_TTL_MS,
          };
        }
      }
    }

    return { bilhetesDocs, mapaVendedores };
  }

  /**
   * Atualiza os dados do comprador na coleção `compradores` (fonte de verdade)
   * e propaga para todos os bilhetes vinculados dentro de uma transação ACID (`runTransaction`),
   * executando todas as leituras antes das escritas para prevenir TOCTOU.
   *
   * @param {string} compradorId - ID do documento em `compradores`.
   * @param {DadosAtualizacaoCompradorCompra} dados - Novos dados cadastrais.
   * @returns {Promise<Record<string, unknown>>} Resumo da operação transacional.
   * @throws {Error} `"COMPRA_NAO_ENCONTRADA"` se nenhum bilhete estiver associado a `compradorId`.
   * @transactional Executa em `db.runTransaction`.
   */
  static async atualizarCompradorAtomicamente(
    compradorId: string,
    dados: DadosAtualizacaoCompradorCompra,
  ) {
    const db = admin.firestore();

    return db.runTransaction(async (transaction) => {
      const bilhetesQuery = db
        .collection("bilhetes")
        .where("comprador_id", "==", compradorId);
      const bilhetesSnap = await transaction.get(bilhetesQuery);

      if (bilhetesSnap.empty) {
        throw new Error("COMPRA_NAO_ENCONTRADA");
      }

      const compradorRef = db.collection("compradores").doc(compradorId);
      const compradorSnap = await transaction.get(compradorRef);

      const bilheteAtualizado = {
        comprador_nome: dados.nome,
        comprador_email: dados.email || null,
        comprador_telefone: dados.telefone || null,
      };

      const compradorDocAtualizado = {
        nome: dados.nome,
        email: dados.email || null,
        telefone: dados.telefone || null,
      };

      const pixOrderIds = new Set<string>();
      bilhetesSnap.docs.forEach((doc) => {
        const bilhete =
          (typeof (doc as any).data === "function" ? (doc as any).data() : (doc as any).data) || {};
        if (bilhete.pix_order_id) {
          pixOrderIds.add(String(bilhete.pix_order_id));
        }
        transaction.update(doc.ref, bilheteAtualizado);
      });

      if (compradorSnap.exists) {
        transaction.update(compradorRef, compradorDocAtualizado);
      }

      pixOrderIds.forEach((orderId) => {
        const pagRef = db.collection("pagamentos_pix").doc(orderId);
        transaction.set(
          pagRef,
          {
            comprador_nome: dados.nome,
            comprador_email: dados.email || null,
            comprador_telefone: dados.telefone || null,
          },
          { merge: true },
        );
      });

      return {
        comprador_id: compradorId,
        ...compradorDocAtualizado,
        rifasAtualizadas: bilhetesSnap.size,
        compradorDocumentoAtualizado: compradorSnap.exists,
      };
    });
  }
}
