/**
 * Script de regularização integral das rifas da aderida Luiza Righi de Vilhena (ADERIDO_086).
 * Divide os 120 bilhetes igualmente: 60 para Silvana Sampaio Righi e 60 para Luiza Righi de Vilhena,
 * sincroniza as métricas e dispara os dois recibos oficiais por e-mail.
 *
 * Modos de execução:
 *   npx tsx src/scripts/regularizarRifasLuizaRighi.ts --local --dry-run
 *   npx tsx src/scripts/regularizarRifasLuizaRighi.ts --local
 *   npx tsx src/scripts/regularizarRifasLuizaRighi.ts --producao --dry-run
 *   npx tsx src/scripts/regularizarRifasLuizaRighi.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";
import { enviarEmailRecibo } from "../modules/rifas/emailService";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;

const COMPRADORA_SILVANA = {
  nome: "Silvana Sampaio Righi",
  email: "ssrighi@gmail.com",
  telefone: "12981118847",
};

const COMPRADORA_LUIZA = {
  nome: "Luiza Righi de Vilhena",
  email: "righiluiza@gmail.com",
  telefone: "12981982262",
};

const args = process.argv.slice(2);
const ehProducao = args.includes("--producao");
const ehDryRun = args.includes("--dry-run");

function carregarEnvLocal(): void {
  if (process.env.SMTP_PASS) return;

  const caminhosEnv = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "backend/functions/.env"),
    path.resolve(__dirname, "../../.env"),
  ];

  const envPath = caminhosEnv.find((p) => fs.existsSync(p));
  if (!envPath) return;

  const conteudo = fs.readFileSync(envPath, "utf-8");
  for (const linha of conteudo.split(/\r?\n/)) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith("#")) continue;
    const idx = limpa.indexOf("=");
    if (idx === -1) continue;
    const chave = limpa.slice(0, idx).trim();
    const valor = limpa.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (chave && !process.env[chave]) {
      process.env[chave] = valor;
    }
  }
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
  carregarEnvLocal();

  console.log("==================================================================");
  console.log("🎟️  REGULARIZAÇÃO INTEGRAL (60/60) - LUIZA RIGHI DE VILHENA");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  console.log("1. Buscando aderida Luiza Righi de Vilhena (ADERIDO_086)...");
  const luizaDoc = await db.collection("usuarios").doc("ADERIDO_086").get();
  if (!luizaDoc.exists) {
    throw new Error("Aderida ADERIDO_086 não encontrada na coleção usuarios.");
  }

  console.log(`   ↳ Encontrada: ${luizaDoc.data()!.nome} (ID: ${luizaDoc.id})`);

  console.log("\n2. Levantando bilhetes da aderida...");
  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", luizaDoc.id)
    .get();

  const bilhetesJaPagos = bilhetesSnap.docs.filter((d) => d.data().status === "pago");
  const bilhetesAQuitar = bilhetesSnap.docs
    .filter((d) => d.data().status !== "pago")
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));

  console.log(`   ↳ Total de bilhetes: ${bilhetesSnap.size}`);
  console.log(`   ↳ Já pagos (preservados): ${bilhetesJaPagos.length}`);
  console.log(`   ↳ A quitar: ${bilhetesAQuitar.length}`);

  if (bilhetesAQuitar.length === 0) {
    console.log("\nℹ️ Todos os bilhetes já estão pagos. Nada a alterar.");
    return;
  }

  const metade = Math.ceil(bilhetesAQuitar.length / 2);
  const loteSilvana = bilhetesAQuitar.slice(0, metade);
  const loteLuiza = bilhetesAQuitar.slice(metade);

  console.log(`\n3. Divisão planejada:`);
  console.log(
    `   • ${COMPRADORA_SILVANA.nome} (${COMPRADORA_SILVANA.email} | ${COMPRADORA_SILVANA.telefone}): ${loteSilvana.length} bilhete(s) (${loteSilvana[0]?.id} a ${loteSilvana[loteSilvana.length - 1]?.id})`,
  );
  console.log(
    `   • ${COMPRADORA_LUIZA.nome} (${COMPRADORA_LUIZA.email} | ${COMPRADORA_LUIZA.telefone}): ${loteLuiza.length} bilhete(s) (${loteLuiza[0]?.id} a ${loteLuiza[loteLuiza.length - 1]?.id})`,
  );

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida e nenhum e-mail foi enviado.");
    return;
  }

  console.log("\n4. Persistindo quitação transacional...");
  const silvanaRef = db.collection("compradores").doc();
  const luizaCompradoraRef = db.collection("compradores").doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(silvanaRef, {
      id: silvanaRef.id,
      nome: COMPRADORA_SILVANA.nome,
      email: COMPRADORA_SILVANA.email,
      telefone: COMPRADORA_SILVANA.telefone,
      vendedor_id: luizaDoc.id,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_luiza_righi",
    });

    transaction.set(luizaCompradoraRef, {
      id: luizaCompradoraRef.id,
      nome: COMPRADORA_LUIZA.nome,
      email: COMPRADORA_LUIZA.email,
      telefone: COMPRADORA_LUIZA.telefone,
      vendedor_id: luizaDoc.id,
      criado_em: agoraIso,
      origem_regularizacao: "script_regularizacao_luiza_righi",
    });

    for (const bDoc of loteSilvana) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: silvanaRef.id,
        comprador_nome: COMPRADORA_SILVANA.nome,
        comprador_email: COMPRADORA_SILVANA.email,
        comprador_telefone: COMPRADORA_SILVANA.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_luiza_righi",
        atualizado_em: agoraIso,
      });
    }

    for (const bDoc of loteLuiza) {
      transaction.update(bDoc.ref, {
        status: "pago",
        status_validacao: "aceita",
        valor_pago: VALOR_UNITARIO_RIFA,
        comprador_id: luizaCompradoraRef.id,
        comprador_nome: COMPRADORA_LUIZA.nome,
        comprador_email: COMPRADORA_LUIZA.email,
        comprador_telefone: COMPRADORA_LUIZA.telefone,
        data_pagamento: agoraIso,
        validado_por: "script_regularizacao_luiza_righi",
        atualizado_em: agoraIso,
      });
    }

    const totalPagosFinal = bilhetesJaPagos.length + bilhetesAQuitar.length;
    transaction.update(luizaDoc.ref, {
      rifas_vendidas: totalPagosFinal,
      total_arrecadado: totalPagosFinal * VALOR_UNITARIO_RIFA,
      atualizado_em: agoraIso,
    });
  });

  console.log(`✅ Quitação concluída! Compradores criados: Silvana=${silvanaRef.id}, Luiza=${luizaCompradoraRef.id}`);

  console.log("\n5. Disparando recibos por e-mail...");
  const okSilvana = await enviarEmailRecibo(
    COMPRADORA_SILVANA.email,
    COMPRADORA_SILVANA.nome,
    loteSilvana.map((d) => d.id),
    "aprovado",
  );
  console.log(`   ↳ Silvana (${COMPRADORA_SILVANA.email}): ${okSilvana ? "✅ Enviado" : "⚠️ Falha no envio"}`);

  const okLuiza = await enviarEmailRecibo(
    COMPRADORA_LUIZA.email,
    COMPRADORA_LUIZA.nome,
    loteLuiza.map((d) => d.id),
    "aprovado",
  );
  console.log(`   ↳ Luiza (${COMPRADORA_LUIZA.email}): ${okLuiza ? "✅ Enviado" : "⚠️ Falha no envio"}`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
