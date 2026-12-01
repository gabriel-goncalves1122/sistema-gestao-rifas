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
  const argNome = args.find((a) => a.startsWith("--nome="));
  const argTelefone = args.find((a) => a.startsWith("--telefone="));
  const argNumeros = args.find((a) => !a.startsWith("--"));

  const nomeComprador = argNome ? argNome.replace("--nome=", "").trim() : "";
  const telefoneComprador = argTelefone
    ? argTelefone.replace("--telefone=", "").trim()
    : "";
  const numeros = (argNumeros || "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);

  if (numeros.length === 0 || !nomeComprador) {
    console.error(
      'Uso: node backend/functions/scripts/validar-bilhetes-especificos.js "16028,16029,16030" --nome="Flávia Marcondes" --telefone="12 99794-6280" [--execute]',
    );
    process.exit(1);
  }

  console.log(
    `\n=== MODO: ${executar ? "EXECUÇÃO REAL (PRODUÇÃO)" : "DRY-RUN (APENAS LEITURA)"} ===`,
  );

  const refs = numeros.map((num) => db.collection("bilhetes").doc(num));
  const agoraIso = new Date().toISOString();

  if (!executar) {
    for (const ref of refs) {
      const snap = await ref.get();
      if (!snap.exists) {
        console.log(`Bilhete ${ref.id}: NÃO ENCONTRADO`);
      } else {
        const d = snap.data() || {};
        console.log(`Bilhete ${ref.id}:`, {
          status: d.status,
          vendedor_id: d.vendedor_id,
          comprador_nome: d.comprador_nome,
          comprador_telefone: d.comprador_telefone,
        });
      }
    }
    console.log("\n[DRY-RUN] Nenhuma alteração foi gravada.");
    return;
  }

  let atualizados = 0;
  await db.runTransaction(async (transaction) => {
    const snaps = [];
    for (const ref of refs) {
      snaps.push(await transaction.get(ref));
    }

    for (const snap of snaps) {
      if (!snap.exists) {
        console.warn(`[AVISO] Bilhete ${snap.id} não encontrado.`);
        continue;
      }

      const bilhete = snap.data() || {};
      transaction.set(
        snap.ref,
        {
          status: "pago",
          status_validacao: "aceita",
          status_pagamento_banco: "PAID",
          valor_pago: Number(bilhete.valor_bruto || 10),
          validado_em: agoraIso,
          validado_por: "script-admin-manual",
          motivo_recusa: null,
          data_pagamento: bilhete.data_pagamento || agoraIso,
          comprador_nome: nomeComprador,
          ...(telefoneComprador
            ? { comprador_telefone: telefoneComprador }
            : {}),
        },
        { merge: true },
      );
      atualizados++;
    }
  });

  console.log(
    `\n[SUCESSO] Bilhetes validados como 'pago' (${nomeComprador}): ${atualizados}`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\n[ERRO]:", err.message || err);
    process.exit(1);
  });
