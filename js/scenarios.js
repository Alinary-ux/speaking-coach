// Personas and situations from "3 Логика разговора/Библиотека-сценариев.md".
// Only the chosen situation and persona are sent to the server, to keep requests small.

export const PERSONAS = {
  Mike: { role: 'Product Manager', ru: 'PM', character: 'Friendly, always in a hurry, thinks about deadlines, scope and metrics. "Okay, but what\'s the MVP here?"' },
  Priya: { role: 'Head of Design', ru: 'Head of Design', character: 'Calm and attentive, digs into "why" and the process, likes alternatives.' },
  Dan: { role: 'Backend developer', ru: 'бэкенд', character: 'A pragmatic man of few words, short answers, often "it depends".' },
  Sofia: { role: 'Frontend developer', ru: 'фронтенд', character: 'Meticulous about states, spacing and components, asks many small questions.' },
  Rachel: { role: 'Head of Operations, business stakeholder', ru: 'бизнес', character: 'Not a designer, wants clear value and money, speaks plainly.' },
  Tom: { role: 'Admin panel operator (a user)', ru: 'оператор', character: 'Talkative, goes into details and complaints, does not always answer the question.' },
  Laura: { role: 'Recruiter', ru: 'рекрутер', character: 'Warm and fast, asks standard screening questions.' },
  James: { role: 'Hiring manager, Design Director', ru: 'Design Director', character: 'Thoughtful, evaluates thinking and business impact.' },
  Alex: { role: 'Designer colleague from another country', ru: 'дизайнер', character: 'Cheerful, loves small talk, shares his own stories.' },
  Nina: { role: 'Her manager', ru: 'руководитель', character: 'Supportive, talks about growth and priorities.' },
};

// The 8 situations on the "Ситуация" screen, then extra ones that "Удиви меня" can pick.
export const SCENARIOS = [
  { id: 'interview', ru: 'Собеседование', title: 'Interview', persona: 'Laura', who_asks: 'them', trains: ['Present Perfect', 'Времена в рассказе'],
    brief: 'A screening call for a product designer role.',
    questions: ['Tell me about yourself.', 'Why are you looking for a new role?', 'What kind of products have you worked on?', 'Are you open to remote work or relocation?', 'What are your salary expectations?', 'When could you start?'] },
  { id: 'review', ru: 'Защита дизайна', title: 'Design review', persona: 'Mike', who_asks: 'them', trains: ['Conditionals', 'Артикли'],
    brief: 'A design review: Alina defends her design decisions.',
    questions: ['What problem does this solve?', 'Why did you choose this layout?', 'Why not just use a modal or the existing component?', 'What happens when there is no data, too much data or an error?', 'Do we have research or numbers that support this?', "What's the MVP here, and what can wait?", 'Does this work for all user roles?'] },
  { id: 'backend', ru: 'Бэкенд-разработчик', title: 'Backend', persona: 'Dan', who_asks: 'me', trains: ['Вопросы', 'Порядок слов'],
    brief: 'Alina asks the backend developer about data and API for her feature. Dan answers briefly, sometimes vaguely.',
    questions: ['Which fields does the API return?', 'Is filtering and sorting done on the server?', 'How does pagination work?', 'What errors can come back?', 'Which roles can see or edit this?', 'What can we do in this sprint?'] },
  { id: 'handoff', ru: 'Фронтенд и хэндофф', title: 'Handoff', persona: 'Sofia', who_asks: 'them', trains: ['Артикли', 'Предлоги'],
    brief: 'Handoff of a design to the frontend developer.',
    questions: ['Can you walk me through the specs?', 'Where are all the states: hover, disabled, error?', 'Which components already exist in the library?', 'How should this behave on smaller screens?', 'Is this animation required for release?'] },
  { id: 'planning', ru: 'Планирование с PM', title: 'Planning', persona: 'Mike', who_asks: 'them', trains: ['Будущее время'],
    brief: 'Sprint planning with the PM: deadlines, scope, agreements.',
    questions: ['When can you have the first draft?', 'What do you need from me to start?', 'Can we cut scope to meet the deadline?', 'Which problem should we solve first?', 'The client wants it by Friday. Is that realistic?'] },
  { id: 'standup', ru: 'Стендап', sub: '2–3 минуты', title: 'Stand-up', persona: 'Nina', who_asks: 'them', trains: ['Времена в рассказе', 'Present Perfect'],
    brief: 'A short daily stand-up, 2-3 minutes.',
    questions: ['What did you work on yesterday?', "What's next today?", 'Any blockers?', 'When will it be ready for review?', 'Have you synced with the developers yet?'] },
  { id: 'user', ru: 'Интервью с пользователем', title: 'User interview', persona: 'Tom', who_asks: 'me', trains: ['Вопросы'],
    brief: 'Alina interviews an admin panel operator. Tom wanders into complaints; she brings him back. Open questions are good, leading ones are not.',
    questions: ['Can you show me how you usually do this?', 'What happened next?', 'Why is that important to you?'] },
  { id: 'smalltalk', ru: 'Small talk', title: 'Small talk', persona: 'Alex', who_asks: 'them', trains: ['Времена в рассказе'],
    brief: 'Small talk at the start of a call.',
    questions: ["How's your week going?", 'Any plans for the weekend?', "How's the weather in Tbilisi?", 'How did you end up in Tbilisi?', 'How did you get into design?'] },
  // Extra situations for "Удиви меня"
  { id: 'blind', extra: true, ru: 'Описать макет без экрана', title: 'No screen', persona: 'Alex', who_asks: 'them', trains: ['Артикли', 'Предлоги'],
    brief: "Alex can't see her screen and asks her to describe the interface in words.",
    questions: ["I can't see your screen right now. Can you describe what's on it?", "What's the first thing the user notices?", 'How many steps does it take to finish the task?'] },
  { id: 'changes', extra: true, ru: 'Что изменилось', title: "What's changed", persona: 'Sofia', who_asks: 'them', trains: ['Present Perfect', 'Времена в рассказе'],
    brief: 'What has changed since the last version of the design.',
    questions: ['What have you changed since last week?', 'Why did you remove the sidebar?', 'Have you tested the new version with anyone?'] },
  { id: 'pushback', extra: true, ru: 'Сказать «нет»', title: 'Push back', persona: 'Rachel', who_asks: 'them', trains: ['Модальные глаголы', 'Conditionals'],
    brief: 'Rachel asks for things that do not fit; Alina pushes back politely and offers alternatives.',
    questions: ['We need to add three more filters before Friday. Can you do it?', 'Can you just copy what our competitor does?', "Let's skip the research this time."] },
  { id: 'research', extra: true, ru: 'Итоги исследования', title: 'Research results', persona: 'Mike', who_asks: 'them', trains: ['Косвенная речь'],
    brief: 'Alina presents user research results.',
    questions: ['What did users tell you?', 'What surprised you the most?', 'How many people did you talk to? Is that enough?', 'So what should we do differently?'] },
  { id: 'portfolio', extra: true, ru: 'Портфолио-интервью', title: 'Portfolio', persona: 'James', who_asks: 'them', trains: ['Времена в рассказе', 'Present Perfect'],
    brief: 'Portfolio interview for a senior product designer role.',
    questions: ["Walk me through a project you're proud of.", 'What was your role, and who else was involved?', 'How did you measure success?', 'What would you do differently now?'] },
  { id: 'behavioral', extra: true, ru: 'Поведенческое интервью', title: 'Behavioral', persona: 'James', who_asks: 'them', trains: ['Времена в рассказе', 'Conditionals'],
    brief: 'Behavioral interview: stories as situation, action, result.',
    questions: ['Tell me about a disagreement with a PM or engineer.', "How do you handle feedback you don't agree with?", 'Tell me about a project that failed.', 'How do you prioritize when everything is urgent?'] },
  { id: 'opinions', extra: true, ru: 'Разговор о профессии', title: 'Design talk', persona: 'Priya', who_asks: 'them', trains: ['Conditionals', 'Модальные глаголы'],
    brief: 'A free discussion about the design profession, opinions.',
    questions: ['Do you think AI will change how designers work?', "What's harder to design: a B2B admin tool or a consumer app?", "What's a product with great UX that you use every day?"] },
];

export const MATERIAL_SCENARIO = { id: 'material', ru: 'Мой материал', title: 'My design', persona: 'Priya', who_asks: 'them', trains: ['Артикли', 'Предлоги'],
  brief: 'Alina presents her own design or material. Follow a real presentation: context and task, who the user is, walk through the flow, key decisions, alternatives, edge cases, what is next.',
  questions: ['What are we looking at?', 'What problem were you solving?', "Who's going to use this screen?", 'Can you walk me through it from the start?', 'Why a table and not cards?', 'What other options did you try?', "What if there's no data? An error? Two hundred rows?", "What's still open?"] };

export function meetingScenario(text) {
  return { id: 'meeting', ru: 'Подготовка к встрече', title: 'Meeting prep', persona: 'Mike', who_asks: 'them', trains: [],
    brief: `Rehearsal of a real upcoming meeting. Alina's description (may be in Russian): "${text}". Pick the most fitting colleague role for this meeting and play it; stay in that role.`,
    questions: [] };
}

export const byId = (id) => SCENARIOS.find((s) => s.id === id) || (id === 'material' ? MATERIAL_SCENARIO : null);

// "Удиви меня": a situation that trains a frequent mistake, else the one practised least recently.
export function surprise(topTopics, lastUsed) {
  const pool = SCENARIOS.filter((s) => s.trains.some((t) => topTopics.includes(t)));
  const list = pool.length ? pool : SCENARIOS;
  return [...list].sort((a, b) => (lastUsed[a.id] || 0) - (lastUsed[b.id] || 0) || Math.random() - 0.5)[0];
}

export function personaLabel(s) {
  const p = PERSONAS[s.persona];
  return `${s.persona} · ${p ? p.ru : ''}`.trim();
}
