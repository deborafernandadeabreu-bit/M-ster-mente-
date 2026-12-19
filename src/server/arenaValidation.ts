import type { ArenaGameType } from '../types.ts';
import type { ArenaChallengePayloadMap, ArenaDifficulty } from '../games/types.ts';

export const VALID_ARENA_GAME_TYPES: ArenaGameType[] = [
  'tribunal',
  'timeline_pro',
  'flashcards_sr',
  'connection_map',
  'conceptual_intruder',
  'quote_detective',
  'subtlety_hunter',
];

export const VALID_ARENA_DIFFICULTIES: ArenaDifficulty[] = ['easy', 'medium', 'hard'];

export function isArenaGameType(value: unknown): value is ArenaGameType {
  return (
    typeof value === 'string' &&
    VALID_ARENA_GAME_TYPES.includes(value as ArenaGameType)
  );
}

export function isArenaDifficulty(value: unknown): value is ArenaDifficulty {
  return (
    typeof value === 'string' &&
    VALID_ARENA_DIFFICULTIES.includes(value as ArenaDifficulty)
  );
}

export function getDefaultPointsForArenaGame(
  gameType: ArenaGameType,
  difficulty: ArenaDifficulty,
): number {
  const table: Record<ArenaGameType, Record<ArenaDifficulty, number>> = {
    tribunal: { easy: 20, medium: 30, hard: 40 },
    timeline_pro: { easy: 20, medium: 30, hard: 40 },
    flashcards_sr: { easy: 10, medium: 15, hard: 20 },
    connection_map: { easy: 20, medium: 30, hard: 40 },
    conceptual_intruder: { easy: 15, medium: 25, hard: 35 },
    quote_detective: { easy: 20, medium: 30, hard: 40 },
    subtlety_hunter: { easy: 20, medium: 30, hard: 45 },
  };
  return table[gameType][difficulty];
}

export interface ArenaValidationResult {
  isCorrect: boolean;
  summary: string;
  flashcardQuality?: 'again' | 'hard' | 'good' | 'easy';
}

export function validateArenaSubmission(
  gameType: ArenaGameType,
  payload: unknown,
  submission: Record<string, unknown>,
  explanation: string,
): ArenaValidationResult {
  const exp = explanation?.trim() || '';

  switch (gameType) {
    case 'tribunal': {
      const p = payload as ArenaChallengePayloadMap['tribunal'];
      const errorIndex = Number(submission.errorIndex);
      const correctionIndex = Number(submission.correctionIndex);
      const errorOk =
        Number.isInteger(errorIndex) && errorIndex === p.correctErrorIndex;
      const correctionOk =
        Number.isInteger(correctionIndex) &&
        correctionIndex === p.correctCorrectionIndex;
      const isCorrect = errorOk && correctionOk;
      return {
        isCorrect,
        summary: isCorrect
          ? exp || 'Erro identificado e correção aplicada corretamente!'
          : !errorOk && !correctionOk
            ? `Incorreto (0 XP). Erro correto: "${p.errorOptions[p.correctErrorIndex] ?? ''}". ${exp}`
            : !errorOk
              ? `Você acertou a correção, mas errou ao apontar o erro (0 XP). ${exp}`
              : `Você identificou o erro, mas escolheu a correção incorreta (0 XP). ${exp}`,
      };
    }

    case 'timeline_pro': {
      const p = payload as ArenaChallengePayloadMap['timeline_pro'];
      const submittedOrder = Array.isArray(submission.orderedIds)
        ? submission.orderedIds.map((id) => String(id))
        : [];
      const expected = Array.isArray(p.correctOrderIds) ? p.correctOrderIds : [];
      const isCorrect =
        expected.length > 0 &&
        submittedOrder.length === expected.length &&
        expected.every((id, idx) => submittedOrder[idx] === id);
      return {
        isCorrect,
        summary: isCorrect
          ? exp || 'Sequência organizada perfeitamente!'
          : `Ordem incorreta (0 XP). ${exp}`,
      };
    }

    case 'flashcards_sr': {
      const qualityRaw = String(submission.quality ?? 'again');
      const quality: 'again' | 'hard' | 'good' | 'easy' =
        qualityRaw === 'hard' || qualityRaw === 'good' || qualityRaw === 'easy'
          ? qualityRaw
          : 'again';
      const isCorrect = quality !== 'again';
      return {
        isCorrect,
        flashcardQuality: quality,
        summary:
          quality === 'again'
            ? 'Cartão marcado para revisão em breve (0 XP).'
            : quality === 'hard'
              ? 'Revisão agendada com intervalo curto.'
              : quality === 'good'
                ? 'Bom domínio! Próxima revisão ampliada.'
                : 'Domínio excelente! Intervalo de revisão estendido.',
      };
    }

    case 'connection_map': {
      const p = payload as ArenaChallengePayloadMap['connection_map'];
      const submittedPairs = Array.isArray(submission.pairs)
        ? (submission.pairs as Array<{ conceptId?: unknown; targetId?: unknown }>)
        : [];
      const expectedSet = new Set(
        (p.validPairs ?? []).map((vp) => `${vp.conceptId}|||${vp.targetId}`),
      );
      const submittedSet = new Set(
        submittedPairs.map((sp) => `${String(sp.conceptId)}|||${String(sp.targetId)}`),
      );
      const pairsMatch =
        expectedSet.size > 0 &&
        submittedSet.size === expectedSet.size &&
        Array.from(expectedSet).every((key) => submittedSet.has(key));
      const justIndex = Number(submission.justificationIndex);
      const justificationOk =
        Number.isInteger(justIndex) &&
        justIndex === p.correctJustificationIndex;
      const isCorrect = pairsMatch && justificationOk;
      return {
        isCorrect,
        summary: isCorrect
          ? exp || 'Todas as conexões e a justificativa lógica estão corretas!'
          : !pairsMatch
            ? `Uma ou mais conexões estão incorretas (0 XP). ${exp}`
            : `Conexões corretas, mas a justificativa lógica está incorreta (0 XP). ${exp}`,
      };
    }

    case 'conceptual_intruder': {
      const p = payload as ArenaChallengePayloadMap['conceptual_intruder'];
      const chosenId = String(submission.intruderId ?? '');
      const reasonIndex = Number(submission.reasonIndex);
      const intruderOk = chosenId === p.intruderId;
      const reasonOk =
        Number.isInteger(reasonIndex) && reasonIndex === p.correctReasonIndex;
      const isCorrect = intruderOk && reasonOk;
      return {
        isCorrect,
        summary: isCorrect
          ? exp || 'Intruso identificado e justificado corretamente!'
          : !intruderOk
            ? `Elemento incorreto (0 XP). ${exp}`
            : `Intruso certo, mas justificativa incorreta (0 XP). ${exp}`,
      };
    }

    case 'quote_detective': {
      const p = payload as ArenaChallengePayloadMap['quote_detective'];
      const optionIndex = Number(submission.optionIndex);
      const isCorrect =
        Number.isInteger(optionIndex) && optionIndex === p.correctOptionIndex;
      return {
        isCorrect,
        summary: isCorrect
          ? exp || 'Dedução certeira!'
          : `Resposta incorreta (0 XP). Resposta correta: "${p.options[p.correctOptionIndex] ?? ''}". ${exp}`,
      };
    }

    case 'subtlety_hunter': {
      const p = payload as ArenaChallengePayloadMap['subtlety_hunter'];
      const optionIndex = Number(submission.optionIndex);
      const isCorrect =
        Number.isInteger(optionIndex) && optionIndex === p.correctOptionIndex;
      return {
        isCorrect,
        summary: isCorrect
          ? exp || p.keyDifference || 'Você captou a sutileza conceitual!'
          : `Resposta incorreta (0 XP). Diferença-chave: ${p.keyDifference}`,
      };
    }
  }
}

export function sanitizeArenaChallengePayload(
  gameType: ArenaGameType,
  raw: unknown,
): ArenaChallengePayloadMap[ArenaGameType] | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  switch (gameType) {
    case 'tribunal': {
      const statement = String(obj.statement ?? '').trim();
      const errorOptions = Array.isArray(obj.errorOptions)
        ? obj.errorOptions.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctionOptions = Array.isArray(obj.correctionOptions)
        ? obj.correctionOptions.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctErrorIndex = Number(obj.correctErrorIndex);
      const correctCorrectionIndex = Number(obj.correctCorrectionIndex);
      const correctedStatement = String(obj.correctedStatement ?? '').trim();
      if (
        !statement ||
        errorOptions.length < 2 ||
        correctionOptions.length < 2 ||
        !Number.isInteger(correctErrorIndex) ||
        correctErrorIndex < 0 ||
        correctErrorIndex >= errorOptions.length ||
        !Number.isInteger(correctCorrectionIndex) ||
        correctCorrectionIndex < 0 ||
        correctCorrectionIndex >= correctionOptions.length
      ) {
        return null;
      }
      return {
        statement,
        context: obj.context ? String(obj.context).trim() : undefined,
        errorOptions,
        correctErrorIndex,
        correctionOptions,
        correctCorrectionIndex,
        correctedStatement: correctedStatement || correctionOptions[correctCorrectionIndex],
      };
    }

    case 'timeline_pro': {
      const orderingKind = obj.orderingKind === 'logical' ? 'logical' : 'chronological';
      const events = Array.isArray(obj.events)
        ? obj.events
            .map((e, i) => {
              const ev = e as Record<string, unknown>;
              return {
                id: String(ev?.id ?? `ev-${i + 1}`).trim(),
                marker: String(ev?.marker ?? `${i + 1}`).trim(),
                label: String(ev?.label ?? '').trim(),
              };
            })
            .filter((e) => e.id && e.label)
            .slice(0, 6)
        : [];
      const eventIds = new Set(events.map((e) => e.id));
      const correctOrderIds = Array.isArray(obj.correctOrderIds)
        ? obj.correctOrderIds.map((id) => String(id).trim()).filter((id) => eventIds.has(id))
        : [];
      if (events.length < 3 || correctOrderIds.length !== events.length) {
        return null;
      }
      return { orderingKind, events, correctOrderIds };
    }

    case 'flashcards_sr': {
      const front = String(obj.front ?? '').trim();
      const back = String(obj.back ?? '').trim();
      if (!front || !back) return null;
      return {
        front,
        back,
        hint: obj.hint ? String(obj.hint).trim() : undefined,
        tag: obj.tag ? String(obj.tag).trim() : undefined,
      };
    }

    case 'connection_map': {
      const concepts = Array.isArray(obj.concepts)
        ? obj.concepts
            .map((c, i) => {
              const item = c as Record<string, unknown>;
              return {
                id: String(item?.id ?? `c-${i + 1}`).trim(),
                label: String(item?.label ?? '').trim(),
              };
            })
            .filter((c) => c.id && c.label)
            .slice(0, 5)
        : [];
      const targets = Array.isArray(obj.targets)
        ? obj.targets
            .map((t, i) => {
              const item = t as Record<string, unknown>;
              return {
                id: String(item?.id ?? `t-${i + 1}`).trim(),
                label: String(item?.label ?? '').trim(),
              };
            })
            .filter((t) => t.id && t.label)
            .slice(0, 5)
        : [];
      const cIds = new Set(concepts.map((c) => c.id));
      const tIds = new Set(targets.map((t) => t.id));
      const validPairs = Array.isArray(obj.validPairs)
        ? obj.validPairs
            .map((p) => {
              const pair = p as Record<string, unknown>;
              return {
                conceptId: String(pair?.conceptId ?? '').trim(),
                targetId: String(pair?.targetId ?? '').trim(),
              };
            })
            .filter((p) => cIds.has(p.conceptId) && tIds.has(p.targetId))
        : [];
      const justificationPrompt =
        String(obj.justificationPrompt ?? '').trim() ||
        'Qual justificativa lógica explica melhor essas conexões?';
      const justificationOptions = Array.isArray(obj.justificationOptions)
        ? obj.justificationOptions.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctJustificationIndex = Number(obj.correctJustificationIndex);
      if (
        concepts.length < 2 ||
        targets.length < 2 ||
        validPairs.length < 2 ||
        justificationOptions.length < 2 ||
        !Number.isInteger(correctJustificationIndex) ||
        correctJustificationIndex < 0 ||
        correctJustificationIndex >= justificationOptions.length
      ) {
        return null;
      }
      return {
        concepts,
        targets,
        validPairs,
        justificationPrompt,
        justificationOptions,
        correctJustificationIndex,
      };
    }

    case 'conceptual_intruder': {
      const groupTheme = String(obj.groupTheme ?? '').trim();
      const items = Array.isArray(obj.items)
        ? obj.items
            .map((it, i) => {
              const x = it as Record<string, unknown>;
              return {
                id: String(x?.id ?? `i-${i + 1}`).trim(),
                label: String(x?.label ?? '').trim(),
                detail: x?.detail ? String(x.detail).trim() : undefined,
              };
            })
            .filter((x) => x.id && x.label)
            .slice(0, 5)
        : [];
      const intruderId = String(obj.intruderId ?? '').trim();
      const reasonOptions = Array.isArray(obj.reasonOptions)
        ? obj.reasonOptions.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctReasonIndex = Number(obj.correctReasonIndex);
      if (
        !groupTheme ||
        items.length < 3 ||
        !items.some((x) => x.id === intruderId) ||
        reasonOptions.length < 2 ||
        !Number.isInteger(correctReasonIndex) ||
        correctReasonIndex < 0 ||
        correctReasonIndex >= reasonOptions.length
      ) {
        return null;
      }
      return { groupTheme, items, intruderId, reasonOptions, correctReasonIndex };
    }

    case 'quote_detective': {
      const excerpt = String(obj.excerpt ?? '').trim();
      const clues = Array.isArray(obj.clues)
        ? obj.clues.map((c) => String(c ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const tk = String(obj.targetKind ?? 'concept');
      const targetKind: 'author' | 'work' | 'theory' | 'concept' =
        tk === 'author' || tk === 'work' || tk === 'theory' ? tk : 'concept';
      const options = Array.isArray(obj.options)
        ? obj.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctOptionIndex = Number(obj.correctOptionIndex);
      if (
        !excerpt ||
        options.length < 2 ||
        !Number.isInteger(correctOptionIndex) ||
        correctOptionIndex < 0 ||
        correctOptionIndex >= options.length
      ) {
        return null;
      }
      return {
        excerpt,
        clues: clues.length > 0 ? clues : ['Observe os termos-chave presentes no trecho.'],
        targetKind,
        options,
        correctOptionIndex,
      };
    }

    case 'subtlety_hunter': {
      const conceptA = String(obj.conceptA ?? '').trim();
      const conceptB = String(obj.conceptB ?? '').trim();
      const question = String(obj.question ?? '').trim();
      const options = Array.isArray(obj.options)
        ? obj.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const correctOptionIndex = Number(obj.correctOptionIndex);
      const keyDifference = String(obj.keyDifference ?? '').trim();
      if (
        !conceptA ||
        !conceptB ||
        !question ||
        options.length < 2 ||
        !Number.isInteger(correctOptionIndex) ||
        correctOptionIndex < 0 ||
        correctOptionIndex >= options.length
      ) {
        return null;
      }
      return {
        conceptA,
        conceptB,
        question,
        options,
        correctOptionIndex,
        keyDifference: keyDifference || options[correctOptionIndex],
      };
    }
  }
}
