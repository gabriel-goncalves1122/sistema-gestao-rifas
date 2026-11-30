/**
 * Script de injeção de 20 rifas para Carlito Rodrigues Pino no aderido João Lucas Almeida Pino (ADERIDO_006).
 *
 * Modos de execução:
 *   npx tsx src/scripts/injetarRifasCarlitoPino.ts --local --dry-run
 *   npx tsx src/scripts/injetarRifasCarlitoPino.ts --local
 *   npx tsx src/scripts/injetarRifasCarlitoPino.ts --producao --dry-run
 *   npx tsx src/scripts/injetarRifasCarlitoPino.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;
const VENDEDOR_ID = "ADERIDO_006";
const QUANTIDADE_RIFAS = 20;

const DADOS_COMPRADOR = {
  nome: "Carlito Rodrigues Pino",
  telefone: "1999764121",
};

const args = process.argv.slice(2);
const ehProducao = args.includes("--producao");
const ehDryRun = args.includes("--dry-run");

function inicializarFirestore(): admin.firestore.Firestore {
  if (ehProducao) {
    const caminhosPossiveis = [
      path.resolve(process.cwd(), "src/scripts/chave-privada.json"),
      path.resolve(process.cwd(), "backend/functions/src/scripts/chave-privada.json"),
      path.resolve(__dirname, "chave-privada.json"),
    ];

    const serviceAccountPath = caminhosPossiveis.find((p) => fs.existsSync(p));
    if (!serviceAccountPath) {
      throw new Error(
        "Chave privada não encontrada. Salve em backend/functions/src/scripts/chave-privada.json",
      );
    }

    delete process.env.FIRESTORE_EMULATOR_HOST;
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: PROJECT_ID,
    });
  } else {
    process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR_HOST;
    admin.initializeApp({ projectId: PROJECT_ID });
  }

  return admin.firestore();
}

async function executar(): Promise<void> {
  console.log("==================================================================");
  console.log("🎟️  INJEÇÃO DE 20 RIFAS - CARLITO RODRIGUES PINO (ADERIDO_006)");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const vendedorRef = db.collection("usuarios").doc(VENDEDOR_ID);
  const vendedorSnap = await vendedorRef.get();
  if (!vendedorSnap.exists) {
    throw new Error(`Vendedor ${VENDEDOR_ID} não encontrado.`);
  }

  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", VENDEDOR_ID)
    .get();

  const jaPagos = bilhetesSnap.docs.filter((d) => d.data().status === "pago");
  const disponiveis = bilhetesSnap.docs
    .filter((d) => d.data().status === "disponivel")
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));

  if (disponiveis.length < QUANTIDADE_RIFAS) {
    throw new Error(
      `Bilhetes disponíveis insuficientes: encontrados ${disponiveis.length}, necessários ${QUANTIDADE_RIFAS}.`,
    );
  }

  const selecionados = disponiveis.slice(0, QUANTIDADE_RIFAS);
  const numeros = selecionados.map((d) => d.id);

  console.log(`1. Vendedor: ${vendedorSnap.data()!.nome} (${VENDEDOR_ID})`);
  console.log(`   ↳ Já pagos: ${jaPagos.length} | Disponíveis: ${disponiveis.length}`);
  console.log(`2. Comprador: ${DADOS_COMPRADOR.nome} (${DADOS_COMPRADOR.telefone})`);
  console.log(`   ↳ Rifas selecionadas (${numeros.length}): ${numeros.join(", ")}`);
  console.log(`   ↳ Valor: R$ ${numeros.length * VALOR_UNITARIO_RIFA},00`);

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n3. Persistindo transacionalmente...");
  const compradorRef = db.collection("compradores").doc();

  await db.runTransaction(async (transaction) => {
    for (const bDoc of selecionados) {
      const snap = await transaction.get(bDoc.ref);
      if (!snap.exists || snap.data()?.status !== "disponivel") {
        throw new Error(`Conflito TOCTOU no bilhete ${bDoc.id}.`);
      }
    }

    transaction.set(compradorRef, {
      id: compradorRef.id,
      nome: DADOS_COMPRADOR.nome,
      email: null,
      telefone: DADOS_COMPRADOR.telefone,
      vendedor_id: VENDEDOR_ID,
      criado_em: agoraIso,
      origem_regularizacao: "script_injecao_carlito_pino",
    });

    for (const bDoc of selecionados) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: compradorRef.id,
        comprador_nome: DADOS_COMPRADOR.nome,
        comprador_email: null,
        comprador_telefone: DADOS_COMPRADOR.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_injecao_carlito_pino",
        atualizado_em: agoraIso,
      });
    }

    const totalPagosFinal = jaPagos.length + selecionados.length;
    transaction.update(vendedorRef, {
      rifas_vendidas: totalPagosFinal,
      total_arrecadado: totalPagosFinal * VALOR_UNITARIO_RIFA,
      atualizado_em: agoraIso,
    });
  });

  console.log(`✅ Concluído! Comprador criado: ${compradorRef.id}`);
  console.log(`✅ ${selecionados.length} bilhetes atualizados para 'pago'.`);
  console.log(`✅ Métricas atualizadas em usuarios/${VENDEDOR_ID}: ${jaPagos.length + selecionados.length} rifas vendidas.`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
