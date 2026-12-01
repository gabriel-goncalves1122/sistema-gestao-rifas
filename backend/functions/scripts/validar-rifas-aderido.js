const fs = require("fs");
const path = require("path");

// Carrega variáveis de ambiente do .env do backend (padrão dos scripts locais)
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

// Garante conexão com produção caso FIRESTORE_EMULATOR_HOST esteja no ambiente
delete process.env.FIRESTORE_EMULATOR_HOST;

const admin = require("firebase-admin");
const { getFirestore } = require("firebase-admin/firestore");

admin.initializeApp({ projectId: "rifasaderidos2026" });
const db = getFirestore();

/**
 * Normaliza texto para comparação insensível a maiúsculas e acentos.
 *
 * @param {string} valor
 * @returns {string}
 */
function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Localiza o aderido na coleção `usuarios` pelo nome informado.
 *
 * @param {string} nomeBusca
 * @returns {Promise<{ id: string, nome: string, email: string, idsVendedor: string[] }>}
 */
async function buscarAderidoPorNome(nomeBusca) {
  const alvo = normalizarTexto(nomeBusca);
  const snap = await db.collection("usuarios").get();

  const encontrados = [];
  snap.forEach((doc) => {
    const data = doc.data() || {};
    const nomeDoc = data.nome || data.Nome || "";
    if (normalizarTexto(nomeDoc).includes(alvo)) {
      const idsSet = new Set([doc.id]);
      if (data.id_aderido) idsSet.add(String(data.id_aderido));
      if (data.uid) idsSet.add(String(data.uid));

      encontrados.push({
        id: doc.id,
        nome: String(nomeDoc).trim(),
        email: String(data.email || "").trim().toLowerCase(),
        telefone: String(data.telefone || data.celular || "").trim(),
        idsVendedor: Array.from(idsSet),
      });
    }
  });

  if (encontrados.length === 0) {
    throw new Error(`Nenhum usuário encontrado com o nome "${nomeBusca}".`);
  }
  if (encontrados.length > 1) {
    console.log("Usuários encontrados:", encontrados);
    throw new Error(
      `Mais de um usuário encontrado para "${nomeBusca}". Especifique melhor o nome.`,
    );
  }

  return encontrados[0];
}

async function main() {
  const args = process.argv.slice(2);
  const nomeBusca = args.find((a) => !a.startsWith("--"));
  const executar = args.includes("--execute");
  const argTelefone = args.find((a) => a.startsWith("--telefone="));
  const telefoneInformado = argTelefone
    ? argTelefone.replace("--telefone=", "").trim()
    : "";

  if (!nomeBusca) {
    console.error(
      'Uso: node backend/functions/scripts/validar-rifas-aderido.js "Nome do Aderido" [--telefone="35 9781-3004"] [--execute]',
    );
    process.exit(1);
  }

  console.log(
    `\n=== MODO: ${executar ? "EXECUÇÃO REAL (PRODUÇÃO)" : "DRY-RUN (APENAS LEITURA)"} ===`,
  );

  const aderido = await buscarAderidoPorNome(nomeBusca);
  console.log("Aderido localizado:", {
    id: aderido.id,
    nome: aderido.nome,
    email: aderido.email,
    idsVendedor: aderido.idsVendedor,
  });

  // Busca todos os bilhetes vinculados a qualquer um dos IDs de vendedor do aderido
  const bilhetesMap = new Map();
  for (const vendedorId of aderido.idsVendedor) {
    const snap = await db
      .collection("bilhetes")
      .where("vendedor_id", "==", vendedorId)
      .get();
    snap.forEach((doc) => {
      bilhetesMap.set(doc.id, { id: doc.id, ref: doc.ref, data: doc.data() });
    });
  }

  const bilhetes = Array.from(bilhetesMap.values());
  console.log(`\nTotal de bilhetes encontrados: ${bilhetes.length}`);

  const resumoPorStatus = {};
  const pendentesValidacao = [];

  for (const b of bilhetes) {
    const st = b.data.status || "sem_status";
    resumoPorStatus[st] = (resumoPorStatus[st] || 0) + 1;
    if (st !== "pago") {
      pendentesValidacao.push(b);
    }
  }

  console.log("Resumo por status atual:", resumoPorStatus);
  console.log(
    `Bilhetes a validar (status !== "pago"): ${pendentesValidacao.length}`,
  );

  if (pendentesValidacao.length === 0) {
    console.log("Todas as rifas já estão com status 'pago'. Nada a fazer.");
    return;
  }

  console.log(
    "Números que serão validados:",
    pendentesValidacao.map((b) => b.id).join(", "),
  );

  if (!executar) {
    console.log(
      "\n[DRY-RUN] Nenhuma alteração foi gravada. Rode com --execute para aplicar.",
    );
    return;
  }

  const agoraIso = new Date().toISOString();
  const pixOrderIds = new Set();
  let atualizados = 0;

  // Atualiza em lotes transacionais de até 200 documentos
  const TAMANHO_LOTE = 200;
  for (let i = 0; i < pendentesValidacao.length; i += TAMANHO_LOTE) {
    const lote = pendentesValidacao.slice(i, i + TAMANHO_LOTE);

    await db.runTransaction(async (transaction) => {
      // 1. Todas as leituras antes de qualquer escrita (regra do Firestore)
      const snaps = [];
      for (const item of lote) {
        const snap = await transaction.get(item.ref);
        snaps.push(snap);
      }

      // 2. Executa as escritas
      for (const snap of snaps) {
        if (!snap.exists) continue;

        const bilhete = snap.data() || {};
        if (bilhete.status === "pago") continue;

        if (bilhete.pix_order_id) {
          pixOrderIds.add(String(bilhete.pix_order_id));
        }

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
            comprador_nome: bilhete.comprador_nome || aderido.nome,
            comprador_email: aderido.email,
            comprador_telefone:
              telefoneInformado ||
              bilhete.comprador_telefone ||
              aderido.telefone ||
              "",
          },
          { merge: true },
        );
        atualizados++;
      }
    });
  }

  // Atualiza pagamentos_pix vinculados, se houver
  let pagamentosAtualizados = 0;
  if (pixOrderIds.size > 0) {
    await db.runTransaction(async (transaction) => {
      const refs = [];
      for (const orderId of Array.from(pixOrderIds)) {
        const q = await transaction.get(
          db
            .collection("pagamentos_pix")
            .where("pix_order_id", "==", orderId)
            .limit(1),
        );
        if (!q.empty) {
          refs.push(q.docs[0].ref);
        }
      }
      for (const ref of refs) {
        transaction.set(
          ref,
          {
            status_validacao: "aceita",
            status_pagamento_banco: "PAID",
            validado_em: agoraIso,
            validado_por: "script-admin-manual",
            motivo_negacao: null,
            motivo_recusa: null,
          },
          { merge: true },
        );
        pagamentosAtualizados++;
      }
    });
  }

  console.log(`\n[SUCESSO] Bilhetes validados como 'pago': ${atualizados}`);
  console.log(
    `[SUCESSO] Documentos em pagamentos_pix atualizados: ${pagamentosAtualizados}`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\n[ERRO]:", err.message || err);
    process.exit(1);
  });
