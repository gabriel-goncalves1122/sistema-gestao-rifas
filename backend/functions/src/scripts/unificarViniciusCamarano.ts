/**
 * Script de unificação do aderido duplicado Vinícius Camarano Ferreira.
 * Mantém ADERIDO_141 como cadastro principal (preservando seus 120 bilhetes pagos),
 * migra CPF e UID de ADERIDO_067 para ADERIDO_141, sincroniza métricas e remove
 * ADERIDO_067 junto aos seus 120 bilhetes disponíveis excedentes.
 *
 * Modos de execução:
 *   npx tsx src/scripts/unificarViniciusCamarano.ts --local --dry-run
 *   npx tsx src/scripts/unificarViniciusCamarano.ts --local
 *   npx tsx src/scripts/unificarViniciusCamarano.ts --producao --dry-run
 *   npx tsx src/scripts/unificarViniciusCamarano.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;

const ID_PRINCIPAL = "ADERIDO_141";
const ID_DUPLICADO = "ADERIDO_067";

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
  console.log("🔄 UNIFICAÇÃO DE ADERIDO DUPLICADO - VINÍCIUS CAMARANO FERREIRA");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const principalRef = db.collection("usuarios").doc(ID_PRINCIPAL);
  const duplicadoRef = db.collection("usuarios").doc(ID_DUPLICADO);

  const [principalSnap, duplicadoSnap] = await Promise.all([
    principalRef.get(),
    duplicadoRef.get(),
  ]);

  if (!principalSnap.exists) {
    throw new Error(`Cadastro principal ${ID_PRINCIPAL} não encontrado.`);
  }
  if (!duplicadoSnap.exists) {
    throw new Error(`Cadastro duplicado ${ID_DUPLICADO} não encontrado.`);
  }

  const dadosPrincipal = principalSnap.data()!;
  const dadosDuplicado = duplicadoSnap.data()!;

  const [bilhetesPrincipalSnap, bilhetesDuplicadoSnap] = await Promise.all([
    db.collection("bilhetes").where("vendedor_id", "==", ID_PRINCIPAL).get(),
    db.collection("bilhetes").where("vendedor_id", "==", ID_DUPLICADO).get(),
  ]);

  const pagosPrincipal = bilhetesPrincipalSnap.docs.filter(
    (d) => d.data().status === "pago",
  );
  const naoDisponiveisDuplicado = bilhetesDuplicadoSnap.docs.filter(
    (d) => d.data().status !== "disponivel",
  );

  console.log(`1. Principal (${ID_PRINCIPAL}): ${dadosPrincipal.nome}`);
  console.log(`   ↳ E-mail: ${dadosPrincipal.email} | CPF atual: ${dadosPrincipal.cpf || "(vazio)"} | UID atual: ${dadosPrincipal.uid || "null"}`);
  console.log(`   ↳ Bilhetes: ${bilhetesPrincipalSnap.size} total (${pagosPrincipal.length} pago(s))`);

  console.log(`\n2. Duplicado (${ID_DUPLICADO}): ${dadosDuplicado.nome}`);
  console.log(`   ↳ E-mail: ${dadosDuplicado.email} | CPF: ${dadosDuplicado.cpf || "(vazio)"} | UID: ${dadosDuplicado.uid || "null"}`);
  console.log(`   ↳ Bilhetes: ${bilhetesDuplicadoSnap.size} total (${naoDisponiveisDuplicado.length} não disponíveis)`);

  if (naoDisponiveisDuplicado.length > 0) {
    throw new Error(
      `Abortando por segurança: ${ID_DUPLICADO} possui ${naoDisponiveisDuplicado.length} bilhete(s) que não estão 'disponivel'.`,
    );
  }

  const cpfFinal = dadosPrincipal.cpf || dadosDuplicado.cpf || "";
  const uidFinal = dadosPrincipal.uid || dadosDuplicado.uid || null;
  const totalPagos = pagosPrincipal.length;
  const totalArrecadado = totalPagos * VALOR_UNITARIO_RIFA;

  console.log("\n3. Ações planejadas:");
  console.log(`   • Manter ${ID_PRINCIPAL} e seus ${bilhetesPrincipalSnap.size} bilhetes intactos.`);
  console.log(`   • Atualizar ${ID_PRINCIPAL}: cpf="${cpfFinal}", uid="${uidFinal}", rifas_vendidas=${totalPagos}, total_arrecadado=${totalArrecadado}`);
  console.log(`   • Remover ${bilhetesDuplicadoSnap.size} bilhete(s) 'disponivel' de ${ID_DUPLICADO}`);
  console.log(`   • Remover documento usuarios/${ID_DUPLICADO}`);

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n4. Executando unificação transacional...");
  await db.runTransaction(async (transaction) => {
    transaction.update(principalRef, {
      cpf: cpfFinal,
      uid: uidFinal,
      rifas_vendidas: totalPagos,
      total_arrecadado: totalArrecadado,
      atualizado_em: agoraIso,
    });

    for (const bDoc of bilhetesDuplicadoSnap.docs) {
      transaction.delete(bDoc.ref);
    }

    transaction.delete(duplicadoRef);
  });

  console.log(`✅ Unificação concluída com sucesso!`);
  console.log(`✅ ${ID_PRINCIPAL} atualizado (CPF: ${cpfFinal}, UID: ${uidFinal}, rifas_vendidas: ${totalPagos}).`);
  console.log(`✅ ${bilhetesDuplicadoSnap.size} bilhete(s) excedente(s) e usuarios/${ID_DUPLICADO} removidos.`);
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
