// ============================================================================
// ARQUIVO: backend/functions/src/shared/middlewares/rateLimitMiddleware.ts
// ============================================================================
import express from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

import { AuthRequest } from "./authMiddleware";

/**
 * Opções de configuração para construção de limitadores por usuário autenticado.
 */
export interface RateLimiterUsuarioOptions {
  /** Número máximo de requisições permitidas por minuto por `uid`. */
  maxPorMinuto: number;
  /** Mensagem de erro retornada ao cliente quando o limite individual for excedido. */
  mensagemErro: string;
}

/**
 * Normaliza a chave de endereço IP da requisição para uso seguro no `express-rate-limit`,
 * tratando corretamente endereços IPv4 e IPv6.
 *
 * @param {express.Request} req - Requisição Express recebida.
 * @returns {string} Chave normalizada de IP para contabilização de janela.
 */
export function obterChaveIpRateLimit(req: express.Request): string {
  return ipKeyGenerator(req.ip || req.socket.remoteAddress || "unknown");
}

/**
 * Resolve a chave de rate limiting priorizando o `uid` do usuário autenticado
 * (`req.user.uid` populado por `validateToken`), recorrendo ao IP normalizado apenas
 * quando a requisição não possuir identidade autenticada.
 *
 * Evita que múltiplos aderidos conectados ao mesmo Wi-Fi ou CGNAT sejam bloqueados
 * coletivamente pelo tráfego de outros colegas na mesma rede.
 *
 * @param {express.Request} req - Requisição Express (possivelmente enriquecida com `req.user`).
 * @returns {string} Chave canônica `uid:<id>` ou chave de IP normalizada.
 */
export function obterChaveUsuarioOuIpRateLimit(req: express.Request): string {
  const authReq = req as AuthRequest;
  const uid = authReq.user?.uid?.trim();
  if (uid) {
    return `uid:${uid}`;
  }

  return obterChaveIpRateLimit(req);
}

/**
 * Cria um middleware `express-rate-limit` com escopo por usuário autenticado (`uid`),
 * devendo ser posicionado após `validateToken` nas rotas protegidas.
 *
 * @param {RateLimiterUsuarioOptions} options - Teto por minuto e mensagem de bloqueio.
 * @returns {express.RequestHandler} Middleware de limitação de taxa configurada.
 */
export function criarRateLimiterPorUsuario(
  options: RateLimiterUsuarioOptions,
): express.RequestHandler {
  return rateLimit({
    windowMs: 60_000,
    max: options.maxPorMinuto,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: obterChaveUsuarioOuIpRateLimit,
    message: {
      error: options.mensagemErro,
      code: "RATE_LIMIT",
    },
  });
}
