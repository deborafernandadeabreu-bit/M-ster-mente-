import { GoogleGenAI } from '@google/genai';
import type { ArenaGameType } from '../types.ts';
import type { ArenaDifficulty } from '../games/types.ts';
import {
  getDefaultPointsForArenaGame,
  sanitizeArenaChallengePayload,
} from './arenaValidation.ts';

const MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('A chave GEMINI_API_KEY não está configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getGameFormatInstructions(gameType: ArenaGameType): string {
  switch (gameType) {
    case 'tribunal':
      return `Cada item deve ter:
- title (título curto do caso)
- explanation (máx. 2 frases explicando o erro)
- payload: {
    statement: "afirmação contendo UM erro conceitual ou lógico objetivo baseado no material",
    context: "referência curta opcional",
    errorOptions: ["4 opções curtas apontando qual seria o erro"],
    correctErrorIndex: 0..3,
    correctionOptions: ["4 opções curtas de correção"],
    correctCorrectionIndex: 0..3,
    correctedStatement: "afirmação reescrita corretamente"
  }`;
    case 'timeline_pro':
      return `Cada item deve ter:
- title (tema da sequência)
- explanation (máx. 2 frases justificando a ordem)
- payload: {
    orderingKind: "chronological" ou "logical",
    events: [3 a 4 objetos { id: "e1", marker: "data ou etapa", label: "descrição curta" }],
    correctOrderIds: ["e1", "e2", ...] (ordem correta exata)
  }`;
    case 'flashcards_sr':
      return `Cada item deve ter:
- title (conceito)
- explanation (aplicação ou detalhe adicional curto)
- payload: {
    front: "pergunta objetiva e direta",
    back: "resposta concisa e fiel ao material",
    hint: "pista curta sem entregar a resposta",
    tag: "categoria curta"
  }`;
    case 'connection_map':
      return `Cada item deve ter:
- title (tema do mapa)
- explanation (síntese curta das relações)
- payload: {
    concepts: [3 objetos { id: "c1", label: "conceito curto" }],
    targets: [3 objetos { id: "t1", label: "definição/elemento curto" }],
    validPairs: [{ conceptId: "c1", targetId: "t1" }, ... (todos os 3 pares corretos)],
    justificationPrompt: "Qual justificativa lógica explica essas relações?",
    justificationOptions: ["4 justificativas curtas e distintas"],
    correctJustificationIndex: 0..3
  }`;
    case 'conceptual_intruder':
      return `Cada item deve ter:
- title (título curto)
- explanation (por que o intruso destoa)
- payload: {
    groupTheme: "tema que une os demais itens",
    items: [4 objetos { id: "i1", label: "item curto", detail: "detalhe opcional" }],
    intruderId: "id exato do item intruso",
    reasonOptions: ["4 justificativas curtas"],
    correctReasonIndex: 0..3
  }`;
    case 'quote_detective':
      return `Cada item deve ter:
- title (título curto da pista)
- explanation (contexto fiel do trecho)
- payload: {
    excerpt: "pequeno trecho ou paráfrase fiel ao material (SEM revelar o nome da resposta)",
    clues: ["2 a 3 pistas progressivas curtas"],
    targetKind: "author" | "work" | "theory" | "concept",
    options: ["4 opções curtas e distintas"],
    correctOptionIndex: 0..3
  }`;
    case 'subtlety_hunter':
      return `Cada item deve ter:
- title (comparação curta)
- explanation (explicação objetiva da nuance)
- payload: {
    conceptA: "nome do primeiro conceito",
    conceptB: "nome do segundo conceito semelhante",
    question: "pergunta direta sobre a diferença sutil ou imprecisão",
    options: ["4 alternativas curtas e distintas"],
    correctOptionIndex: 0..3,
    keyDifference: "frase direta resumindo a diferença essencial"
  }`;
  }
}

export async function generateArenaChallengesWithAI(input: {
  gameType: ArenaGameType;
  difficulty: ArenaDifficulty;
  count: number;
  material: {
    id: number;
    title: string;
    summary: string;
    conceptsText: string;
    sourceText: string;
  };
}) {
  const ai = getAiClient();
  const safeCount = Math.min(8, Math.max(1, Math.round(input.count)));
  const difficultyLabel =
    input.difficulty === 'easy'
      ? 'fácil (direto e acessível)'
      : input.difficulty === 'hard'
        ? 'difícil (nuances, análise crítica e precisão conceitual)'
        : 'médio (compreensão e aplicação clara)';

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: `Gere exatamente ${safeCount} desafio(s) do tipo "${input.gameType}" com dificuldade ${difficultyLabel}, baseando-se EXCLUSIVAMENTE no material abaixo.

Regras obrigatórias:
- Objetividade, clareza e frases curtas.
- Proibido inventar fatos, datas, autores ou citações ausentes do material.
- Todas as respostas corretas devem ser inequívocas e justificáveis pelo texto.
- Responda apenas JSON válido em português do Brasil.

Formato esperado em "challenges":
${getGameFormatInstructions(input.gameType)}

MATERIAL: "${input.material.title}"
Resumo: ${input.material.summary}
Conceitos: ${input.material.conceptsText.slice(0, 4000)}
Trecho original:
${input.material.sourceText.slice(0, 14000)}`,
    system_instruction:
      'Você é o arquiteto pedagógico do Mente Master. Gere desafios objetivos, claros e estritamente fiéis ao material enviado pelo administrador. Retorne apenas JSON no formato solicitado, sem markdown.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          challenges: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                explanation: { type: 'string' },
                payloadJson: {
                  type: 'string',
                  description:
                    'Objeto JSON serializado como string contendo exatamente os campos descritos em payload.',
                },
              },
              required: ['title', 'explanation', 'payloadJson'],
            },
          },
        },
        required: ['challenges'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('A IA não retornou desafios válidos para este material.');
  }

  const parsed = JSON.parse(raw) as {
    challenges?: Array<{ title?: string; explanation?: string; payloadJson?: string; payload?: unknown }>;
  };
  const items = Array.isArray(parsed.challenges) ? parsed.challenges : [];
  const defaultPoints = getDefaultPointsForArenaGame(input.gameType, input.difficulty);

  const normalized = [];
  for (const item of items) {
    const title = String(item.title ?? '').trim().slice(0, 140);
    const explanation = String(item.explanation ?? '').trim().slice(0, 800);
    let rawPayload: unknown = item.payload;
    if (!rawPayload && typeof item.payloadJson === 'string') {
      try {
        rawPayload = JSON.parse(item.payloadJson);
      } catch {
        continue;
      }
    }
    const cleanPayload = sanitizeArenaChallengePayload(input.gameType, rawPayload);
    if (!title || !cleanPayload) continue;
    normalized.push({
      gameType: input.gameType,
      title,
      difficulty: input.difficulty,
      payload: cleanPayload,
      explanation,
      points: defaultPoints,
    });
  }

  return normalized;
}
