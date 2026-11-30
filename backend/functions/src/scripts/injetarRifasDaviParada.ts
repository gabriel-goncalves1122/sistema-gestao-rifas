/**
 * Script de injeção de rifas para o aderido Davi Parada Oliveira (ADERIDO_045).
 * Injeta 120 bilhetes pagos (05280 a 05399) agrupados por comprador em transações atômicas.
 *
 * Modos de execução:
 *   npx tsx src/scripts/injetarRifasDaviParada.ts --local --dry-run
 *   npx tsx src/scripts/injetarRifasDaviParada.ts --local
 *   npx tsx src/scripts/injetarRifasDaviParada.ts --producao --dry-run
 *   npx tsx src/scripts/injetarRifasDaviParada.ts --producao
 */

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ID = "rifasaderidos2026";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const VALOR_UNITARIO_RIFA = 10;
const VENDEDOR_ID = "ADERIDO_045";

const DADOS_BRUTOS: Array<[string, string, string]> = [
  ["05280", "Ricardo Dada Nogueira", "11 99856-7119"],
  ["05281", "Ricardo Dada Nogueira", "11 99856-7119"],
  ["05282", "Ricardo Dada Nogueira", "11 99856-7119"],
  ["05283", "Ricardo Dada Nogueira", "11 99856-7119"],
  ["05284", "Ricardo Dada Nogueira", "11 99856-7119"],
  ["05285", "Luciana Miranda", "11 99856-7119"],
  ["05286", "Luciana Miranda", "11 99856-7119"],
  ["05287", "Luciana Miranda", "11 99856-7119"],
  ["05288", "Luciana Miranda", "11 99856-7119"],
  ["05289", "Luciana Miranda", "11 99856-7119"],
  ["05290", "Gabriel Corrêa Santos", "37 9811-0889"],
  ["05291", "Gabriel Corrêa Santos", "37 9811-0889"],
  ["05292", "Gabriel Corrêa Santos", "37 9811-0889"],
  ["05293", "Kauan Soares Teixeira", "12 98149-4712"],
  ["05294", "Kauan Soares Teixeira", "12 98149-4712"],
  ["05295", "Fernando Souza Lima Frias", "24 97403-0832"],
  ["05296", "Fernando Souza Lima Frias", "24 97403-0832"],
  ["05297", "Gustavo de Carvalho Rocha Junior", "35 8428-5343"],
  ["05298", "Gustavo de Carvalho Rocha Junior", "35 8428-5343"],
  ["05299", "Davi Reis Vasconcelos", "35 9875-3225"],
  ["05300", "Davi Reis Vasconcelos", "35 9875-3225"],
  ["05301", "Daniel Perugini De Oliveira", "35 9963-1889"],
  ["05302", "Daniel Perugini De Oliveira", "35 9963-1889"],
  ["05303", "William Max Ribeiro Frois", "38 9920-9014"],
  ["05304", "Gabriel Visotto Santiago", "35 9765-2502"],
  ["05305", "Luiz Antônio Santiago", "35 9765-2502"],
  ["05306", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05307", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05308", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05309", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05310", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05311", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05312", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05313", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05314", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05315", "Maria Auxiliadora Ferreira Parada Nogueira", "11 98815-2023"],
  ["05316", "Paulo Edson Bergo", "16 99707-3615"],
  ["05317", "Paulo Edson Bergo", "16 99707-3615"],
  ["05318", "Paulo Edson Bergo", "16 99707-3615"],
  ["05319", "Paulo Edson Bergo", "16 99707-3615"],
  ["05320", "Paulo Edson Bergo", "16 99707-3615"],
  ["05321", "Talles Vinuto Mendonça", "35 9947-1407"],
  ["05322", "Talles Vinuto Mendonça", "35 9947-1407"],
  ["05323", "Nereida De Sousa Oliveira Nunes", "19 99774-2502"],
  ["05324", "Nereida De Sousa Oliveira Nunes", "19 99774-2502"],
  ["05325", "Pablo Luiz Pereira Braga", "35 9143-0709"],
  ["05326", "Davi José Souza Ferreira", "35 8707-7954"],
  ["05327", "Gabriela Parada Oliveira", "16 99600-4604"],
  ["05328", "Maristella Ferreira Parada Encinas Rabaza", "16 99157-2873"],
  ["05329", "Maristella Ferreira Parada Encinas Rabaza", "16 99157-2873"],
  ["05330", "Maristella Ferreira Parada Encinas Rabaza", "16 99157-2873"],
  ["05331", "Renan Luiz Dos Santos Costa", "35 9881-2251"],
  ["05332", "Luis Henrique Pereira Martins", "35 8852-1825"],
  ["05333", "Guilherme Campos De Moura", "12 99661-2704"],
  ["05334", "Guilherme Campos De Moura", "12 99661-2704"],
  ["05335", "Eliana Souza Oliveira Silva", "19 98716-8885"],
  ["05336", "Eliana Souza Oliveira Silva", "19 98716-8885"],
  ["05337", "Eliana Souza Oliveira Silva", "19 98716-8885"],
  ["05338", "Eliana Souza Oliveira Silva", "19 98716-8885"],
  ["05339", "Eliana Souza Oliveira Silva", "19 98716-8885"],
  ["05340", "Paulo Henrique Dalcim", "14 99852-1517"],
  ["05341", "Paulo Henrique Dalcim", "14 99852-1517"],
  ["05342", "Renan Henrique Fernandes Siqueira", "12 99658-6818"],
  ["05343", "Renan Henrique Fernandes Siqueira", "12 99658-6818"],
  ["05344", "Camila Parada Nogueira", "11 98826-1590"],
  ["05345", "Camila Parada Nogueira", "11 98826-1590"],
  ["05346", "Gustavo Oliveira Silva", "19 98752-8268"],
  ["05347", "Gustavo Oliveira Silva", "19 98752-8268"],
  ["05348", "Lourenço Borges Moura Filho", "12 98810-0963"],
  ["05349", "Ricardo Lourenço Junior", "14 99742-9212"],
  ["05350", "Ricardo Lourenço Junior", "14 99742-9212"],
  ["05351", "Ricardo Lourenço Junior", "14 99742-9212"],
  ["05352", "Ricardo Lourenço Junior", "14 99742-9212"],
  ["05353", "Ricardo Lourenço Junior", "14 99742-9212"],
  ["05354", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05355", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05356", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05357", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05358", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05359", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05360", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05361", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05362", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05363", "Wesley Ribeiro Vieira", "35 9104-4032"],
  ["05364", "Carlos Magno Castro Gonçalves", "35 9959-2361"],
  ["05365", "Heitor Haruo Fujishige", "11 94109-1542"],
  ["05366", "Janay Helena Goldin", "16 99709-2598"],
  ["05367", "Janay Helena Goldin", "16 99709-2598"],
  ["05368", "Janay Helena Goldin", "16 99709-2598"],
  ["05369", "Janay Helena Goldin", "16 99709-2598"],
  ["05370", "Marcos Antônio Zichinelli", "16 99794-0322"],
  ["05371", "Marcos Antônio Zichinelli", "16 99794-0322"],
  ["05372", "Marcos Antônio Zichinelli", "16 99794-0322"],
  ["05373", "Zilda Maria Frezarin Bueno", "16 99734-3260"],
  ["05374", "Zilda Maria Frezarin Bueno", "16 99734-3260"],
  ["05375", "Zilda Maria Frezarin Bueno", "16 99734-3260"],
  ["05376", "Ana Tereza dos Santos Viaes", "16 99717-8082"],
  ["05377", "Ana Tereza dos Santos Viaes", "16 99717-8082"],
  ["05378", "Luiz Fernando Amaro", "35 8818-9660"],
  ["05379", "Tania Izilda Miranda", "16 99748-2315"],
  ["05380", "Tania Izilda Miranda", "16 99748-2315"],
  ["05381", "Luiz Fernando Amaro", "35 8818-9660"],
  ["05382", "Tiago José Magalhães", "35 9864-4814"],
  ["05383", "Tiago José Magalhães", "35 9864-4814"],
  ["05384", "Tiago José Magalhães", "35 9864-4814"],
  ["05385", "Tiago José Magalhães", "35 9864-4814"],
  ["05386", "Tiago José Magalhães", "35 9864-4814"],
  ["05387", "Tiago José Magalhães", "35 9864-4814"],
  ["05388", "Tiago José Magalhães", "35 9864-4814"],
  ["05389", "Tiago José Magalhães", "35 9864-4814"],
  ["05390", "Tiago José Magalhães", "35 9864-4814"],
  ["05391", "Tiago José Magalhães", "35 9864-4814"],
  ["05392", "Gabriela Silva", "16 99717-8082"],
  ["05393", "João Pedro Augusto", "16 99717-8082"],
  ["05394", "Lucas Miquelutti", "16 99717-8082"],
  ["05395", "Mariana Viaes Bergo", "16 99707-2211"],
  ["05396", "Marcela Viaes", "16 99717-8082"],
  ["05397", "Sergio Francisco Nogueira", "11 97265-0941"],
  ["05398", "Sergio Francisco Nogueira", "11 97265-0941"],
  ["05399", "Ricardo de Souza Oliveira", "35 9722-2128"],
];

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

interface GrupoInjecao {
  nome: string;
  telefone: string;
  rifas: string[];
}

function montarGrupos(): GrupoInjecao[] {
  const mapa = new Map<string, GrupoInjecao>();
  const vistos = new Set<string>();

  for (const [numero, nome, telefone] of DADOS_BRUTOS) {
    if (vistos.has(numero)) {
      throw new Error(`Número duplicado na lista: ${numero}`);
    }
    vistos.add(numero);

    const chave = `${nome.trim().toLowerCase()}::${telefone.trim()}`;
    const existente = mapa.get(chave);
    if (existente) {
      existente.rifas.push(numero);
    } else {
      mapa.set(chave, {
        nome: nome.trim(),
        telefone: telefone.trim(),
        rifas: [numero],
      });
    }
  }

  return Array.from(mapa.values());
}

async function executar(): Promise<void> {
  console.log("==================================================================");
  console.log("🎟️  INJEÇÃO DE RIFAS - DAVI PARADA OLIVEIRA (ADERIDO_045)");
  console.log(`📌 Alvo: ${ehProducao ? "🚨 PRODUÇÃO REAL" : "🧪 EMULADOR LOCAL (127.0.0.1:8080)"}`);
  console.log(`📌 Modo: ${ehDryRun ? "🔍 DRY-RUN (APENAS LEITURA)" : "⚡ PERSISTÊNCIA ATIVA"}`);
  console.log("==================================================================\n");

  const grupos = montarGrupos();
  const totalBilhetesLista = grupos.reduce((acc, g) => acc + g.rifas.length, 0);
  console.log(`1. Lista processada: ${totalBilhetesLista} bilhetes em ${grupos.length} compradores distintos.`);

  const db = inicializarFirestore();
  const agoraIso = new Date().toISOString();

  const vendedorRef = db.collection("usuarios").doc(VENDEDOR_ID);
  const vendedorSnap = await vendedorRef.get();
  if (!vendedorSnap.exists) {
    throw new Error(`Vendedor ${VENDEDOR_ID} não encontrado em usuarios.`);
  }
  console.log(`   ↳ Vendedor encontrado: ${vendedorSnap.data()!.nome} (${VENDEDOR_ID})`);

  console.log("\n2. Validando disponibilidade e posse dos 120 bilhetes...");
  const bilhetesSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", VENDEDOR_ID)
    .get();

  const mapaBilhetes = new Map(bilhetesSnap.docs.map((d) => [d.id, d]));
  const problemas: string[] = [];

  for (const [numero] of DADOS_BRUTOS) {
    const doc = mapaBilhetes.get(numero);
    if (!doc) {
      problemas.push(`${numero}: não pertence a ${VENDEDOR_ID} ou não existe`);
    } else if (doc.data().status !== "disponivel") {
      problemas.push(`${numero}: status atual '${doc.data().status}' (esperado 'disponivel')`);
    }
  }

  if (problemas.length > 0) {
    throw new Error(`Validação falhou:\n - ${problemas.join("\n - ")}`);
  }
  console.log("   ↳ Todos os 120 bilhetes pertencem a ADERIDO_045 e estão 'disponivel'.");

  if (ehDryRun) {
    console.log("\n🔍 DRY-RUN: Prévia dos grupos:");
    grupos.forEach((g, idx) => {
      console.log(`   [${idx + 1}/${grupos.length}] ${g.nome} (${g.telefone}) -> ${g.rifas.length} rifa(s): ${g.rifas.join(", ")}`);
    });
    console.log("\n🔍 DRY-RUN concluído. Nenhuma alteração foi persistida.");
    return;
  }

  console.log("\n3. Persistindo compradores e bilhetes atomicamente...");
  let processados = 0;

  for (const grupo of grupos) {
    const compradorRef = db.collection("compradores").doc();
    await db.runTransaction(async (transaction) => {
      for (const numero of grupo.rifas) {
        const bRef = db.collection("bilhetes").doc(numero);
        const bSnap = await transaction.get(bRef);
        if (!bSnap.exists || bSnap.data()?.status !== "disponivel") {
          throw new Error(`Conflito TOCTOU no bilhete ${numero}.`);
        }
      }

      transaction.set(compradorRef, {
        id: compradorRef.id,
        nome: grupo.nome,
        email: null,
        telefone: grupo.telefone,
        vendedor_id: VENDEDOR_ID,
        criado_em: agoraIso,
        origem_regularizacao: "script_injecao_davi_parada",
      });

      for (const numero of grupo.rifas) {
        const bRef = db.collection("bilhetes").doc(numero);
        transaction.update(bRef, {
          status: "pago",
          status_validacao: "aceita",
          valor_pago: VALOR_UNITARIO_RIFA,
          comprador_id: compradorRef.id,
          comprador_nome: grupo.nome,
          comprador_email: null,
          comprador_telefone: grupo.telefone,
          data_pagamento: agoraIso,
          validado_por: "script_injecao_davi_parada",
          atualizado_em: agoraIso,
        });
      }
    });

    processados += grupo.rifas.length;
    console.log(`   ↳ ✅ ${grupo.nome}: ${grupo.rifas.length} bilhete(s) (${processados}/${totalBilhetesLista})`);
  }

  console.log("\n4. Sincronizando métricas do vendedor...");
  const bilhetesFinaisSnap = await db
    .collection("bilhetes")
    .where("vendedor_id", "==", VENDEDOR_ID)
    .where("status", "==", "pago")
    .get();

  await vendedorRef.update({
    rifas_vendidas: bilhetesFinaisSnap.size,
    total_arrecadado: bilhetesFinaisSnap.size * VALOR_UNITARIO_RIFA,
    atualizado_em: agoraIso,
  });

  console.log(
    `✅ Concluído! ${grupos.length} compradores criados, ${totalBilhetesLista} bilhetes atualizados para 'pago'. Métricas: ${bilhetesFinaisSnap.size} rifas vendidas.`,
  );
}

executar()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Erro fatal no script:", err);
    process.exit(1);
  });
