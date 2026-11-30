// ============================================================================
// ARQUIVO: backend/functions/src/modules/tesouraria/routes/checkoutPixRoutes.ts
// ============================================================================
import { Router } from "express";

import { validateToken } from "../../../shared/middlewares/authMiddleware";
import { criarRateLimiterPorUsuario } from "../../../shared/middlewares/rateLimitMiddleware";
import { validate } from "../../../shared/middlewares/validate";
import { criarCheckoutPix } from "../controllers/criarCheckoutPixController";
import { receberWebhookCheckoutPix } from "../controllers/receberWebhookCheckoutPixController";
import { simularPagamentoPix } from "../controllers/simularPagamentoPixController";
import {
  cancelarCheckoutPix,
  cancelarCheckoutPixPorReferencia,
} from "../controllers/cancelarCheckoutPixController";
import { confirmarEnvioCheckoutPix } from "../controllers/confirmarEnvioCheckoutPixController";
import { checkoutPixSchema } from "../schemas/checkoutPixSchema";
import { confirmarEnvioCheckoutPixSchema } from "../schemas/confirmarEnvioCheckoutPixSchema";

const checkoutPixRoutes = Router();

const rateLimiterCheckoutPorUsuario = criarRateLimiterPorUsuario({
  maxPorMinuto: 30,
  mensagemErro: "Muitas tentativas de checkout em sequência. Aguarde alguns segundos e tente novamente.",
});

checkoutPixRoutes.post(
  "/checkout/pix",
  validateToken,
  rateLimiterCheckoutPorUsuario,
  validate(checkoutPixSchema),
  criarCheckoutPix,
);

checkoutPixRoutes.post(
  "/checkout/pix/webhook",
  receberWebhookCheckoutPix,
);

checkoutPixRoutes.post(
  "/checkout/pix/:id/simular-pagamento",
  validateToken,
  rateLimiterCheckoutPorUsuario,
  simularPagamentoPix,
);

checkoutPixRoutes.post(
  "/checkout/pix/:id/cancelar",
  validateToken,
  rateLimiterCheckoutPorUsuario,
  cancelarCheckoutPix,
);

checkoutPixRoutes.post(
  "/checkout/pix/por-referencia/:referenceId/cancelar",
  validateToken,
  rateLimiterCheckoutPorUsuario,
  cancelarCheckoutPixPorReferencia,
);

checkoutPixRoutes.post(
  "/checkout/pix/:id/confirmar-envio",
  validateToken,
  rateLimiterCheckoutPorUsuario,
  validate(confirmarEnvioCheckoutPixSchema),
  confirmarEnvioCheckoutPix,
);

export default checkoutPixRoutes;
