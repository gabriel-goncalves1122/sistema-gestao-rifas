// ============================================================================
// ARQUIVO: backend/functions/src/modules/tesouraria/helpers/sinalizadorTempoRealHelper.ts
// ============================================================================
import * as admin from "firebase-admin";

const COLECAO_CONFIGURACOES = "configuracoes";
const DOCUMENTO_SYNC_TESOURARIA = "tesouraria_sync";

/**
 * Registra uma marcação leve de atualização em `configuracoes/tesouraria_sync` para que
 * os painéis abertos da Tesouraria detectem alterações via `onSnapshot` imediatamente,
 * mesmo quando originadas de outro container serverless (OCR, webhook, cron ou aderido).
 *
 * Operação best-effort e defensiva: nunca lança exceção caso o Firestore falhe ou esteja
 * parcialmente mockado em testes unitários, preservando o sucesso da transação principal.
 *
 * @param {string} origem - Identificador curto da origem da alteração (ex: `"aceitar_pix"`, `"ocr_concluido"`).
 * @returns {Promise<void>} Conclui após tentar atualizar o documento marcador ou ignora falhas com aviso.
 * @sideEffects Atualiza o documento único `configuracoes/tesouraria_sync` no Firestore.
 */
export async function notificarAtualizacaoTempoRealTesouraria(
  origem: string,
): Promise<void> {
  try {
    if (Array.isArray(admin.apps) && admin.apps.length === 0) {
      return;
    }

    const db = admin.firestore?.();
    if (!db || typeof db.collection !== "function") {
      return;
    }

    const colecao = db.collection(COLECAO_CONFIGURACOES);
    if (!colecao || typeof colecao.doc !== "function") {
      return;
    }

    const docRef = colecao.doc(DOCUMENTO_SYNC_TESOURARIA);
    if (!docRef || typeof docRef.set !== "function") {
      return;
    }

    await docRef.set(
      {
        atualizado_em_ms: Date.now(),
        ultima_origem: origem,
        nonce: Math.random().toString(36).slice(2, 10),
      },
      { merge: true },
    );
  } catch (erro) {
    console.warn(
      `[SinalizadorTempoReal] Falha não-crítica ao sinalizar atualização (${origem}):`,
      erro,
    );
  }
}
