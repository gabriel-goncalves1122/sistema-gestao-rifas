import { Router } from "express";
import { validateToken } from "../../shared/middlewares/authMiddleware";
import { criarRateLimiterPorUsuario } from "../../shared/middlewares/rateLimitMiddleware";
import { notificacoesController } from "./notificacoesController";

const router = Router();

const rateLimiterNotificacoesPorUsuario = criarRateLimiterPorUsuario({
  maxPorMinuto: 120,
  mensagemErro: "Muitas requisições de notificações. Aguarde alguns segundos.",
});

// As rotas aqui herdam o prefixo "/notificacoes" do roteador mestre
router.get(
  "/",
  validateToken,
  rateLimiterNotificacoesPorUsuario,
  notificacoesController.obter,
);
router.put(
  "/ler",
  validateToken,
  rateLimiterNotificacoesPorUsuario,
  notificacoesController.marcarLidas,
);

export default router;
