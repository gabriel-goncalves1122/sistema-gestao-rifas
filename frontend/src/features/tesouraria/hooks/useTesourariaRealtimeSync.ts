// ============================================================================
// ARQUIVO: frontend/src/features/tesouraria/hooks/useTesourariaRealtimeSync.ts
// ============================================================================
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { doc, onSnapshot } from "firebase/firestore";

import { db } from "@/shared/config/firebase";
import { invalidarCachesTesourariaEAderido } from "@/shared/utils/cacheInvalidation";

const DEBOUNCE_SYNC_MS = 1500;

/**
 * Inscreve um listener em tempo real (`onSnapshot`) no documento único
 * `configuracoes/tesouraria_sync` enquanto o painel da Tesouraria estiver ativo.
 * Sempre que uma alteração de pagamento ou bilhete ocorre no servidor (OCR automático,
 * webhook, envio de comprovante pelo aderido ou ação de outro tesoureiro), invalida
 * os caches da Tesouraria com debounce para atualização imediata da tela aberta.
 *
 * @param {boolean} enabled - Indica se a assinatura em tempo real deve permanecer ativa.
 * @sideEffects Mantém assinatura Firestore `onSnapshot` ativa enquanto `enabled` for verdadeiro.
 */
export function useTesourariaRealtimeSync(enabled: boolean): void {
  const queryClient = useQueryClient();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let primeiroSnapshot = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const syncRef = doc(db, "configuracoes", "tesouraria_sync");
      unsubscribe = onSnapshot(
        syncRef,
        () => {
          if (primeiroSnapshot) {
            primeiroSnapshot = false;
            return;
          }

          if (timerRef.current) {
            clearTimeout(timerRef.current);
          }

          timerRef.current = setTimeout(() => {
            void invalidarCachesTesourariaEAderido(queryClient);
          }, DEBOUNCE_SYNC_MS);
        },
        (error) => {
          console.warn("[TesourariaRealtimeSync] Erro ao ouvir atualização:", error);
        },
      );
    } catch (error) {
      console.warn("[TesourariaRealtimeSync] Listener indisponível neste ambiente:", error);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [enabled, queryClient]);
}
