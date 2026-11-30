/**
 * Script de troca de bilhetes (12914/12915 -> 12920/12921 para Daniel Tan Li)
 * e quitação dos 43 bilhetes restantes em nome próprio de Fabiana Palmiro Menegatti (ADERIDO_108).
 *
 * Modos de execução:
 *   npx tsx src/scripts/regularizarRestanteFabiana.ts --local --dry-run
 *   npx tsx src/scripts/regularizarRestanteFabiana.ts --local
 *   npx tsx src/scripts/regularizarRestanteFabiana.ts --producao --dry-run
 *   npx tsx src/scripts/regularizarRestanteFabiana.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;
const VENDEDOR_ID = "ADERIDO_108";

const BILHETES_ORIGEM_TROCA = ["12914", "12915"];
const BILHETES_DESTINO_TROCA = ["12920", "12921"];

const DADOS_FABIANA = {
  nome: "Fabiana Palmiro Menegatti",
  email: "fabiana.menegatti@gmail.com",
  telefone: "19 99194-4532",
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
  console.log("🎟️  TROCA (12914/12915 -> 12920/12921) + QUITAÇÃO RESTANTE FABIANA");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const fabianaDoc = await db.collection("usuarios").doc(VENDEDOR_ID).get();
  if (!fabianaDoc.exists) {
    throw new Error(`Aderida ${VENDEDOR_ID} não encontrada.`);
  }

  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", VENDEDOR_ID)
    .get();

  const mapaBilhetes = new Map(bilhetesSnap.docs.map((d) => [d.id, d]));

  const origem1 = mapaBilhetes.get(BILHETES_ORIGEM_TROCA[0]);
  const origem2 = mapaBilhetes.get(BILHETES_ORIGEM_TROCA[1]);
  const destino1 = mapaBilhetes.get(BILHETES_DESTINO_TROCA[0]);
  const destino2 = mapaBilhetes.get(BILHETES_DESTINO_TROCA[1]);

  if (!origem1 || !origem2 || !destino1 || !destino2) {
    throw new Error("Um ou mais bilhetes da troca não pertencem a ADERIDO_108.");
  }

  const dadosOrigem = origem1.data();
  if (origem1.data().status !== "pago" || origem2.data().status !== "pago") {
    throw new Error("Bilhetes de origem (12914/12915) não estão com status 'pago'.");
  }
  if (destino1.data().status !== "disponivel" || destino2.data().status !== "disponivel") {
    throw new Error("Bilhetes de destino (12920/12921) não estão 'disponivel'.");
  }

  const outrosDisponiveis = bilhetesSnap.docs.filter(
    (d) => d.data().status !== "pago" && !BILHETES_DESTINO_TROCA.includes(d.id),
  );

  const bilhetesParaFabiana = [origem1, origem2, ...outrosDisponiveis];

  console.log(`1. Troca de comprador:`);
  console.log(`   ↳ Origem (12914, 12915): ${dadosOrigem.comprador_nome} (ID: ${dadosOrigem.comprador_id})`);
  console.log(`   ↳ Destino: 12920, 12921 receberão os dados de ${dadosOrigem.comprador_nome}.`);

  console.log(`\n2. Quitação restante para Fabiana Palmiro Menegatti:`);
  console.log(`   ↳ Bilhetes liberados pela troca (12914, 12915) + outros disponíveis (${outrosDisponiveis.length}) = ${bilhetesParaFabiana.length} bilhetes`);
  console.log(`   ↳ Valor: R$ ${bilhetesParaFabiana.length * VALOR_UNITARIO_RIFA},00`);

  if (ehDryRun) {
    const nums = bilhetesParaFabiana
      .map((d) => d.id)
      .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    console.log(`\n🔍 DRY-RUN: Bilhetes que irão para Fabiana: ${nums.join(", ")}`);
    console.log("🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n3. Persistindo troca e quitação transacional...");
  const compradorFabianaRef = db.collection("compradores").doc();

  await db.runTransaction(async (transaction) => {
    // 1. Transfere dados de Daniel Tan Li para 12920 e 12921
    for (const destDoc of [destino1, destino2]) {
      transaction.update(destDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: dadosOrigem.valor_pago ?? VALOR_UNITARIO_RIFA,
        comprador_id: dadosOrigem.comprador_id,
        comprador_nome: dadosOrigem.comprador_nome,
        comprador_email: dadosOrigem.comprador_email ?? null,
        comprador_telefone: dadosOrigem.comprador_telefone ?? null,
        data_pagamento: dadosOrigem.data_pagamento ?? agoraIso,
        validado_por: "script_regularizacao_fabiana_restante",
        atualizado_em: agoraIso,
      });
    }

    // 2. Cria comprador para Fabiana Palmiro Menegatti
    transaction.set(compradorFabianaRef, {
      id: compradorFabianaRef.id,
      nome: DADOS_FABIANA.nome,
      email: DADOS_FABIANA.email,
      telefone: DADOS_FABIANA.telefone,
      vendedor_id: VENDEDOR_ID,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_fabiana_restante",
    });

    // 3. Atualiza 12914, 12915 e os demais disponíveis para Fabiana
    for (const bDoc of bilhetesParaFabiana) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: compradorFabianaRef.id,
        comprador_nome: DADOS_FABIANA.nome,
        comprador_email: DADOS_FABIANA.email,
        comprador_telefone: DADOS_FABIANA.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_fabiana_restante",
        atualizado_em: agoraIso,
      });
    }

    // 4. Atualiza métricas finais da aderida
    transaction.update(fabianaDoc.ref, {
      rifas_vendidas: bilhetesSnap.size,
      total_arrecadado: bilhetesSnap.size * VALOR_UNITARIO_RIFA,
      atualizado_em: agoraIso,
    });
  });

  console.log(`✅ Troca concluída: 12920 e 12921 agora pertencem a ${dadosOrigem.comprador_nome}.`);
  console.log(`✅ Quitação concluída: ${bilhetesParaFabiana.length} bilhete(s) atribuídos a ${DADOS_FABIANA.nome} (Comprador ID: ${compradorFabianaRef.id}).`);
  console.log(`✅ Métricas atualizadas: ${bilhetesSnap.size} rifas vendidas (R$ ${bilhetesSnap.size * VALOR_UNITARIO_RIFA},00).`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
