/**
 * Script de regularização integral (60/60) das rifas do aderido Gustavo Rodrigues (ADERIDO_064).
 * Divide os 120 bilhetes igualmente: 60 para Gustavo Rodrigues e 60 para Clara Guazzelli.
 *
 * Modos de execução:
 *   npx tsx src/scripts/regularizarRifasGustavoRodrigues.ts --local --dry-run
 *   npx tsx src/scripts/regularizarRifasGustavoRodrigues.ts --local
 *   npx tsx src/scripts/regularizarRifasGustavoRodrigues.ts --producao --dry-run
 *   npx tsx src/scripts/regularizarRifasGustavoRodrigues.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;
const VENDEDOR_ID = "ADERIDO_064";

const COMPRADOR_GUSTAVO = {
  nome: "Gustavo Rodrigues",
  email: "d2022010956@unifei.edu.br",
  telefone: "35999902517",
};

const COMPRADORA_CLARA = {
  nome: "Clara Guazzelli",
  email: null,
  telefone: "35 998851001",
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
  console.log("🎟️  REGULARIZAÇÃO INTEGRAL (60/60) - GUSTAVO RODRIGUES (ADERIDO_064)");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const gustavoDoc = await db.collection("usuarios").doc(VENDEDOR_ID).get();
  if (!gustavoDoc.exists) {
    throw new Error(`Aderido ${VENDEDOR_ID} não encontrado.`);
  }

  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", VENDEDOR_ID)
    .get();

  const jaPagos = bilhetesSnap.docs.filter((d) => d.data().status === "pago");
  const aQuitar = bilhetesSnap.docs
    .filter((d) => d.data().status !== "pago")
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));

  console.log(`1. Vendedor: ${gustavoDoc.data()!.nome} (${VENDEDOR_ID})`);
  console.log(`   ↳ Total: ${bilhetesSnap.size} | Já pagos: ${jaPagos.length} | A quitar: ${aQuitar.length}`);

  if (aQuitar.length === 0) {
    console.log("\nℹ️ Todos os bilhetes já estão pagos. Nada a alterar.");
    return;
  }

  const metade = Math.ceil(aQuitar.length / 2);
  const loteGustavo = aQuitar.slice(0, metade);
  const loteClara = aQuitar.slice(metade);

  console.log(`2. Divisão planejada:`);
  console.log(`   • ${COMPRADOR_GUSTAVO.nome} (${COMPRADOR_GUSTAVO.telefone}): ${loteGustavo.length} bilhete(s) (${loteGustavo[0]?.id} a ${loteGustavo[loteGustavo.length - 1]?.id})`);
  console.log(`   • ${COMPRADORA_CLARA.nome} (${COMPRADORA_CLARA.telefone}): ${loteClara.length} bilhete(s) (${loteClara[0]?.id} a ${loteClara[loteClara.length - 1]?.id})`);

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n3. Persistindo quitação transacional...");
  const gustavoRef = db.collection("compradores").doc();
  const claraRef = db.collection("compradores").doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(gustavoRef, {
      id: gustavoRef.id,
      nome: COMPRADOR_GUSTAVO.nome,
      email: COMPRADOR_GUSTAVO.email,
      telefone: COMPRADOR_GUSTAVO.telefone,
      vendedor_id: VENDEDOR_ID,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_gustavo_rodrigues",
    });

    transaction.set(claraRef, {
      id: claraRef.id,
      nome: COMPRADORA_CLARA.nome,
      email: COMPRADORA_CLARA.email,
      telefone: COMPRADORA_CLARA.telefone,
      vendedor_id: VENDEDOR_ID,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_gustavo_rodrigues",
    });

    for (const bDoc of loteGustavo) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: gustavoRef.id,
        comprador_nome: COMPRADOR_GUSTAVO.nome,
        comprador_email: COMPRADOR_GUSTAVO.email,
        comprador_telefone: COMPRADOR_GUSTAVO.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_gustavo_rodrigues",
        atualizado_em: agoraIso,
      });
    }

    for (const bDoc of loteClara) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: claraRef.id,
        comprador_nome: COMPRADORA_CLARA.nome,
        comprador_email: COMPRADORA_CLARA.email,
        comprador_telefone: COMPRADORA_CLARA.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_gustavo_rodrigues",
        atualizado_em: agoraIso,
      });
    }

    const totalPagosFinal = jaPagos.length + aQuitar.length;
    transaction.update(gustavoDoc.ref, {
      rifas_vendidas: totalPagosFinal,
      total_arrecadado: totalPagosFinal * VALOR_UNITARIO_RIFA,
      atualizado_em: agoraIso,
    });
  });

  console.log(`✅ Quitação concluída! Compradores criados: Gustavo=${gustavoRef.id}, Clara=${claraRef.id}`);
  console.log(`✅ ${aQuitar.length} bilhete(s) atualizados para 'pago'. Métricas: ${jaPagos.length + aQuitar.length} rifas vendidas.`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
