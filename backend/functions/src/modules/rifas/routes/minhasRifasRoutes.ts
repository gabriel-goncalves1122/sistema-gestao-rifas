// ============================================================================
// ARQUIVO: backend/functions/src/modules/rifas/routes/minhasRifasRoutes.ts
// ============================================================================
import { Router } from "express";

import { validateToken } from "../../../shared/middlewares/authMiddleware";
import { criarRateLimiterPorUsuario } from "../../../shared/middlewares/rateLimitMiddleware";
import { rifasController } from "../rifasController";

const minhasRifasRoutes = Router();

const rateLimiterLeituraPorUsuario = criarRateLimiterPorUsuario({
  maxPorMinuto: 120,
  mensagemErro: "Muitas atualizações em sequência no painel. Aguarde alguns segundos e tente novamente.",
});

// GET /rifas/minhas-rifas
// Retorna os bilhetes vinculados ao aderido autenticado.
minhasRifasRoutes.get(
  "/minhas-rifas",
  validateToken,
  rateLimiterLeituraPorUsuario,
  rifasController.getMinhasRifas,
);

// GET /rifas/meu-relatorio
// Retorna o relatório consolidado de vendas do aderido autenticado.
minhasRifasRoutes.get(
  "/meu-relatorio",
  validateToken,
  rateLimiterLeituraPorUsuario,
  rifasController.obterMeuRelatorioVendas,
);

// GET /rifas/minhas-rifas/relatorio (alias de conveniência)
minhasRifasRoutes.get(
  "/minhas-rifas/relatorio",
  validateToken,
  rateLimiterLeituraPorUsuario,
  rifasController.obterMeuRelatorioVendas,
);

export default minhasRifasRoutes;
