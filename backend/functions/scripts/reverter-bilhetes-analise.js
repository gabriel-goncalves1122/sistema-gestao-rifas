const fs = require("fs");
const path = require("path");

const envPath = path.resolve(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  const env = fs.readFileSync(envPath, "utf8");
  env.split("\n").forEach((line) => {
    const [key, ...val] = line.split("=");
    if (key && val.length) {
      process.env[key.trim()] = val.join("=").trim().replace(/^"|"$/g, "");
    }
  });
}

delete process.env.FIRESTORE_EMULATOR_HOST;

const admin = require("firebase-admin");
const { getFirestore } = require("firebase-admin/firestore");

admin.initializeApp({ projectId: "rifasaderidos2026" });
const db = getFirestore();

async function main() {
  const args = process.argv.slice(2);
  const executar = args.includes("--execute");
  const argNumeros = args.find((a) => !a.startsWith("--"));

  const numeros = (argNumeros || "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);

  if (numeros.length === 0) {
    console.error(
      'Uso: node backend/functions/scripts/reverter-bilhetes-analise.js "14289,14332" [--execute]',
    );
    process.exit(1);
  }

  console.log(
    `\n=== MODO: ${executar ? "EXECUÇÃO REAL (PRODUÇÃO)" : "DRY-RUN (APENAS LEITURA)"} ===`,
  );

  const refs = numeros.map((num) => db.collection("bilhetes").doc(num));

  if (!executar) {
    for (const ref of refs) {
      const snap = await ref.get();
      if (!snap.exists) {
        console.log(`Bilhete ${ref.id}: NÃO ENCONTRADO`);
      } else {
        const d = snap.data() || {};
        console.log(`Bilhete ${ref.id}:`, {
          status: d.status,
          status_validacao: d.status_validacao,
          status_pagamento_banco: d.status_pagamento_banco,
          pix_order_id: d.pix_order_id,
          validado_em: d.validado_em,
          validado_por: d.validado_por,
        });
      }
    }
    console.log("\n[DRY-RUN] Nenhuma alteração foi gravada.");
    return;
  }

  let bilhetesRevertidos = 0;
  let pagamentosRevertidos = 0;

  await db.runTransaction(async (transaction) => {
    // 1. Todas as leituras antes de qualquer escrita
    const snaps = [];
    for (const ref of refs) {
      snaps.push(await transaction.get(ref));
    }

    const pixOrderIds = new Set();
    for (const snap of snaps) {
      if (snap.exists) {
        const data = snap.data() || {};
        if (data.pix_order_id) {
          pixOrderIds.add(String(data.pix_order_id));
        }
      }
    }

    const pagamentoRefs = [];
    for (const orderId of Array.from(pixOrderIds)) {
      const q = await transaction.get(
        db
          .collection("pagamentos_pix")
          .where("pix_order_id", "==", orderId),
      );
      q.forEach((doc) => {
        pagamentoRefs.push(doc.ref);
      });
    }

    // 2. Escritas nos bilhetes
    for (const snap of snaps) {
      if (!snap.exists) {
        console.warn(`[AVISO] Bilhete ${snap.id} não encontrado.`);
        continue;
      }

      transaction.set(
        snap.ref,
        {
          status: "pendente",
          status_validacao: "pendente",
          status_pagamento_banco: "IN_ANALYSIS",
          validado_em: null,
          validado_por: null,
          valor_pago: null,
          data_pagamento: null,
          motivo_recusa: null,
        },
        { merge: true },
      );
      bilhetesRevertidos++;
    }

    // 3. Escritas nos documentos de pagamentos_pix vinculados
    for (const pagRef of pagamentoRefs) {
      transaction.set(
        pagRef,
        {
          status_validacao: "pendente",
          status_pagamento_banco: "IN_ANALYSIS",
          validado_em: null,
          validado_por: null,
          motivo_negacao: null,
          motivo_recusa: null,
        },
        { merge: true },
      );
      pagamentosRevertidos++;
    }
  });

  console.log(
    `\n[SUCESSO] Bilhetes revertidos para análise ('pendente'): ${bilhetesRevertidos}`,
  );
  console.log(
    `[SUCESSO] Documentos em pagamentos_pix revertidos: ${pagamentosRevertidos}`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\n[ERRO]:", err.message || err);
    process.exit(1);
  });
