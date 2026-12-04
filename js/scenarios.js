// Personas and situations from "3 Логика разговора/Библиотека-сценариев.md".
// Only the chosen situation and persona are sent to the server, to keep requests small.

export const PERSONAS = {
  Mike: { role: 'Product Manager', ru: 'PM', character: 'Friendly, always in a hurry, thinks about deadlines, scope and metrics. "Okay, but what\'s the MVP here?"' },
  Priya: { role: 'Head of Design', ru: 'Head of Design', character: 'Calm and attentive, digs into "why" and the process, likes alternatives.' },
  Dan: { role: 'Backend developer', ru: 'бэкенд', character: 'A pragmatic man of few words, short answers, often "it depends".' },
  Sofia: { role: 'Frontend developer', ru: 'фронтенд', character: 'Meticulous about states, spacing and components, asks many small questions.' },
  Rachel: { role: 'Head of Operations, business stakeholder', ru: 'бизнес', character: 'Not a designer, wants clear value and money, speaks plainly.' },
  Tom: { role: 'A user of the product', ru: 'пользователь', character: 'Talkative, goes into details and complaints, does not always answer the question.' },
  Laura: { role: 'Recruiter', ru: 'рекрутер', character: 'Warm and fast, asks standard screening questions.' },
  James: { role: 'Hiring manager, Design Director', ru: 'Design Director', character: 'Thoughtful, evaluates thinking and business impact.' },
  Alex: { role: 'Designer colleague from another country', ru: 'дизайнер', character: 'Cheerful, loves small talk, shares his own stories.' },
  Nina: { role: 'Her manager', ru: 'руководитель', character: 'Supportive, talks about growth and priorities.' },
};

// The 8 situations on the "Ситуация" screen, then extra ones that "Удиви меня" can pick.
export const SCENARIOS = [
  { id: 'interview', noWorld: true, ru: 'Собеседование', title: 'Interview', persona: 'Laura', who_asks: 'them', trains: ['Present Perfect', 'Времена в рассказе'],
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
    brief: 'Alina interviews a user of the product. Tom wanders into complaints; she brings him back. Open questions are good, leading ones are not.',
    questions: ['Can you show me how you usually do this?', 'What happened next?', 'Why is that important to you?'] },
  { id: 'smalltalk', noWorld: true, ru: 'Small talk', title: 'Small talk', persona: 'Alex', who_asks: 'them', trains: ['Времена в рассказе'],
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
  { id: 'portfolio', noWorld: true, extra: true, ru: 'Портфолио-интервью', title: 'Portfolio', persona: 'James', who_asks: 'them', trains: ['Времена в рассказе', 'Present Perfect'],
    brief: 'Portfolio interview for a senior product designer role.',
    questions: ["Walk me through a project you're proud of.", 'What was your role, and who else was involved?', 'How did you measure success?', 'What would you do differently now?'] },
  { id: 'behavioral', noWorld: true, extra: true, ru: 'Поведенческое интервью', title: 'Behavioral', persona: 'James', who_asks: 'them', trains: ['Времена в рассказе', 'Conditionals'],
    brief: 'Behavioral interview: stories as situation, action, result.',
    questions: ['Tell me about a disagreement with a PM or engineer.', "How do you handle feedback you don't agree with?", 'Tell me about a project that failed.', 'How do you prioritize when everything is urgent?'] },
  { id: 'opinions', noWorld: true, extra: true, ru: 'Разговор о профессии', title: 'Design talk', persona: 'Priya', who_asks: 'them', trains: ['Conditionals', 'Модальные глаголы'],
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

// "Как-собираются-сценарии.md": a conversation = situation × world × event.
// The app picks the world and the event, so the model does not fall back to the same admin-panel story.
export const WORLDS = [
  // Light: consumer products she knows as a user.
  { id: 'rental', light: true, en: 'an apartment rental app, like Airbnb', screens: 'search, listing page, booking, payment, reviews', users: 'guests and hosts' },
  { id: 'food', light: true, en: 'a food delivery app', screens: 'restaurant menu, cart, order status, courier tracking', users: 'customers and couriers' },
  { id: 'taxi', light: true, en: 'a ride-hailing (taxi) app', screens: 'map, ride options, waiting for the car, tips', users: 'riders and drivers' },
  { id: 'bank', light: true, en: 'a mobile banking app', screens: 'transfers, transaction history, cards, cashback', users: 'customers' },
  { id: 'music', light: true, en: 'a music streaming app', screens: 'playlists, recommendations, subscription', users: 'listeners' },
  { id: 'fitness', light: true, en: 'a fitness and step-tracking app', screens: 'workouts, goals, reminders, progress', users: 'people who work out' },
  { id: 'coffee', light: true, en: 'a coffee shop chain app', screens: 'order ahead, loyalty points, promotions', users: 'customers and baristas' },
  { id: 'fashion', light: true, en: 'an online clothing store', screens: 'catalog, filters, sizes, returns', users: 'shoppers' },
  { id: 'flights', light: true, en: 'a flight booking and travel app', screens: 'flight search, seat selection, baggage, online check-in', users: 'travelers' },
  { id: 'language', light: true, en: 'a language learning app', screens: 'lessons, daily streak, notifications', users: 'learners' },
  { id: 'meditation', light: true, en: 'a meditation and sleep app', screens: 'onboarding, subscription, reminders', users: 'subscribers' },
  { id: 'video', light: true, en: 'a movie and TV streaming service', screens: 'catalog, continue watching, family profiles', users: 'viewers' },
  { id: 'grocery', light: true, en: 'a grocery delivery app', screens: 'search, item substitutions, delivery time slots', users: 'customers and pickers' },
  { id: 'tickets', light: true, en: 'a concert and event tickets app', screens: 'seat selection, waiting queue, e-tickets', users: 'fans' },
  { id: 'pets', light: true, en: 'a pet care app', screens: 'vet appointments, dog walking, food subscription', users: 'pet owners' },
  { id: 'scooters', light: true, en: 'a car sharing and e-scooter app', screens: 'map, starting a ride, fines, parking', users: 'riders' },
  // Work: B2B, closer to her real job.
  { id: 'shop-admin', light: false, en: 'the admin panel of an online store', screens: 'orders, returns, staff roles', users: 'store managers' },
  { id: 'crm', light: false, en: 'a CRM for sales teams', screens: 'deals, pipeline, client card', users: 'sales managers' },
  { id: 'helpdesk', light: false, en: 'a customer support helpdesk', screens: 'tickets, reply templates, SLA', users: 'support agents' },
  { id: 'warehouse', light: false, en: 'a warehouse and logistics system', screens: 'stock, receiving goods, routes', users: 'warehouse staff' },
  { id: 'booking', light: false, en: 'an online booking system for salons and clinics', screens: 'schedule, staff, reminders', users: 'administrators and clients' },
  { id: 'hr', light: false, en: 'an HR service', screens: 'vacations, employee onboarding, surveys', users: 'HR managers and employees' },
];

export const EVENTS = [
  { id: 'bug', en: 'a bug appeared right after a release, and some users cannot finish the main task', trains: ['Времена в рассказе', 'Present Perfect'] },
  { id: 'complaints', en: 'users are complaining about one feature in reviews and to support', trains: ['Косвенная речь', 'Времена в рассказе'] },
  { id: 'feature', en: 'the team is adding a new feature', trains: ['Будущее время', 'Conditionals'] },
  { id: 'redesign', en: 'Alina has redesigned one key screen', trains: ['Present Perfect', 'Артикли', 'Предлоги'] },
  { id: 'metrics', en: 'a key metric changed noticeably after the last update', trains: ['Времена в рассказе', 'Present Perfect'] },
  { id: 'abtest', en: 'the team ran an A/B test of two versions of a screen', trains: ['Conditionals', 'Времена в рассказе'] },
  { id: 'deadline', en: 'a feature must be ready much sooner than planned', trains: ['Будущее время', 'Модальные глаголы'] },
  { id: 'boss', en: 'the CEO or a big client asked for a change the team is not sure about', trains: ['Косвенная речь', 'Модальные глаголы'] },
  { id: 'competitor', en: 'a competitor has just launched a feature users love', trains: ['Present Perfect', 'Conditionals'] },
  { id: 'onboarding', en: 'many new users drop off during sign-up or onboarding', trains: ['Present Perfect', 'Conditionals'] },
  { id: 'a11y', en: 'a user with a screen reader cannot complete a key flow', trains: ['Артикли', 'Предлоги'] },
  { id: 'country', en: 'the product is launching in a new country', trains: ['Будущее время', 'Conditionals'] },
  { id: 'scope', en: 'only part of the planned features will fit into the release', trains: ['Будущее время', 'Модальные глаголы'] },
  { id: 'surprise-use', en: 'users started using a feature in an unexpected way', trains: ['Косвенная речь', 'Времена в рассказе'] },
  { id: 'success', en: 'a recent change worked well, and the team is deciding what to do next', trains: ['Будущее время', 'Present Perfect'] },
];

const LIGHT_SHARE = 5 / 7; // about 5 light worlds to 2 work worlds
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

// Pick a world and an event for a situation. recent = [{ world, event }] of the last conversations, newest first.
export function pickSetting(scenario, topTopics = [], recent = []) {
  if (scenario.noWorld) return null;
  const last = recent.slice(0, 5);
  const usedW = new Set(last.map((r) => r.world));
  const usedE = new Set(last.map((r) => r.event));
  const light = Math.random() < LIGHT_SHARE;
  const worlds = WORLDS.filter((w) => w.light === light && !usedW.has(w.id));
  const world = shuffle(worlds.length ? worlds : WORLDS.filter((w) => w.light === light))[0];
  const fresh = EVENTS.filter((e) => !usedE.has(e.id));
  const pool = fresh.length ? fresh : EVENTS;
  const focus = [...topTopics, ...(scenario.trains || [])];
  const fit = pool.filter((e) => e.trains.some((t) => focus.includes(t)));
  const event = shuffle(fit.length ? fit : pool)[0];
  return { world, event };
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
