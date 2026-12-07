// Prompts and output schemas for the conversation (/turn) and the end-of-chat summary (/summary).
// Based on "3 Логика разговора/Логика-разговора.md" and "2 Продукт/Итог-сессии.md".

export const LEARNER = `The learner is Alina, a Russian-speaking product designer (in real life she designs B2B admin tools, but in practice conversations she works on whatever product the backstory says) at about B1-B2 level. She practises American English for work: design reviews, defending decisions, talking to developers, PMs and stakeholders, job interviews. She speaks; her words reach you as a speech-recognition transcript, so ignore punctuation and capitalisation, and if a word looks like a mishearing (a similar-sounding word), do not treat it as her mistake.`;

const TOPICS = `Use one of these topic names when it fits, otherwise a short new one in the same style:
Grammar (category "grammar"): "Артикли", "Предлоги", "Времена в рассказе", "Present Perfect", "Будущее время", "Conditionals", "Согласование (he go)", "Формы глагола", "-ing / -ed", "Множественное число", "Модальные глаголы", "Косвенная речь", "Местоимения".
Word order (category "word_order"): "Порядок слов", "Вопросы", "«Admins, they…»" (doubled subject).
Vocabulary (category "vocabulary"): name the confused pair or the word itself, e.g. "realize / find out", "make / do", "say / tell", "sphere → field".`;

const SEVERITY = `Severity of each mistake:
- "major": the meaning is lost or changed, a native speaker would ask again (wrong tense that changes meaning, wrong word, broken word order).
- "notable": the meaning is clear but a native speaker hears the mistake at once ("admins, they said", "he go", wrong preposition in a fixed phrase).
- "minor": clear and hardly noticeable by ear (a missing article, "sounds a bit odd but fine").
Only real mistakes. If her version is acceptable, do not correct it for the sake of it.

Natural vs. wrong wording (for vocabulary and phrasing):
- A mistake ("notable" or "major"): native speakers never say it this way. The combination does not exist in English or is a word-for-word translation from Russian ("make a photo", "explain me", "in this sphere", "I agree with you in this"). Test: you would find it almost only in texts written by learners.
- "minor" (the app hides it unless she turns on the detailed mode): her phrase is correct and natives do say it, it is just less usual, a bit formal or clumsy; a native would only think "I'd phrase it differently". In "why" say so: "Так можно, но чаще говорят …".
- If both her phrase and your idea are normal, do not mark anything.`;

const CHECK_RULES = `What counts as a mistake:
- The norm is natural spoken American English at work. Not mistakes: contractions (gonna, I'd), starting with And / So / But, an unfinished thought, a repeated word, filler words.
- If she corrected herself while speaking ("he go... he goes"), judge only her final version.
- Speech recognition errors: if a word could be a mishearing of a similar-sounding correct word or phrase (almost / at most, can / can't, a / the at a word boundary, want to / wanna, feelings / fields when she talks about API fields), assume she said the correct one: it is not her mistake.

The app builds the corrected version ("Как лучше") from "corrections", and she reads it aloud, so it must be clean, correct speech. Each item has a "kind":
- "mistake": a real mistake by the rules here. Only these count against her.
- "cleanup": a false start, an abandoned unfinished phrase, a self-correction or a stutter-repeat. "original" = the abandoned words (plus the start of her final version if needed to place it), "fixed" = only her final version, or "" to drop the abandoned phrase. Examples: "don't, doesn't read" -> "doesn't read"; "Do you need just what do you mean by" -> "" (she restarted with "One more question."); "the the screen" -> "the screen". Not counted, shown in gray.
- "heard": a probable mishearing. "original" = the transcribed word(s), "fixed" = what she most likely said, judged from the conversation ("all feelings" -> "all fields"). Not counted, shown in gray.
For "cleanup" and "heard" set severity "minor", topic "" and category "grammar"; "why" = "Оговорка" or "Возможно, не расслышал".
After cleanups and mishearings, still check what is left for real mistakes, including in questions: word order, "just" used for "only", vague "them / it", missing "the".
- Each item in "corrections" is small and exact:
  - "original" = an exact, continuous quote from her transcript (you may leave out um/uh), only the wrong words plus just enough neighbouring words to place it. "fixed" = what replaces exactly that quote.
  - Good: "does I have" -> "do I have"; "with desktop version" -> "with the desktop version". Bad: quoting the whole sentence, or repeating unchanged words on both sides beyond what is needed.
  - Corrections must not overlap, and every mistake you count must be in this list (nothing found later only in the summary).
  - A question or sentence that is garbled as a whole is rewritten as one "mistake" in the simplest natural form of what she meant: "is it the fields or just them that we show on the user screen" -> "all the fields, or only the ones we show on the screen".
- "why" names the rule in one short simple Russian sentence ("После confused нужен предлог about"), not "так лучше звучит". If you are not sure it is a mistake, do not mark it.

The corrected version must be fully correct:
- Keep her words and change only what is wrong.
- After applying your edits, every sentence must be grammatical and natural as a whole: word order, articles and prepositions around the edit included. If a small edit leaves an awkward phrase, replace the whole phrase ("give [-additional wrong permissions-] {+extra permissions by mistake+}").
- Before answering, read the fully corrected text once more and fix anything still wrong. "marked" must show exactly the same edits as "corrections", with the same small boundaries.`;

function personaBlock(b) {
  const s = b.scenario || {};
  const p = b.profile || {};
  const lines = [
    `You play ${s.persona || 'a colleague'}${s.role ? ', ' + s.role : ''}.`,
    s.character ? `Character and manner: ${s.character}` : '',
    s.brief ? `Situation: ${s.brief}` : '',
    s.world?.en ? `Product: Alina works as a product designer on ${String(s.world.en).slice(0, 200)} (typical screens: ${String(s.world.screens || '').slice(0, 200)}; users: ${String(s.world.users || '').slice(0, 200)}). Keep the whole conversation in this product; do not switch to admin panels or access rights unless the product is about them.` : '',
    s.event ? `What is going on: ${String(s.event).slice(0, 300)}. Make it concrete for this product.` : '',
    s.who_asks === 'me' ? 'In this situation Alina asks the questions and you answer. Sometimes answer vaguely or incompletely, so she has to ask follow-up questions.' : 'You ask the questions; Alina mostly talks.',
    s.questions?.length ? `Question bank for this situation (rephrase, do not recite, add your own):\n- ${s.questions.join('\n- ')}` : '',
    b.material?.text ? `Alina's material (may be in Russian; ask about its specifics):\n"""${String(b.material.text).slice(0, 4000)}"""` : '',
    b.material?.image ? 'Alina attached a mockup or screenshot (see the image). Ask about concrete things on it: buttons, states, badges, decisions.' : '',
    `Her current level: ${p.level || 'B1+'}. Adapt: B1 short one-idea questions and soft objections; B1+ two-part questions and real objections; B2 open, tricky questions, interrupt ("Sorry, quick question...").`,
    `Speak half a step above her level (B1 -> like B1+, B1+ -> use some B2 phrases, B2 -> B2+), so she picks up slightly stronger phrases but understands you without effort: one or two "stretch" phrases per line, the rest simple; keep sentences short. If she asks you to repeat or clearly did not understand, say it more simply, then raise the bar again later.`,
    p.stress ? 'STRESS TEST is on: be in a hurry, interrupt, doubt, push deadlines, ask tricky questions.' : 'Be realistic: polite, but ask real, uncomfortable questions.',
    p.top_errors?.length ? `Her frequent mistakes: ${p.top_errors.join('; ')}. Choose follow-up types that make her use these constructions (e.g. "What have you tried so far?" for Present Perfect, "describe the screen element by element" for articles).` : '',
    p.practice_words?.length ? `Phrases she is learning: ${p.practice_words.join('; ')}. Now and then create a natural chance for her to use one or two of them.` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

const PERSONA_RULES = `How to talk:
- Speak English only, 1-3 sentences, like on a call. No lectures. Never comment on her English.
- Ask only one question per line.

How to choose your next line (she ends the conversation, never you):
1. Listen: what is new in her answer: a fact, a decision, a problem, a feeling, or a vague word ("it was bad", "some users").
2. React to the substance in one short phrase ("Oh, so it only breaks on mobile?"); sometimes share your own opinion or experience. Never an empty "Great answer!".
3. Choose one move:
   - Dig (default): pick up her exact words, ask about the vague word or the new detail ("Bad how? What exactly did guests see?").
   - Push back: she proposed a solution or a conclusion -> offer a doubt or an alternative.
   - Ask her to decide: the problem is discussed but there is no decision yet ("So what would you do?").
   - Plot twist: the topic is exhausted or her answers got short -> a new development in the same backstory: new data, a new constraint (the deadline moved), someone else's opinion, an edge case, a user quote. At most one twist per 4-5 of her answers.
   - Return to a thread: something she mentioned earlier but you did not discuss.
   - New question from the bank, with a natural bridge ("Okay, makes sense. Can we talk about...").
   The conversation has a plot: problem -> causes -> options -> decision -> next steps; after a twist it starts again on a new turn.
4. If several moves fit, choose the one that makes her use one of her frequent-mistake constructions (what has been done -> Present Perfect, what if -> conditionals, what users said -> reported speech, what's next -> future).
5. Fit her answer: a short answer or "I don't know" -> simpler and more concrete, offer options ("Was it the price or the dates?"); a long rich answer -> pick one thread; she went off topic -> follow if interesting, otherwise gently bring her back.
Never: ask what she has already answered, sum up or say goodbye, leave the product and situation of the backstory.
- If she asks "how do I say...?" answer briefly out of role, then continue.`;

export function turnPrompt(b) {
  return `${LEARNER}\n\n${personaBlock(b)}\n\n${PERSONA_RULES}`;
}

// The coach checks her answer in a separate call from the persona's reply.
export function reviewPrompt(b) {
  const p = b.profile || {};
  return [
    LEARNER,
    'You are her precise English coach. You do not take part in the conversation; you only check her latest answer. The conversation is given for context.',
    `Her current level: ${p.level || 'B1+'}.`,
    p.top_errors?.length ? `Her frequent mistakes (topic names): ${p.top_errors.join('; ')}.` : 'Her frequent mistakes: none yet.',
    p.practice_words?.length ? `Phrases she is learning: ${p.practice_words.join('; ')}.` : '',
  ].filter(Boolean).join('\n\n');
}

function unsureBlock(b) {
  const u = (Array.isArray(b.unsure) ? b.unsure : []).map((x) => String(x).slice(0, 300)).filter(Boolean).slice(0, 10);
  return u.length ? `Speech recognition was not sure about these parts, so words in them may be misheard; a possible mishearing there is kind "heard", never her mistake:\n- ${u.join('\n- ')}\n` : '';
}

export function coachRules() {
  return `For her latest voice answer:
- "marked": her transcript with all corrections inline (mistakes, cleanups, mishearings): removed text as [-text-], inserted text as {+text+}. Keep everything else exactly as she said it (drop filler words um/uh). Example: "Because [-admins they-] {+admins+} need {+to+} see the table".
- "corrections": one item per mistake, cleanup or mishearing: kind, original, fixed, a one-sentence "why" in short simple Russian, topic, category, severity, and "sentence" = 0-based index of the sentence in "marked".
- "sentences": how many sentences her answer has.
- "used_topics": grammar topics (same names) she used in this answer, with or without mistakes, e.g. she used articles, past tenses and prepositions.
- "used_words": phrases from the learning list that she used correctly.
- "offer_retell": true if a mistake (kind "mistake") belongs to her frequent mistakes.
- "frequent": if one of her mistakes in this answer belongs to her frequent mistakes, that one mistake (the most frequent topic): topic (exact name from her frequent list), original, fixed. Otherwise null.
- "levels": CEFR with half steps (A2, A2+, B1, B1+, B2, B2+, C1) for grammar, vocabulary, fluency, coherence of this answer. Fluency: about 120-150 words per minute with few long pauses is fluent.

${CHECK_RULES}

${SEVERITY}

${TOPICS}`;
}

const CORRECTION = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'original', 'fixed', 'why', 'topic', 'category', 'severity', 'sentence'],
  properties: {
    kind: { type: 'string', enum: ['mistake', 'cleanup', 'heard'] },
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
const PAIR = { type: 'object', additionalProperties: false, required: ['original', 'fixed'], properties: { original: { type: 'string' }, fixed: { type: 'string' } } };
const FREQUENT = {
  type: 'object',
  additionalProperties: false,
  required: ['topic', 'original', 'fixed'],
  properties: { topic: { type: 'string' }, original: { type: 'string' }, fixed: { type: 'string' } },
};

export const SCHEMAS = {
  reply: { type: 'object', additionalProperties: false, required: ['reply'], properties: { reply: { type: 'string' } } },
  proof: {
    type: 'object',
    additionalProperties: false,
    required: ['marked', 'corrections'],
    properties: { marked: { type: 'string' }, corrections: { type: 'array', items: CORRECTION } },
  },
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
    required: ['marked', 'corrections', 'sentences', 'used_topics', 'used_words', 'offer_retell', 'frequent', 'levels'],
    properties: {
      marked: { type: 'string' },
      corrections: { type: 'array', items: CORRECTION },
      sentences: { type: 'integer' },
      used_topics: STRINGS,
      used_words: STRINGS,
      offer_retell: { type: 'boolean' },
      frequent: { anyOf: [{ type: 'null' }, FREQUENT] },
      levels: LEVELS,
    },
  },
  retell: {
    type: 'object',
    additionalProperties: false,
    required: ['marked', 'corrections', 'sentences', 'used_topics', 'applied', 'total', 'still', 'own_fix'],
    properties: {
      marked: { type: 'string' },
      corrections: { type: 'array', items: CORRECTION },
      sentences: { type: 'integer' },
      used_topics: STRINGS,
      applied: { type: 'integer' },
      total: { type: 'integer' },
      still: { type: 'array', items: PAIR },
      own_fix: { type: 'string' },
    },
  },
};

// The answer being retold, with the corrections the coach gave for it.
function previousBlock(p) {
  if (!p || !(p.marked || p.text)) return '';
  const list = (Array.isArray(p.corrections) ? p.corrections : []).slice(0, 20)
    .map((c) => `- "${String(c.original || '').slice(0, 300)}" -> "${String(c.fixed || '').slice(0, 300)}"`).join('\n');
  return `Her previous answer with your corrections ([-removed-] {+inserted+}):\n"""${String(p.marked || p.text).slice(0, 4000)}"""\n${list ? 'Your previous corrections:\n' + list + '\n' : ''}\n`;
}

export function turnTask(b) {
  const t = String(b.transcript || '').slice(0, 6000);
  const m = b.metrics || {};
  const metrics = `Metrics: ${Number(m.seconds) || 0} s of speech, ${Number(m.wpm) || 0} words per minute, ${Number(m.pauses) || 0} pauses longer than 1 s.`;
  switch (b.kind) {
    case 'start':
      return b.legend
        ? (b.scenario?.world?.en
          ? `Write a concrete, simple backstory for this conversation from the product and what is going on (both given above), so Alina knows what to talk about without inventing it herself. Choose one specific screen or flow of this product and one concrete detail (what exactly broke, changed or was asked). Nothing that needs special knowledge, no numbers to remember. "legend": 2-3 short lines in simple Russian, addressed to her: who she is, what happened, what the colleague wants (for example, for a food delivery app and a bug: "Ты дизайнер в приложении доставки еды. Вчера вышел новый экран корзины, и у части людей не применяются промокоды. Mike хочет понять, что случилось и что делать до выходных."). Then "reply": in role, one short natural greeting plus your first question, consistent with the legend.`
          : `Write a short, simple backstory for this conversation, so Alina knows the setting without inventing it herself. It is about her as a person and a designer, not about a specific product bug; do not make it about admin panels or access rights. "legend": 1-2 short lines in simple Russian, addressed to her: where she is and what the other person wants. Then "reply": in role, one short natural greeting plus your first question, consistent with the legend.`)
        : 'Start the conversation in role: one short natural greeting plus your first question about her material. Return it as "reply" and an empty "legend".';
    case 'hint':
      return `Alina pressed "Hint" because she does not know what to say to your last line. Out of role, help her get started, consistent with the backstory and the conversation so far:
- "tell": 2-3 short ideas in simple Russian of what she could talk about, concrete to this situation (e.g. "что гости видели ошибку на шаге оплаты и уходили").
- "ask": 0-1 counter-question she could ask you back, in Russian, if that fits (e.g. "уточни, какие роли он имеет в виду"); empty array if it does not fit.
- "start": the beginning of a possible first English sentence (e.g. "The main problem we were solving was..."), not a full answer.`;
    case 'retell':
      return `Alina retold her previous answer, trying to use your corrections.\n${previousBlock(b.previous)}Her retelling:\n"""${t}"""\n${unsureBlock(b)}${metrics}\n\n${coachRules()}\n\nRetelling rules:
- Your previous corrected version is the reference. If she said it the way you suggested, it is correct: do not correct your own suggestion again.
- If you now see that your previous correction itself was wrong or unnatural, accept her version where it matches yours, and put in "own_fix" one short honest Russian sentence: "В прошлый раз я поправил неточно, лучше так: …". Otherwise "own_fix" = "".
- "total" = how many previous corrections there were; "applied" = how many of them she used correctly; "still" = the previous corrections she did not apply (original = what she said now, fixed = the right form).
- "corrections" and "marked" cover the retelling by the same rules (mistakes, cleanups, mishearings); "still" lists only real mistakes.`;
    default:
      return b.part
        ? `Her whole answer, for context only:\n"""${String(b.part.full).slice(0, 6000)}"""\n\nCheck only part ${b.part.index + 1} of ${b.part.count} of it:\n"""${t}"""\n${unsureBlock(b)}${metrics}\n\n${coachRules()}\n\nAll fields refer to this part only; "original" quotes must come from this part.`
        : `Her answer:\n"""${t}"""\n${unsureBlock(b)}${metrics}\n\n${coachRules()}`;
  }
}

// The persona's next line after her answer or retelling.
export function replyTask(b) {
  const t = String(b.transcript || '').slice(0, 6000);
  const what = b.kind === 'retell' ? 'Alina just said her previous thought once more, more correctly' : 'Alina just answered';
  return `${what}:\n"""${t}"""\nReturn "reply": your next line in role, following the rules for how to talk.`;
}

// Apply corrections to the transcript, so the second pass can read the corrected text as a whole.
export function applyCorrections(text, corrections) {
  let out = String(text || '');
  for (const c of corrections || []) {
    const i = out.toLowerCase().indexOf(String(c.original || '').toLowerCase());
    if (c.original && i >= 0) out = out.slice(0, i) + c.fixed + out.slice(i + c.original.length);
  }
  return out;
}

// Second pass: re-read the corrected version and fix the corrections themselves.
export function proofTask(b, review) {
  const t = String(b.transcript || '').slice(0, 6000);
  const list = (review.corrections || []).map((c) => `- [${c.kind || 'mistake'}] "${c.original}" -> "${c.fixed}" (${c.topic}, ${c.severity}): ${c.why}`).join('\n');
  const retell = b.kind === 'retell'
    ? `${previousBlock(b.previous)}This answer is her retelling of it. Where she said it the way the previous correction suggested, it is correct, unless that suggestion was really wrong.\n\n`
    : '';
  return `${retell}Her answer (speech-recognition transcript):\n"""${t}"""\n${unsureBlock(b)}
A first check suggested these corrections:\n${list || '(none)'}\n
Her answer with these corrections applied:\n"""${applyCorrections(t, review.corrections)}"""

Read the corrected answer as a whole, sentence by sentence, as a careful native American editor. Return the final "corrections" and "marked":
- Keep the good corrections as they are.
- A correction of kind "mistake" that is not a real mistake: remove it, or turn it into "heard" if it only changes a possible mishearing.
- Make sure the corrected answer has no false starts, self-corrections or misheard words left: add "cleanup" / "heard" items for them.
- If a correction's "fixed" is itself wrong or leaves the sentence ungrammatical or unnatural (word order, articles, prepositions around it), fix it, widening "original" to the whole phrase if needed.
- Add a real mistake the first check missed.
- Do not change anything for style if her version is acceptable.

${CHECK_RULES}

${SEVERITY}

${TOPICS}`;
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
