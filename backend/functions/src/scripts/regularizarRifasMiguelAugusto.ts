/**
 * Script de regularização integral das rifas do aderido Miguel Augusto Galvão Farias.
 * Quita todos os bilhetes ainda não pagos (disponivel, pendente, reservado, recusado)
 * utilizando os dados próprios do aderido como comprador e sincroniza suas métricas.
 *
 * Modos de execução:
 *   npx tsx src/scripts/regularizarRifasMiguelAugusto.ts --local --dry-run
 *   npx tsx src/scripts/regularizarRifasMiguelAugusto.ts --local
 *   npx tsx src/scripts/regularizarRifasMiguelAugusto.ts --producao --dry-run
 *   npx tsx src/scripts/regularizarRifasMiguelAugusto.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;

const args = process.argv.slice(2);
const ehProducao = args.includes("--producao");
const ehDryRun = args.includes("--dry-run");

function normalizarTexto(texto: string): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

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
  console.log("🎟️  REGULARIZAÇÃO INTEGRAL DE RIFAS - MIGUEL AUGUSTO GALVÃO FARIAS");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  console.log("1. Buscando aderido Miguel Augusto Galvão Farias...");
  const usuariosSnap = await db.collection("usuarios").get();
  const miguelDoc = usuariosSnap.docs.find((doc) => {
    const nome = normalizarTexto(doc.data().nome || "");
    return nome.includes("miguel augusto") && (nome.includes("galvao") || nome.includes("farias"));
  });

  if (!miguelDoc) {
    throw new Error("Aderido Miguel Augusto Galvão Farias não encontrado na coleção usuarios.");
  }

  const dadosMiguel = miguelDoc.data();
  const nomeComprador = String(dadosMiguel.nome || "Miguel Augusto Galvão Farias").trim();
  const emailComprador = dadosMiguel.email ? String(dadosMiguel.email).trim() : null;
  const telefoneComprador =
    dadosMiguel.telefone || dadosMiguel.celular
      ? String(dadosMiguel.telefone || dadosMiguel.celular).trim()
      : null;

  console.log(
    `   ↳ Encontrado: ${nomeComprador} (ID: ${miguelDoc.id} | E-mail: ${emailComprador || "não informado"} | Telefone: ${telefoneComprador || "não informado"})`,
  );

  console.log("\n2. Levantando bilhetes do aderido...");
  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", miguelDoc.id)
    .get();

  const contagemPorStatus: Record<string, number> = {};
  const bilhetesJaPagos: admin.firestore.QueryDocumentSnapshot[] = [];
  const bilhetesAQuitar: admin.firestore.QueryDocumentSnapshot[] = [];

  for (const bDoc of bilhetesSnap.docs) {
    const status = String(bDoc.data().status || "sem_status");
    contagemPorStatus[status] = (contagemPorStatus[status] || 0) + 1;
    if (status === "pago") {
      bilhetesJaPagos.push(bDoc);
    } else {
      bilhetesAQuitar.push(bDoc);
    }
  }

  console.log(`   ↳ Total de bilhetes: ${bilhetesSnap.size}`);
  console.log(`   ↳ Distribuição atual:`, contagemPorStatus);
  console.log(`   ↳ Bilhetes já pagos (preservados): ${bilhetesJaPagos.length}`);
  console.log(`   ↳ Bilhetes a quitar com dados próprios: ${bilhetesAQuitar.length}`);
  console.log(`   ↳ Valor referente aos bilhetes a quitar: R$ ${bilhetesAQuitar.length * VALOR_UNITARIO_RIFA},00`);

  if (bilhetesAQuitar.length === 0) {
    console.log("\nℹ️ Todos os bilhetes do aderido já estão com status 'pago'. Nada a alterar.");
    return;
  }

  if (ehDryRun) {
    const amostra = bilhetesAQuitar
      .map((d) => d.id)
      .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }))
      .slice(0, 15);
    console.log(`\n🔍 DRY-RUN: Primeiros bilhetes que seriam quitados: ${amostra.join(", ")}${bilhetesAQuitar.length > 15 ? "..." : ""}`);
    console.log("🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n3. Persistindo quitação transacional...");
  const compradorRef = db.collection("compradores").doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(compradorRef, {
      id: compradorRef.id,
      nome: nomeComprador,
      email: emailComprador,
      telefone: telefoneComprador,
      vendedor_id: miguelDoc.id,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_miguel_augusto",
    });

    for (const bDoc of bilhetesAQuitar) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: compradorRef.id,
        comprador_nome: nomeComprador,
        comprador_email: emailComprador,
        comprador_telefone: telefoneComprador,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_miguel_augusto",
        atualizado_em: agoraIso,
      });
    }

    const totalPagosFinal = bilhetesJaPagos.length + bilhetesAQuitar.length;
    const totalArrecadadoFinal = totalPagosFinal * VALOR_UNITARIO_RIFA;

    transaction.update(miguelDoc.ref, {
      rifas_vendidas: totalPagosFinal,
      total_arrecadado: totalArrecadadoFinal,
      atualizado_em: agoraIso,
    });
  });

  console.log(`✅ Quitação concluída! Comprador criado: ${compradorRef.id}`);
  console.log(`✅ ${bilhetesAQuitar.length} bilhete(s) atualizado(s) para 'pago'.`);
  console.log(`✅ Métricas atualizadas: ${bilhetesJaPagos.length + bilhetesAQuitar.length} rifas vendidas.`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
