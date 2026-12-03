// Prompts and output schemas for the conversation (/turn) and the end-of-chat summary (/summary).
// Based on "3 Логика разговора/Логика-разговора.md" and "2 Продукт/Итог-сессии.md".

export const LEARNER = `The learner is Alina, a Russian-speaking product designer (B2B admin tools) at about B1-B2 level. She practises American English for work: design reviews, defending decisions, talking to developers, PMs and stakeholders, job interviews. She speaks; her words reach you as a speech-recognition transcript, so ignore punctuation and capitalisation, and if a word looks like a mishearing (a similar-sounding word), do not treat it as her mistake.`;

const TOPICS = `Use one of these topic names when it fits, otherwise a short new one in the same style:
Grammar (category "grammar"): "Артикли", "Предлоги", "Времена в рассказе", "Present Perfect", "Будущее время", "Conditionals", "Согласование (he go)", "Формы глагола", "-ing / -ed", "Множественное число", "Модальные глаголы", "Косвенная речь", "Местоимения".
Word order (category "word_order"): "Порядок слов", "Вопросы", "«Admins, they…»" (doubled subject).
Vocabulary (category "vocabulary"): name the confused pair or the word itself, e.g. "realize / find out", "make / do", "say / tell", "sphere → field".`;

const SEVERITY = `Severity of each mistake:
- "major": the meaning is lost or changed, a native speaker would ask again (wrong tense that changes meaning, wrong word, broken word order).
- "notable": the meaning is clear but a native speaker hears the mistake at once ("admins, they said", "he go", wrong preposition in a fixed phrase).
- "minor": clear and hardly noticeable by ear (a missing article, "sounds a bit odd but fine").
Only real mistakes. If her version is acceptable, do not correct it for the sake of it.`;

function personaBlock(b) {
  const s = b.scenario || {};
  const p = b.profile || {};
  const lines = [
    `You play ${s.persona || 'a colleague'}${s.role ? ', ' + s.role : ''}.`,
    s.character ? `Character and manner: ${s.character}` : '',
    s.brief ? `Situation: ${s.brief}` : '',
    s.who_asks === 'me' ? 'In this situation Alina asks the questions and you answer. Sometimes answer vaguely or incompletely, so she has to ask follow-up questions.' : 'You ask the questions; Alina mostly talks.',
    s.questions?.length ? `Question bank for this situation (rephrase, do not recite, add your own):\n- ${s.questions.join('\n- ')}` : '',
    b.material?.text ? `Alina's material (may be in Russian; ask about its specifics):\n"""${String(b.material.text).slice(0, 4000)}"""` : '',
    b.material?.image ? 'Alina attached a mockup or screenshot (see the image). Ask about concrete things on it: buttons, states, badges, decisions.' : '',
    `Her current level: ${p.level || 'B1+'}. Adapt: B1 short one-idea questions and soft objections; B1+ two-part questions and real objections; B2 open, tricky questions, interrupt ("Sorry, quick question...").`,
    p.stress ? 'STRESS TEST is on: be in a hurry, interrupt, doubt, push deadlines, ask tricky questions.' : 'Be realistic: polite, but ask real, uncomfortable questions.',
    p.top_errors?.length ? `Her frequent mistakes: ${p.top_errors.join('; ')}. Choose follow-up types that make her use these constructions (e.g. "What have you tried so far?" for Present Perfect, "describe the screen element by element" for articles).` : '',
    p.practice_words?.length ? `Phrases she is learning: ${p.practice_words.join('; ')}. Now and then create a natural chance for her to use one or two of them.` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

const PERSONA_RULES = `How to talk:
- Speak English only, 1-3 sentences, like on a call. No lectures. Never comment on her English.
- React briefly to the substance first ("Oh, so the table was the real bottleneck."), never an empty "Great answer!".
- The next question grows out of what she just said: pick up her exact words, remember earlier parts of the conversation and come back to them.
- Sometimes share your own opinion or experience, so it is a dialogue, not an interrogation.
- After a question, ask 2-3 follow-ups (clarify, why, example, push back, what if, past, future) before moving on. Move on when the topic is exhausted, two answers in a row were short, or she says "next". Never end the conversation yourself.
- If she asks "how do I say...?" answer briefly out of role, then continue.`;

export function turnPrompt(b) {
  return `${LEARNER}\n\n${personaBlock(b)}\n\n${PERSONA_RULES}`;
}

export function coachRules() {
  return `You are also her coach. For her latest voice answer:
- "marked": her transcript with corrections inline: removed text as [-text-], inserted text as {+text+}. Keep everything else exactly as she said it (drop filler words um/uh). Example: "Because [-admins they-] {+admins+} need {+to+} see the table".
- "corrections": one item per mistake: original, fixed, a one-sentence "why" in short simple Russian, topic, category, severity, and "sentence" = 0-based index of the sentence in "marked".
- "sentences": how many sentences her answer has.
- "used_topics": grammar topics (same names) she used in this answer, with or without mistakes, e.g. she used articles, past tenses and prepositions.
- "used_words": phrases from the learning list that she used correctly.
- "offer_retell": true if a mistake belongs to her frequent mistakes.
- "levels": CEFR with half steps (A2, A2+, B1, B1+, B2, B2+, C1) for grammar, vocabulary, fluency, coherence of this answer. Fluency: about 120-150 words per minute with few long pauses is fluent.
- "reply": your next line in role.

${SEVERITY}

${TOPICS}`;
}

const CORRECTION = {
  type: 'object',
  additionalProperties: false,
  required: ['original', 'fixed', 'why', 'topic', 'category', 'severity', 'sentence'],
  properties: {
    original: { type: 'string' },
    fixed: { type: 'string' },
    why: { type: 'string' },
    topic: { type: 'string' },
    category: { type: 'string', enum: ['grammar', 'vocabulary', 'word_order'] },
    severity: { type: 'string', enum: ['major', 'notable', 'minor'] },
    sentence: { type: 'integer' },
  },
};
const LEVELS = {
  type: 'object',
  additionalProperties: false,
  required: ['grammar', 'vocabulary', 'fluency', 'coherence'],
  properties: { grammar: { type: 'string' }, vocabulary: { type: 'string' }, fluency: { type: 'string' }, coherence: { type: 'string' } },
};
const STRINGS = { type: 'array', items: { type: 'string' } };

export const SCHEMAS = {
  start: { type: 'object', additionalProperties: false, required: ['legend', 'reply'], properties: { legend: { type: 'string' }, reply: { type: 'string' } } },
  hint: {
    type: 'object',
    additionalProperties: false,
    required: ['tell', 'ask', 'start'],
    properties: { tell: STRINGS, ask: STRINGS, start: { type: 'string' } },
  },
  answer: {
    type: 'object',
    additionalProperties: false,
    required: ['marked', 'corrections', 'sentences', 'used_topics', 'used_words', 'offer_retell', 'levels', 'reply'],
    properties: {
      marked: { type: 'string' },
      corrections: { type: 'array', items: CORRECTION },
      sentences: { type: 'integer' },
      used_topics: STRINGS,
      used_words: STRINGS,
      offer_retell: { type: 'boolean' },
      levels: LEVELS,
      reply: { type: 'string' },
    },
  },
  retell: {
    type: 'object',
    additionalProperties: false,
    required: ['marked', 'corrections', 'sentences', 'used_topics', 'better', 'still', 'reply'],
    properties: {
      marked: { type: 'string' },
      corrections: { type: 'array', items: CORRECTION },
      sentences: { type: 'integer' },
      used_topics: STRINGS,
      better: { type: 'string' },
      still: { type: 'string' },
      reply: { type: 'string' },
    },
  },
};

export function turnTask(b) {
  const t = String(b.transcript || '').slice(0, 6000);
  const m = b.metrics || {};
  const metrics = `Metrics: ${Number(m.seconds) || 0} s of speech, ${Number(m.wpm) || 0} words per minute, ${Number(m.pauses) || 0} pauses longer than 1 s.`;
  switch (b.kind) {
    case 'start':
      return b.legend
        ? `Invent a concrete, realistic backstory for this conversation, so Alina knows what to talk about without inventing it herself. "legend": 2-3 short lines in simple Russian, addressed to her ("Ты дизайнер в B2B-сервисе. Сделала новый экран прав доступа для админов. Mike хочет понять, какую проблему клиентов он решает."): who she is, what product or screen or situation, what the colleague wants. Then "reply": in role, one short natural greeting plus your first question, consistent with the legend.`
        : 'Start the conversation in role: one short natural greeting plus your first question about her material. Return it as "reply" and an empty "legend".';
    case 'hint':
      return `Alina pressed "Hint" because she does not know what to say to your last line. Out of role, help her get started, consistent with the backstory and the conversation so far:
- "tell": 2-3 short ideas in simple Russian of what she could talk about, concrete to this situation (e.g. "что админы раньше выдавали права вручную и ошибались").
- "ask": 0-1 counter-question she could ask you back, in Russian, if that fits (e.g. "уточни, какие роли он имеет в виду"); empty array if it does not fit.
- "start": the beginning of a possible first English sentence (e.g. "The main problem we were solving was..."), not a full answer.`;
    case 'retell':
      return `Alina retold her previous answer, trying to use the corrections. Her retelling:\n"""${t}"""\n${metrics}\n\n${coachRules()}\n\nAlso: "better" = in short Russian, what improved compared with her first version; "still" = in short Russian, what is still wrong (empty string if nothing). Then "reply" continues the conversation in role.`;
    default:
      return `Her answer:\n"""${t}"""\n${metrics}\n\n${coachRules()}`;
  }
}

// ---------- Summary ----------
export function summaryPrompt() {
  return `${LEARNER}

You write the end-of-conversation summary for her app. You receive the whole conversation with the corrections that were already made. Return:
- "topics": for each grammar/vocabulary topic that had mistakes, the topic name exactly as given and "rule": the rule in 1-2 short simple Russian sentences with a tiny example.
- "words": 2-8 useful words or phrases from this conversation worth learning: either a better word instead of what she said ("instead" = her word) or a word she was missing (she said it in Russian or went around it; "instead" = ""). "ru" = short conversational Russian translation. Skip basic A2 words. Phrases in dictionary form ("flesh out sth", "circle back").
- "phrases": 3 ready-to-use English phrases for this situation, half a step above her level.
- "levels": CEFR with half steps (A2 ... C1) for grammar, vocabulary, fluency, coherence over the whole conversation.`;
}

export const SUMMARY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['topics', 'words', 'phrases', 'levels'],
  properties: {
    topics: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['topic', 'rule'], properties: { topic: { type: 'string' }, rule: { type: 'string' } } },
    },
    words: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['en', 'ru', 'instead'],
        properties: { en: { type: 'string' }, ru: { type: 'string' }, instead: { type: 'string' } },
      },
    },
    phrases: STRINGS,
    levels: LEVELS,
  },
};
