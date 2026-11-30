// ============================================================================
// ARQUIVO: backend/functions/tests/shared/rateLimitMiddleware.spec.ts
// ============================================================================
import express from "express";
import request from "supertest";
import { describe, expect, it } from "@jest/globals";

import {
  criarRateLimiterPorUsuario,
  obterChaveUsuarioOuIpRateLimit,
} from "../../src/shared/middlewares/rateLimitMiddleware";

describe("rateLimitMiddleware (Isolamento por UID em redes compartilhadas)", () => {
  it("Deve priorizar req.user.uid sobre req.ip ao resolver a chave do rate limiter", () => {
    const reqComUsuario = {
      user: { uid: "ADERIDO_123" },
      ip: "200.131.0.10",
      socket: { remoteAddress: "200.131.0.10" },
    } as unknown as express.Request;

    const reqSemUsuario = {
      ip: "200.131.0.10",
      socket: { remoteAddress: "200.131.0.10" },
    } as unknown as express.Request;

    expect(obterChaveUsuarioOuIpRateLimit(reqComUsuario)).toBe("uid:ADERIDO_123");
    expect(obterChaveUsuarioOuIpRateLimit(reqSemUsuario)).toContain("200.131.0.10");
  });

  it("Deve limitar apenas o usuário que excedeu o teto sem bloquear outro usuário no mesmo IP", async () => {
    const app = express();
    app.use((req, _res, next) => {
      const uid = req.header("x-test-uid");
      if (uid) {
        (req as express.Request & { user?: { uid: string } }).user = { uid };
      }
      next();
    });
    app.use(
      "/teste",
      criarRateLimiterPorUsuario({
        maxPorMinuto: 2,
        mensagemErro: "Limite por usuário atingido",
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );

    expect((await request(app).get("/teste").set("x-test-uid", "UID_A")).status).toBe(200);
    expect((await request(app).get("/teste").set("x-test-uid", "UID_A")).status).toBe(200);

    const excedidoA = await request(app).get("/teste").set("x-test-uid", "UID_A");
    expect(excedidoA.status).toBe(429);
    expect(excedidoA.body.code).toBe("RATE_LIMIT");

    const livreB = await request(app).get("/teste").set("x-test-uid", "UID_B");
    expect(livreB.status).toBe(200);
  });
});
