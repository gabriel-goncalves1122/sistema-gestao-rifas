/**
 * Script de saneamento final pós-encerramento em produção.
 *
 * Executa duas frentes idempotentes:
 *   1. Baixa dos registros `IN_ANALYSIS` em `pagamentos_pix` cujos bilhetes já estão 100% `pago`.
 *   2. Ressincronização de `rifas_vendidas` e `total_arrecadado` em `usuarios` a partir dos bilhetes `pago`.
 *
 * Modos de execução:
 *   npx tsx src/scripts/saneamentoFinalProducao.ts --local --dry-run
 *   npx tsx src/scripts/saneamentoFinalProducao.ts --local
 *   npx tsx src/scripts/saneamentoFinalProducao.ts --producao --dry-run
 *   npx tsx src/scripts/saneamentoFinalProducao.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_PADRAO = 10;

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
  console.log("🧹 SANEAMENTO FINAL PÓS-ENCERRAMENTO");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const [usuariosSnap, bilhetesSnap, pixSnap] = await Promise.all([
    db.collection("usuarios").get(),
    db.collection("bilhetes").get(),
    db.collection("pagamentos_pix").get(),
  ]);

  const mapaBilhetes = new Map(bilhetesSnap.docs.map((d) => [d.id, d.data()]));

  // --------------------------------------------------------------------------
  // FRENTE 1: Baixa de pagamentos_pix IN_ANALYSIS já pagos nos bilhetes
  // --------------------------------------------------------------------------
  const pixParaBaixar: Array<{
    ref: admin.firestore.DocumentReference;
    id: string;
    comprador: string;
    valorBruto: number;
  }> = [];

  for (const doc of pixSnap.docs) {
    const p = doc.data();
    const statusBanco = p.status_pagamento_banco || p.status;
    if (statusBanco !== "IN_ANALYSIS") continue;

    const nums: string[] = Array.isArray(p.numeros_rifas) ? p.numeros_rifas : [];
    if (nums.length === 0) continue;

    const todosPagos = nums.every((n) => mapaBilhetes.get(n)?.status === "pago");
    if (todosPagos) {
      pixParaBaixar.push({
        ref: doc.ref,
        id: doc.id,
        comprador: String(p.comprador_nome || "Não informado"),
        valorBruto: Number(p.valor_bruto || nums.length * VALOR_UNITARIO_PADRAO),
      });
    }
  }

  console.log(`1. Frente Pix IN_ANALYSIS: ${pixParaBaixar.length} registro(s) elegível(is) para baixa.`);
  pixParaBaixar.forEach((p, idx) => {
    console.log(`   [${idx + 1}/${pixParaBaixar.length}] ${p.id} | ${p.comprador} | R$ ${p.valorBruto},00`);
  });

  // --------------------------------------------------------------------------
  // FRENTE 2: Ressincronização de métricas em usuarios
  // --------------------------------------------------------------------------
  const realPorVendedor = new Map<string, { qtd: number; valor: number }>();

  for (const bDoc of bilhetesSnap.docs) {
    const d = bDoc.data();
    if (d.status !== "pago") continue;

    const vid = String(d.vendedor_id || "");
    if (!vid) continue;

    const valorPago =
      typeof d.valor_pago === "number" && d.valor_pago > 0
        ? d.valor_pago
        : VALOR_UNITARIO_PADRAO;

    const atual = realPorVendedor.get(vid) || { qtd: 0, valor: 0 };
    atual.qtd += 1;
    atual.valor += valorPago;
    realPorVendedor.set(vid, atual);
  }

  const usuariosParaAtualizar: Array<{
    ref: admin.firestore.DocumentReference;
    id: string;
    nome: string;
    antesQtd: number;
    depoisQtd: number;
    antesValor: number;
    depoisValor: number;
  }> = [];

  for (const uDoc of usuariosSnap.docs) {
    const u = uDoc.data();
    const real = realPorVendedor.get(uDoc.id) || { qtd: 0, valor: 0 };
    const antesQtd = Number(u.rifas_vendidas ?? 0);
    const antesValor = Number(u.total_arrecadado ?? 0);

    if (antesQtd !== real.qtd || antesValor !== real.valor) {
      usuariosParaAtualizar.push({
        ref: uDoc.ref,
        id: uDoc.id,
        nome: String(u.nome || uDoc.id).trim(),
        antesQtd,
        depoisQtd: real.qtd,
        antesValor,
        depoisValor: real.valor,
      });
    }
  }

  console.log(`\n2. Frente Métricas de Usuários: ${usuariosParaAtualizar.length} aderido(s) com divergência.`);
  usuariosParaAtualizar.slice(0, 15).forEach((u, idx) => {
    console.log(
      `   [${idx + 1}] ${u.id} (${u.nome}): rifas ${u.antesQtd} -> ${u.depoisQtd} | valor R$ ${u.antesValor} -> R$ ${u.depoisValor}`,
    );
  });
  if (usuariosParaAtualizar.length > 15) {
    console.log(`   ... e mais ${usuariosParaAtualizar.length - 15} aderido(s).`);
  }

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  // --------------------------------------------------------------------------
  // PERSISTÊNCIA EM BATCHES TRANSACIONAIS
  // --------------------------------------------------------------------------
  console.log("\n3. Aplicando alterações...");
  const batch = db.batch();

  for (const p of pixParaBaixar) {
    batch.update(p.ref, {
      status_pagamento_banco: "PAID",
      status_validacao: "aceita",
      valor_pago: p.valorBruto,
      atualizado_em: agoraIso,
    });
  }

  for (const u of usuariosParaAtualizar) {
    batch.update(u.ref, {
      rifas_vendidas: u.depoisQtd,
      total_arrecadado: u.depoisValor,
      atualizado_em: agoraIso,
    });
  }

  const totalOps = pixParaBaixar.length + usuariosParaAtualizar.length;
  if (totalOps > 0) {
    await batch.commit();
  }

  console.log(`✅ Concluído!`);
  console.log(`   • pagamentos_pix atualizados: ${pixParaBaixar.length}`);
  console.log(`   • usuarios ressincronizados: ${usuariosParaAtualizar.length}`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
