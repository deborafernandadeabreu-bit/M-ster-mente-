import { GoogleGenAI } from '@google/genai';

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

export interface MaterialAnalysisResult {
  summary: string;
  keyTopics: string[];
  concepts: Array<{ term: string; definition: string; reference: string }>;
  reviewQuestions: Array<{ question: string; expectedPoints: string[] }>;
  fidelityNote: string;
}

export async function analyzeMaterialWithAI(input: {
  title: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
}): Promise<MaterialAnalysisResult> {
  const ai = getAiClient();

  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string }
  > = [];

  if (input.base64Data && input.mimeType.startsWith('image/')) {
    contentBlocks.push({
      type: 'image',
      mime_type: input.mimeType,
      data: input.base64Data,
    });
  } else if (input.base64Data && input.mimeType === 'application/pdf') {
    contentBlocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: input.base64Data,
    });
  }

  const textPayload = input.textContent?.trim()
    ? `\n\nConteúdo textual fornecido:\n"""\n${input.textContent.slice(0, 60000)}\n"""`
    : '';

  contentBlocks.push({
    type: 'text',
    text: `Analise o material intitulado "${input.title}" com extração estritamente fiel.${textPayload}\n\nRegras absolutas de fidelidade:\n- Extraia apenas informações que constam explicitamente no material enviado.\n- Não invente datas, artigos, fórmulas ou conceitos externos.\n- Se algum detalhe estiver ilegível ou ausente, indique em fidelityNote.\n- Responda em português do Brasil claro e objetivo.`,
  });

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: contentBlocks,
    system_instruction:
      'Você é o extrator acadêmico fiel do Mente Master. Sua missão é sintetizar materiais de estudo com rigor documental, sem alucinar informações externas. Preserve termos técnicos originais.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'Resumo estruturado e fiel ao material (3 a 6 frases).',
          },
          keyTopics: {
            type: 'array',
            items: { type: 'string' },
            description: 'Lista de 3 a 8 tópicos centrais presentes no material.',
          },
          concepts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                term: { type: 'string' },
                definition: { type: 'string' },
                reference: {
                  type: 'string',
                  description: 'Trecho, seção ou contexto de origem no material.',
                },
              },
              required: ['term', 'definition', 'reference'],
            },
            description: 'Principais conceitos ou definições literais do documento.',
          },
          reviewQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                expectedPoints: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['question', 'expectedPoints'],
            },
            description: 'De 3 a 5 perguntas curtas, objetivas e diretas, respondíveis exclusivamente pelo material (uma ideia por pergunta).',
          },
          fidelityNote: {
            type: 'string',
            description: 'Observação sobre completude, legibilidade ou limitações do material recebido.',
          },
        },
        required: [
          'summary',
          'keyTopics',
          'concepts',
          'reviewQuestions',
          'fidelityNote',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('O modelo não retornou uma análise válida para o material.');
  }

  return JSON.parse(raw) as MaterialAnalysisResult;
}

export interface TutorEvaluationResult {
  feedback: string;
  score: number | null;
  strengths: string[];
  gaps: string[];
  nextStep: string;
}

export async function evaluateWithTutorAI(input: {
  mode: 'professor' | 'examiner';
  prompt: string;
  studentAnswer?: string;
  materialContext?: {
    title: string;
    summary: string;
    concepts: string;
    sourceExcerpt: string;
  } | null;
}): Promise<TutorEvaluationResult> {
  const ai = getAiClient();

  const contextBlock = input.materialContext
    ? `\n\nMaterial de referência selecionado pelo estudante: "${input.materialContext.title}"\nResumo fiel: ${input.materialContext.summary}\nConceitos: ${input.materialContext.concepts}\nTrecho original: ${input.materialContext.sourceExcerpt.slice(0, 12000)}\n`
    : '\n\n(Nenhum material específico foi anexado; responda com precisão acadêmica geral em português do Brasil.)\n';

  const systemInstruction =
    input.mode === 'professor'
      ? 'Você é o Modo Professor do Mente Master. Explique com clareza didática, passos organizados, exemplo prático fiel ao contexto e linguagem acolhedora porém precisa. Não invente dados ausentes do material de referência. Preencha score como null.'
      : 'Você é o Modo Examinador do Mente Master. Avalie a resposta do estudante com rigor técnico de banca examinadora. Atribua nota inteira de 0 a 100 em score baseada em exatidão, completude e aderência ao material de referência. Liste pontos fortes reais, lacunas objetivas e uma recomendação clara do que revisar.';

  const userMessage =
    input.mode === 'professor'
      ? `Dúvida ou tema pedido pelo estudante:\n"${input.prompt}"${contextBlock}\nEntregue uma explicação estruturada em português do Brasil.`
      : `Pergunta ou enunciado avaliado:\n"${input.prompt}"\n\nResposta enviada pelo estudante:\n"${input.studentAnswer || '(Resposta em branco)'}"${contextBlock}\nAvalie com rigor e atribua nota de 0 a 100.`;

  const schemaProperties =
    input.mode === 'examiner'
      ? {
          feedback: {
            type: 'string',
            description: 'Parecer avaliativo rigoroso com resposta-modelo fiel ao material.',
          },
          score: {
            type: 'integer',
            description: 'Nota inteira de 0 a 100 baseada em exatidão, completude e aderência ao material.',
          },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Acertos reais identificados na resposta (2 a 4 itens).',
          },
          gaps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Erros, omissões ou pontos a aprofundar (1 a 4 itens).',
          },
          nextStep: {
            type: 'string',
            description: 'Uma ação prática imediata para consolidar o aprendizado.',
          },
        }
      : {
          feedback: {
            type: 'string',
            description: 'Explicação didática completa, organizada em passos claros e exemplos fiéis.',
          },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ideias-chave essenciais para memorizar (2 a 4 itens).',
          },
          gaps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Armadilhas comuns ou pontos de atenção no tema (1 a 3 itens).',
          },
          nextStep: {
            type: 'string',
            description: 'Uma ação prática imediata para consolidar o aprendizado.',
          },
        };

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: userMessage,
    system_instruction: systemInstruction,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: schemaProperties,
        required:
          input.mode === 'examiner'
            ? ['feedback', 'score', 'strengths', 'gaps', 'nextStep']
            : ['feedback', 'strengths', 'gaps', 'nextStep'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('O Tutor de IA não retornou uma resposta válida.');
  }

  const parsed = JSON.parse(raw) as Partial<TutorEvaluationResult>;
  return {
    feedback: parsed.feedback ?? '',
    score:
      input.mode === 'examiner' && typeof parsed.score === 'number'
        ? Math.min(100, Math.max(0, Math.round(parsed.score)))
        : null,
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [],
    nextStep: parsed.nextStep ?? '',
  };
}

export async function polishNotebookWithAI(input: {
  title: string;
  content: string;
}): Promise<string> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: MODEL,
    input: `Organize e sintetize a anotação abaixo para o Caderno Master sem inventar informações que não estejam no texto original.\n\nTítulo: ${input.title}\nTexto original:\n${input.content.slice(0, 20000)}`,
    system_instruction:
      'Você é um editor acadêmico fiel. Reestruture as anotações em tópicos limpos, destaques claros e um resumo final de 2 linhas. Retorne apenas texto organizado em português do Brasil.',
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Não foi possível organizar esta anotação agora.');
  }
  return text;
}

export interface GeneratedGameQuestion {
  gameType: 'quiz' | 'author' | 'matching' | 'timeline' | 'essay' | 'challenge';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export async function generateGameQuestionsWithAI(input: {
  title: string;
  summary: string;
  conceptsText: string;
  sourceText: string;
}): Promise<GeneratedGameQuestion[]> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: MODEL,
    input: `Com base EXCLUSIVAMENTE no material abaixo, crie 4 questões gamificadas variadas para o Mente Master:\n- 2 questões "quiz" (com 4 alternativas curtas e distintas em options, sendo correctAnswer igual a uma delas)\n- 1 questão "essay" (pergunta discursiva direta com resposta esperada objetiva em correctAnswer)\n- 1 questão "challenge" (desafio prático curto e direto, fiel ao material)\n\nCritérios obrigatórios de redação:\n- Seja objetivo e claro em cada enunciado (1 a 2 frases curtas, uma única pergunta por vez).\n- Evite rodeios, textos longos, negativas duplas ou pegadinhas.\n- Mantenha alternativas paralelas e sem ambiguidade.\n- Escreva explicações diretas em até 2 frases.\n\nMaterial: "${input.title}"\nResumo: ${input.summary}\nConceitos: ${input.conceptsText}\nTrecho original: ${input.sourceText.slice(0, 12000)}`,
    system_instruction:
      'Você é um criador de desafios educacionais do Mente Master. Priorize sempre objetividade, concisão e clareza em cada pergunta, alternativa e explicação. Nunca invente fatos ou autores ausentes do material fornecido. Responda em português do Brasil.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                gameType: { type: 'string', enum: ['quiz', 'essay', 'challenge'] },
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctAnswer: { type: 'string' },
                explanation: { type: 'string' },
                difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
              },
              required: ['gameType', 'prompt', 'correctAnswer', 'explanation', 'difficulty'],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Não foi possível gerar perguntas para este material.');
  }
  const parsed = JSON.parse(raw) as { questions?: GeneratedGameQuestion[] };
  return Array.isArray(parsed.questions) ? parsed.questions : [];
}

export interface RotatedGameQuestion {
  materialId?: number | null;
  gameType: 'quiz' | 'author' | 'matching' | 'essay' | 'challenge';
  prompt: string;
  options?: string[];
  matchingPairs?: Array<{ left: string; right: string }>;
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export async function rotateQuestionsOnAchievementWithAI(input: {
  achievementTitle: string;
  achievementCount: number;
  materials: Array<{
    id: number;
    title: string;
    summary: string;
    conceptsText: string;
    sourceText: string;
  }>;
  previousPrompts: string[];
}): Promise<RotatedGameQuestion[]> {
  const ai = getAiClient();

  const perMatSourceLimit = Math.max(
    3000,
    Math.floor(14000 / Math.max(1, input.materials.length)),
  );
  const materialsBlock = input.materials
    .map(
      (m, idx) =>
        `--- MATERIAL ${idx + 1} (materialId=${m.id}): "${m.title}" ---\nResumo fiel: ${m.summary}\nConceitos: ${m.conceptsText.slice(0, 3000)}\nTrecho original:\n${m.sourceText.slice(0, perMatSourceLimit)}`,
    )
    .join('\n\n');

  const avoidBlock =
    input.previousPrompts.length > 0
      ? `\nPERGUNTAS ANTERIORES (PROIBIDO repetir ou parafrasear de forma parecida):\n${input.previousPrompts
          .slice(0, 20)
          .map((p, i) => `${i + 1}. ${p}`)
          .join('\n')}\n`
      : '';

  const targetDifficulty =
    input.achievementCount >= 6
      ? 'média e difícil (exija síntese, análise e aplicação)'
      : input.achievementCount >= 3
        ? 'predominantemente média (com ao menos 1 desafio difícil)'
        : 'fácil e média (foco em fixação clara e aplicação inicial)';

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: `O estudante acabou de desbloquear a conquista "${input.achievementTitle}" (conquista nº ${input.achievementCount}).\nCrie um CONJUNTO TOTALMENTE NOVO de 6 questões gamificadas baseando-se EXCLUSIVAMENTE nos materiais fornecidos abaixo.\n\nDistribuição desejada:\n- 2 questões "quiz" (com 4 alternativas curtas e distintas em options; correctAnswer deve ser EXATAMENTE igual a uma das alternativas de options)\n- 1 questão "author" (SOMENTE se houver autores, pensadores ou teóricos explicitamente citados no material; caso contrário, gere mais uma questão "quiz" com 4 alternativas)\n- 1 questão "matching" (com exatamente 3 pares curtos e diretos em matchingPairs; defina correctAnswer como "all_matched")\n- 1 questão "essay" (pergunta discursiva objetiva com resposta esperada concisa em correctAnswer)\n- 1 questão "challenge" (desafio prático curto de aplicação fiel ao material, com resposta-modelo direta em correctAnswer)\n\nCritérios obrigatórios de objetividade e clareza:\n- Cada pergunta deve ter 1 a 2 frases curtas e fazer apenas UMA solicitação clara.\n- Elimine rodeios, introduções longas, termos vagos, duplas negações ou pegadinhas.\n- Alternativas curtas, objetivas e bem distintas entre si (evite "todas as anteriores" ou "nenhuma das anteriores").\n- Explicações e respostas-modelo diretas ao ponto (máximo de 2 frases).\n\nDificuldade alvo: ${targetDifficulty}.\nInclua o materialId correspondente ao material de origem de cada questão.\n${avoidBlock}\n${materialsBlock}`,
    system_instruction:
      'Você é o criador pedagógico do Mente Master. Priorize rigorosamente objetividade, simplicidade vocabular e clareza em todas as perguntas, alternativas e explicações, sem sacrificar a precisão. Gere perguntas inéditas e estritamente fiéis ao material enviado; é proibido inventar fatos, datas, autores ou conceitos ausentes do texto fornecido. Responda apenas em português do Brasil no JSON solicitado.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                materialId: { type: 'integer' },
                gameType: {
                  type: 'string',
                  enum: ['quiz', 'author', 'matching', 'essay', 'challenge'],
                },
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                matchingPairs: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      left: { type: 'string' },
                      right: { type: 'string' },
                    },
                    required: ['left', 'right'],
                  },
                },
                correctAnswer: { type: 'string' },
                explanation: { type: 'string' },
                difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
              },
              required: [
                'gameType',
                'prompt',
                'correctAnswer',
                'explanation',
                'difficulty',
              ],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Não foi possível renovar as perguntas com base no material.');
  }

  const parsed = JSON.parse(raw) as { questions?: RotatedGameQuestion[] };
  const items = Array.isArray(parsed.questions) ? parsed.questions : [];
  const validMaterialIds = new Set(input.materials.map((m) => m.id));
  const fallbackMaterialId = input.materials[0]?.id ?? null;

  const normalized: RotatedGameQuestion[] = [];
  for (const item of items) {
    const prompt = String(item.prompt ?? '').trim();
    const explanation = String(item.explanation ?? '').trim();
    const materialId =
      typeof item.materialId === 'number' && validMaterialIds.has(item.materialId)
        ? item.materialId
        : fallbackMaterialId;
    const difficulty =
      item.difficulty === 'easy' || item.difficulty === 'hard'
        ? item.difficulty
        : 'medium';

    if (!prompt) continue;

    if (item.gameType === 'matching') {
      const pairs = (Array.isArray(item.matchingPairs) ? item.matchingPairs : [])
        .map((p) => ({
          left: String(p?.left ?? '').trim(),
          right: String(p?.right ?? '').trim(),
        }))
        .filter((p) => p.left && p.right);
      if (pairs.length >= 2) {
        normalized.push({
          materialId,
          gameType: 'matching',
          prompt,
          matchingPairs: pairs.slice(0, 4),
          correctAnswer: 'all_matched',
          explanation,
          difficulty,
        });
      }
      continue;
    }

    if (item.gameType === 'quiz' || item.gameType === 'author') {
      const opts = (Array.isArray(item.options) ? item.options : [])
        .map((o) => String(o ?? '').trim())
        .filter(Boolean);
      const uniqueOpts = Array.from(new Set(opts));
      let correct = String(item.correctAnswer ?? '').trim();
      if (uniqueOpts.length < 2) continue;
      if (!uniqueOpts.includes(correct)) {
        uniqueOpts[0] = correct || uniqueOpts[0];
        correct = uniqueOpts[0];
      }
      normalized.push({
        materialId,
        gameType: item.gameType,
        prompt,
        options: uniqueOpts.slice(0, 4),
        correctAnswer: correct,
        explanation,
        difficulty,
      });
      continue;
    }

    const correct = String(item.correctAnswer ?? '').trim();
    if (!correct) continue;
    normalized.push({
      materialId,
      gameType: item.gameType === 'challenge' ? 'challenge' : 'essay',
      prompt,
      options: [],
      correctAnswer: correct,
      explanation,
      difficulty,
    });
  }

  return normalized;
}

