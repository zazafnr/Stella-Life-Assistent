// Die 47 Szenarien der Traumwelt (Nummern mit Lücken: schwache Szenen wurden im Dez. 2026 gestrichen). Jede Zeile wird vorab vertont (tools/voices.mjs) und Wort für Wort eingeblendet.
// say = laut gesprochen · think = Gedanke (Gedankenblase, leise Innenstimme) · type = tippt ins Handy (Bildschirm, Tippgeräusch)
// stella = Stellas Antwort (immer dieselbe Stimme, Sternschnuppe, Stella-Blase) · act = Handlung ohne Text.

export type District = 'park' | 'market' | 'skyport' | 'homes' | 'school' | 'campus';
export type Ambience = 'park' | 'lake' | 'street' | 'shop' | 'cafe' | 'plaza' | 'garbage' | 'van' | 'bus' | 'schoolyard' | 'campus' | 'workshop' | 'garden' | 'rooftop';
export type Act = 'phone-out' | 'phone-away' | 'push' | 'voice-note' | 'photo' | 'drag' | 'telegram' | 'sip' | 'laugh' | 'point' | 'hydraulics' | 'bell';

export type Line =
  | { say: string; who: string }
  | { think: string; who: string }
  | { type: string; who: string }
  | { stella: string; to: string; card?: string }
  | { act: Act; who: string };

export interface Scenario {
  n: number;
  id: string;
  edition: 'life' | 'students';
  district: District;
  /** benannter Ort in der Welt (world/spots.ts) */
  spot: string;
  ambience: Ambience;
  feature: string; // welche Stella-Funktion gezeigt wird
  cast: string[];
  /** Haltung der Figuren: stehen, sitzen, gehen, im Rollstuhl … */
  pose?: 'stand' | 'sit' | 'walk' | 'lean' | 'jog';
  /** Fortsetzung eines anderen Szenarios (läuft erst danach) */
  after?: string;
  lines: Line[];
}

const S = (n: number, id: string, edition: Scenario['edition'], district: District, spot: string, ambience: Ambience, feature: string, cast: string[], lines: Line[], extra: Partial<Scenario> = {}): Scenario =>
  ({ n, id, edition, district, spot, ambience, feature, cast, lines, ...extra });

export const SCENARIOS: Scenario[] = [
  // ───────────────────────── Stella (Life) ─────────────────────────
  S(1, 'shopping-memory', 'life', 'market', 'market-corner', 'street', 'Shopping list + shops nearby', ['devin'], [
    { think: 'Okay… what did I want to buy again?', who: 'devin' },
    { act: 'phone-out', who: 'devin' },
    { type: 'what was on my shopping list?', who: 'devin' },
    { stella: 'Hi Devin! You wanted eggs, flour and milk. FreshDay is just one hundred metres ahead, and it’s open until ten.', to: 'devin', card: 'Shopping · eggs · flour · milk' },
    { think: 'Pancakes tonight, then.', who: 'devin' },
  ], { pose: 'walk' }),

  S(3, 'anniversary', 'life', 'market', 'florist-front', 'street', 'Timed reminder + shops near you', ['marco', 'jun'], [
    { say: 'You know Friday is our anniversary, right?', who: 'jun' },
    { say: 'Of course I know. I absolutely knew that.', who: 'marco' },
    { act: 'phone-out', who: 'marco' },
    { type: 'after work buy flowers', who: 'marco' },
    { stella: 'I’ll remind you on Friday at five thirty. Two florists near your office are open then.', to: 'marco', card: 'Fri 17:30 · Buy flowers' },
    { say: 'I saw that.', who: 'jun' },
    { act: 'laugh', who: 'marco' },
  ]),

  S(4, 'dentist', 'life', 'park', 'bench-oak', 'park', 'Quick notes without AI', ['rosa'], [
    { think: 'Before I forget it again…', who: 'rosa' },
    { type: 'Dentist Friday 3pm', who: 'rosa' },
    { stella: 'Done — dentist on Friday at three. I’ll remind you an hour before.', to: 'rosa', card: 'Fri 15:00 · Dentist' },
  ], { pose: 'sit' }),

  S(5, 'correction', 'life', 'park', 'bench-oak', 'park', 'Corrections (“no, Thursday”)', ['rosa'], [
    { think: 'Wait. Friday? No, no — it was Thursday!', who: 'rosa' },
    { type: 'no, Thursday', who: 'rosa' },
    { stella: 'Moved it. Dentist on Thursday at three.', to: 'rosa', card: 'Thu 15:00 · Dentist' },
    { say: 'Ah, perfect. Gracias, Stella.', who: 'rosa' },
  ], { pose: 'sit', after: 'dentist' }),

  S(7, 'briefing', 'life', 'market', 'cafe-terrace', 'cafe', 'Morning briefing', ['lena'], [
    { act: 'sip', who: 'lena' },
    { think: 'Let’s see what today looks like.', who: 'lena' },
    { stella: 'Good morning, Lena. Twenty-two degrees and sunny. Your first meeting is at ten, and you’re free from two to three.', to: 'lena', card: 'Today · 22° ☀ · 10:00 Team call · 14–15 free' },
    { think: 'A free hour. I’ll take the long way home.', who: 'lena' },
  ], { pose: 'sit' }),

  S(8, 'forgotten', 'life', 'park', 'lawn-north', 'park', '“What did you forget?” hints', ['omar'], [
    { act: 'push', who: 'omar' },
    { stella: 'Your landlord’s mail from Monday still needs a reply. Want me to draft one?', to: 'omar', card: 'Needs a reply · Landlord' },
    { think: 'Oops. Yes. Yes, please.', who: 'omar' },
    { type: 'yes, keep it short', who: 'omar' },
  ], { pose: 'lean' }),

  S(9, 'overloaded', 'life', 'skyport', 'skyport-rail', 'plaza', 'Overloaded day', ['priya', 'ben'], [
    { say: 'Tomorrow looks absolutely insane.', who: 'ben' },
    { say: 'Ask her. She’s better at this than both of us.', who: 'priya' },
    { type: 'is tomorrow too much?', who: 'ben' },
    { stella: 'Tomorrow is packed — five things between nine and six. Should I move the bike repair to Saturday morning?', to: 'ben', card: 'Move · Bike repair → Sat 10:00' },
    { say: 'Yes. Please. Saturday.', who: 'ben' },
  ]),

  S(11, 'draft-send', 'life', 'skyport', 'fountain', 'plaza', 'Reply drafts, sent only after “Send”', ['okafor', 'ada'], [
    { say: 'I can’t make the appointment at the city office on Tuesday.', who: 'okafor' },
    { say: 'Mum. Just tell Stella.', who: 'ada' },
    { type: 'tell the city office I can’t come on Tuesday', who: 'okafor' },
    { stella: 'Here’s a polite draft asking for a new date next week. Shall I send it?', to: 'okafor', card: 'Draft · City office · New date' },
    { say: 'Send.', who: 'okafor' },
    { stella: 'Sent. I’ll let you know when they reply.', to: 'okafor' },
    { say: 'See? Easy.', who: 'ada' },
  ]),

  S(13, 'restaurant', 'life', 'market', 'market-square', 'street', 'Restaurant search with booking links', ['gio', 'tess', 'malik', 'yuna'], [
    { say: 'Okay, where are we eating tonight?', who: 'gio' },
    { say: 'Italian. Non-negotiable.', who: 'tess' },
    { say: 'I just want something open at eight.', who: 'malik' },
    { type: 'Italian for four at 8pm nearby', who: 'tess' },
    { stella: 'Three Italian places within six hundred metres are open at eight. Trattoria Sole takes bookings online — here’s the link.', to: 'tess', card: 'Trattoria Sole · 450 m · open · Book →' },
    { say: 'Sole! I love that place.', who: 'yuna' },
  ]),

  S(17, 'guitar', 'life', 'park', 'willow-lawn', 'park', 'Gentle nudge for a stale goal', ['liam'], [
    { act: 'push', who: 'liam' },
    { stella: 'You haven’t played guitar in two weeks. Want a quiet slot this weekend? No pressure.', to: 'liam', card: 'Sat 16:00 · Guitar? ' },
    { think: 'Two weeks already… yeah. Saturday sounds nice.', who: 'liam' },
  ], { pose: 'sit' }),

  S(20, 'plan-week', 'life', 'park', 'playground', 'park', '“Plan my week” into free slots', ['daniel', 'max'], [
    { say: 'Dad, can we go to the lake on Saturday?', who: 'max' },
    { say: 'If I ever find time for my runs and the tax papers…', who: 'daniel' },
    { type: 'plan my week', who: 'daniel' },
    { stella: 'I found time for your three runs and the tax papers: Tuesday at seven, Thursday at six, and Saturday at nine. The lake still fits on Saturday afternoon. Add them?', to: 'daniel', card: 'Tue 19 · Thu 18 · Sat 9 · Add?' },
    { say: 'Yes. And the lake on Saturday — deal.', who: 'daniel' },
    { say: 'Yesss!', who: 'max' },
  ]),

  S(21, 'memory', 'life', 'park', 'picnic-blanket', 'park', 'Memory', ['nia', 'jess'], [
    { say: 'Wait — Maya is allergic to nuts, isn’t she?', who: 'jess' },
    { say: 'Yes. And I always forget when I’m baking.', who: 'nia' },
    { type: 'remember that Maya is allergic to nuts', who: 'nia' },
    { stella: 'Got it. I’ll keep that in mind when you plan her birthday.', to: 'nia', card: 'Remembered · Maya: nut allergy' },
  ], { pose: 'sit' }),

  S(26, 'telegram', 'life', 'homes', 'garbage-truck', 'garbage', 'Stella on Telegram', ['bigjoe', 'carla'], [
    { act: 'hydraulics', who: 'bigjoe' },
    { say: 'Joe, are we on the early shift tomorrow?', who: 'carla' },
    { say: 'No idea. Hold on, I’ll ask her on Telegram.', who: 'bigjoe' },
    { act: 'telegram', who: 'bigjoe' },
    { type: 'Stella, when’s my shift tomorrow?', who: 'bigjoe' },
    { stella: 'Six in the morning, route B. I’ll message you here at five fifteen.', to: 'bigjoe', card: 'Telegram · Tomorrow 06:00 · Route B' },
    { say: 'Route B! The one with the good bakery.', who: 'carla' },
    { act: 'laugh', who: 'bigjoe' },
  ]),

  S(29, 'health', 'life', 'park', 'lake-path', 'lake', 'Health summary (steps, sleep)', ['walter'], [
    { think: 'The doctor will ask again how I’m sleeping.', who: 'walter' },
    { type: 'how did I sleep this week?', who: 'walter' },
    { stella: 'Seven hours a night on average, and you walked eight thousand four hundred steps a day. Better than last week.', to: 'walter', card: 'Sleep 7h · 8,400 steps/day' },
    { say: 'Ha. Not bad for eighty-one.', who: 'walter' },
  ], { pose: 'walk' }),

  S(32, 'quiet-night', 'life', 'homes', 'door-adaeze', 'garden', 'No pushes at night', ['adaeze'], [
    { think: 'Twelve hours. Please, let my phone stay quiet today.', who: 'adaeze' },
    { type: 'I’m sleeping until 3pm', who: 'adaeze' },
    { stella: 'Sleep well, Adaeze. No pushes until you’re up — everything waits in your briefing.', to: 'adaeze', card: 'Quiet until 15:00' },
  ]),

  S(34, 'flowers-now', 'life', 'market', 'florist-front', 'street', 'Reminder at the right time + shops nearby', ['marco'], [
    { act: 'push', who: 'marco' },
    { stella: 'Flowers! Bloom and Co. is eighty metres to your left, and they’re open until seven.', to: 'marco', card: 'Bloom & Co. · 80 m · open' },
    { think: 'Saved. Again.', who: 'marco' },
  ], { after: 'anniversary' }),

  S(35, 'parents-evening', 'life', 'market', 'cafe-terrace-2', 'cafe', 'Appointments from mail', ['ines', 'paul'], [
    { say: 'Where’s the parents’ evening again?', who: 'paul' },
    { say: 'You asked me that yesterday.', who: 'ines' },
    { type: 'when is the parents evening?', who: 'paul' },
    { stella: 'Thursday at six in the school hall. It was in Mr. Gruber’s mail — it’s already in your calendar.', to: 'paul', card: 'Thu 18:00 · Parents’ evening' },
    { say: 'Thursday. Got it. Definitely.', who: 'paul' },
  ], { pose: 'sit' }),

  // ───────────────────────── Stella for Students ─────────────────────────
  S(37, 'maths-test', 'students', 'school', 'schoolyard-tree', 'schoolyard', 'Exams with a study plan', ['mia', 'jayden', 'leyla', 'finn'], [
    { say: 'Wait, when is our maths test again?', who: 'leyla' },
    { say: 'Next week? Or this week? Oh no.', who: 'finn' },
    { say: 'Relax. I’ll ask Stella.', who: 'jayden' },
    { act: 'phone-out', who: 'jayden' },
    { type: 'when is our maths test?', who: 'jayden' },
    { stella: 'Your maths test is next Thursday, second period — derivatives. I planned three study sessions; the first is tomorrow at four thirty.', to: 'jayden', card: 'Maths test · Thu · 3 study sessions' },
    { say: 'Okay, can she plan mine too?', who: 'mia' },
  ]),

  S(38, 'pe-cancelled', 'students', 'school', 'bike-racks', 'schoolyard', 'Timetable with cancellations (WebUntis)', ['noah', 'emma'], [
    { say: 'Please tell me there’s no PE today.', who: 'noah' },
    { type: 'is there PE today?', who: 'emma' },
    { stella: 'PE is cancelled today. Your first lesson starts at nine fifty.', to: 'emma', card: 'PE cancelled · first lesson 09:50' },
    { say: 'Best. Day. Ever.', who: 'noah' },
  ]),

  S(41, 'quiz', 'students', 'campus', 'campus-lawn', 'campus', 'Flashcards: “Quiz me”', ['tariq', 'hannah'], [
    { say: 'Quiz me on biology. I’m doomed.', who: 'hannah' },
    { type: 'quiz me on biology', who: 'tariq' },
    { stella: 'What does the mitochondrion do?', to: 'tariq', card: 'Biology · card 1 of 12' },
    { say: 'It’s the power plant of the cell!', who: 'hannah' },
    { stella: 'Right — it makes the cell’s energy. Next card.', to: 'tariq' },
    { say: 'Okay. Maybe not doomed.', who: 'hannah' },
  ], { pose: 'sit' }),

  S(43, 'study-plan', 'students', 'campus', 'campus-path', 'campus', 'Exam → material → study plan', ['lucia', 'stellaf'], [
    { say: 'My statistics exam is on the twentieth and I haven’t started.', who: 'lucia' },
    { say: 'Ask your Stella. Not me — the other one.', who: 'stellaf' },
    { type: 'my statistics exam is on the 20th', who: 'lucia' },
    { stella: 'Good luck already! What does it cover?', to: 'lucia' },
    { type: 'chapters 1 to 5', who: 'lucia' },
    { stella: 'Then I’d do six sessions, starting Monday at five. They’re all in your free time.', to: 'lucia', card: 'Statistics · 6 sessions · Mon 17:00' },
    { say: 'Okay. I can do six.', who: 'lucia' },
  ], { pose: 'walk' }),

  S(45, 'registration', 'students', 'campus', 'campus-gate', 'campus', 'Uni deadlines', ['amir'], [
    { act: 'push', who: 'amir' },
    { stella: 'Registration for the spring exams closes on Friday. You’re registered for two of three.', to: 'amir', card: 'Exam registration · closes Fri' },
    { think: 'The third one! I totally forgot.', who: 'amir' },
  ], { pose: 'walk' }),

  S(46, 'lecture-cancelled', 'students', 'campus', 'lecture-hall', 'campus', 'Lecture timetable via ICS with cancellations', ['kai', 'sara'], [
    { say: 'Run, the ten o’clock lecture starts in two minutes!', who: 'sara' },
    { type: 'is the 10 o’clock lecture on?', who: 'kai' },
    { stella: 'It’s cancelled today, according to your timetable.', to: 'kai', card: '10:00 Lecture · cancelled' },
    { say: 'Coffee, then?', who: 'kai' },
  ]),

  S(49, 'vocational', 'students', 'campus', 'workshop', 'workshop', 'Apprenticeship: vocational school', ['kofi', 'brigitte'], [
    { say: 'Kofi, are you at vocational school this week?', who: 'brigitte' },
    { say: 'Uh… one sec.', who: 'kofi' },
    { type: 'when is vocational school this week?', who: 'kofi' },
    { stella: 'Wednesday and Thursday, starting at eight. Your report book is due on Thursday.', to: 'kofi', card: 'Vocational school · Wed–Thu 08:00' },
    { say: 'Wednesday and Thursday. And I’ll bring the report book.', who: 'kofi' },
    { say: 'Look at you, organised.', who: 'brigitte' },
  ]),

  S(50, 'due-tomorrow', 'students', 'school', 'schoolyard-tree', 'schoolyard', '“What’s due?” quick question', ['mia'], [
    { think: 'Is anything due tomorrow?', who: 'mia' },
    { type: 'what’s due tomorrow?', who: 'mia' },
    { stella: 'Your Spanish homework and the biology test. You’ve already studied twice for it.', to: 'mia', card: 'Tomorrow · Spanish HW · Biology test' },
    { think: 'Twice. Okay. I’ve got this.', who: 'mia' },
  ], { after: 'maths-test' }),

  // ───────────────── in den Läden und Restaurants (begehbar, interiors.ts) ─────────────────
  S(51, 'which-bread', 'life', 'market', 'bakery-counter', 'shop', 'Remembers what people asked for', ['nadia'], [
    { think: 'Sourdough or rye… which one did Leo want?', who: 'nadia' },
    { act: 'phone-out', who: 'nadia' },
    { type: 'which bread did Leo ask for?', who: 'nadia' },
    { stella: 'Rye with seeds, he wrote on Tuesday. And you planned four croissants for Saturday’s brunch.', to: 'nadia', card: 'Brunch · rye with seeds · 4 croissants' },
    { say: 'One rye with seeds and four croissants, please.', who: 'nadia' },
  ]),

  S(52, 'split-bill', 'life', 'market', 'trattoria-table', 'cafe', 'Quick maths + reminder', ['bea', 'sami'], [
    { say: 'That was so good. What do I owe you?', who: 'sami' },
    { act: 'phone-out', who: 'bea' },
    { type: 'split 64 euros between two and remind me to check with Sami on Monday', who: 'bea' },
    { stella: 'That’s 32 euros each. I’ll remind you on Monday at nine to check with Sami.', to: 'bea', card: 'Mon 09:00 · Sami · 32 €' },
    { say: 'Sending it right now. No reminder needed.', who: 'sami' },
    { act: 'laugh', who: 'bea' },
  ], { pose: 'sit' }),

  S(54, 'dripping-tap', 'life', 'market', 'toolhouse-aisle', 'shop', 'Remembers photos + answers questions', ['theo'], [
    { think: 'Washers, washers… which size again?', who: 'theo' },
    { act: 'phone-out', who: 'theo' },
    { type: 'what do I need for the dripping kitchen tap?', who: 'theo' },
    { stella: 'From the photo you took on Sunday: a three-eighths inch washer and some plumber’s tape. Both are on the shelf in front of you.', to: 'theo', card: 'Kitchen tap · 3/8" washer · tape' },
    { say: 'Oh. They really are.', who: 'theo' },
  ]),

  S(56, 'group-presentation', 'students', 'campus', 'beanlab-table', 'cafe', 'Deadlines + practice time in the calendar', ['ali', 'ruby'], [
    { say: 'When is our biology presentation again?', who: 'ruby' },
    { act: 'phone-out', who: 'ali' },
    { type: 'when is the biology presentation?', who: 'ali' },
    { stella: 'Thursday at two. Ruby has the introduction, you have the results. Shall I block tomorrow evening to practise?', to: 'ali', card: 'Thu 14:00 · Biology presentation' },
    { type: 'yes please', who: 'ali' },
    { stella: 'Blocked: Wednesday, six to seven, practise the presentation.', to: 'ali', card: 'Wed 18:00–19:00 · Practise' },
    { say: 'Okay. Now I’m nervous.', who: 'ruby' },
  ], { pose: 'sit' }),

  // ───────────────── neue Szenen (Dez. 2026): Alltag, Pointe oder echtes Gefühl, wie Menschen wirklich reden ─────────────────
  S(57, 'whats-his-name', 'life', 'skyport', 'office-steps', 'plaza', 'Remembers people and details', ['kwame', 'teodor'], [
    { say: 'Kwame! Morning!', who: 'teodor' },
    { say: 'Heyyy… morning, man! Good to see you!', who: 'kwame' },
    { think: 'Second floor. The guy with the cat. What is his NAME?', who: 'kwame' },
    { act: 'phone-out', who: 'kwame' },
    { type: 'neighbour 2nd floor name??', who: 'kwame' },
    { stella: 'Teodor. Grey cat, plays the cello. You told me in May.', to: 'kwame', card: 'Teodor · 2nd floor · cat · cello' },
    { say: 'Teodor! How’s the cello going?', who: 'kwame' },
    { say: 'You remembered! Come by on Friday, I’m playing in the courtyard.', who: 'teodor' },
    { think: 'I did not remember. But I’ll be there.', who: 'kwame' },
  ]),

  S(58, 'mum-turns-seventy', 'life', 'skyport', 'skybus-stop', 'street', 'Birthdays + reminders for family', ['lucas'], [
    { act: 'push', who: 'lucas' },
    { stella: 'Heads-up: your mum turns seventy on Saturday. You wanted to give her the photo book from Porto.', to: 'lucas', card: 'Sat · Mum turns 70 · photo book' },
    { think: 'Saturday?! I haven’t even ordered it yet.', who: 'lucas' },
    { type: 'remind me tonight to order it. and to call her saturday morning, before church', who: 'lucas' },
    { stella: 'Tonight at eight: order the photo book. Saturday at nine: call Mum, before church.', to: 'lucas', card: 'Tonight 20:00 · Photo book · Sat 09:00 · Call Mum' },
    { think: 'Seventy. Wow. And this year I’m not calling at midnight in a panic.', who: 'lucas' },
  ]),

  S(59, 'spare-key', 'life', 'homes', 'porch-mateo', 'garden', 'Remembers where you put things', ['mateo'], [
    { think: 'Locked out. Again. Spare key, spare key… where did I put the spare key?', who: 'mateo' },
    { act: 'phone-out', who: 'mateo' },
    { type: 'where’s my spare key??', who: 'mateo' },
    { stella: 'You told me in March: in the blue teapot, top shelf in the shed. The teapot, not the mug.', to: 'mateo', card: 'Spare key · shed · blue teapot' },
    { say: 'Who keeps a key in a teapot?', who: 'mateo' },
    { think: 'Me. Apparently I do.', who: 'mateo' },
  ], { pose: 'lean' }),

  S(60, 'first-date', 'life', 'market', 'cafe-window', 'cafe', 'Remembers what you told her', ['sofia', 'aisha'], [
    { say: 'So? Tonight’s the big date?', who: 'aisha' },
    { say: 'Don’t. I’m nervous enough. And I don’t even remember where we’re going.', who: 'sofia' },
    { act: 'phone-out', who: 'sofia' },
    { type: 'where am I meeting Jonah tonight?', who: 'sofia' },
    { stella: 'Lumen, the rooftop place, at eight. You told me he’s vegetarian — and that you really like his laugh.', to: 'sofia', card: 'Tonight 20:00 · Lumen · Jonah' },
    { say: 'Wait, let me see… “you really like his laugh”?', who: 'aisha' },
    { say: 'Hey! That was between me and Stella!', who: 'sofia' },
    { act: 'laugh', who: 'aisha' },
  ], { pose: 'sit' }),

  S(61, 'running-late', 'life', 'skyport', 'skybus-stop-2', 'street', 'Drafts a message, sends only when you say so', ['chloe'], [
    { think: 'Of course the bus is late. Today. Of all days.', who: 'chloe' },
    { act: 'phone-out', who: 'chloe' },
    { type: 'tell Marc I’ll be 15 min late for the 10:00', who: 'chloe' },
    { stella: 'Here’s a quick note to Marc: “Running about fifteen minutes late, sorry — start without me, I’ll catch up.” Send it?', to: 'chloe', card: 'Draft · to Marc · 15 min late' },
    { type: 'send', who: 'chloe' },
    { stella: 'Sent.', to: 'chloe', card: 'Sent to Marc · 09:48' },
    { think: 'Okay. Late, but not rude-late.', who: 'chloe' },
  ]),

  S(62, 'head-full', 'life', 'park', 'bench-willow', 'park', 'Brain dump → sorted into your week', ['yusuf'], [
    { think: 'Dentist, the bank, Emre’s shoes, Mara’s email, the car… my head is full.', who: 'yusuf' },
    { act: 'phone-out', who: 'yusuf' },
    { type: 'dentist, call the bank, new shoes for Emre, reply to Mara, car inspection', who: 'yusuf' },
    { stella: 'Got all five. Today: the bank and Mara’s email. Shoes on Saturday, dentist tomorrow. The car can wait until June.', to: 'yusuf', card: 'Today 2 · This week 2 · June 1' },
    { think: 'Five things. Written down, that’s… actually not that much.', who: 'yusuf' },
  ], { pose: 'sit' }),

  S(63, 'school-play', 'life', 'park', 'meadow-south', 'park', 'Family dates in the calendar + reminders', ['kenji', 'hana'], [
    { say: 'Grandpa, you’re coming to my school play, right? You promised.', who: 'hana' },
    { say: 'Of course I am. When is it again?', who: 'kenji' },
    { say: 'Grandpaaa!', who: 'hana' },
    { type: 'when is Hana’s school play?', who: 'kenji' },
    { stella: 'Friday at five, in the school hall. It’s in your calendar, and I’ll remind you at four so you get a good seat.', to: 'kenji', card: 'Fri 17:00 · Hana’s school play' },
    { say: 'And you have to clap the loudest.', who: 'hana' },
    { say: 'I will clap the loudest. Stella, remind me of that too.', who: 'kenji' },
  ]),

  S(64, 'zoo-form', 'life', 'park', 'playground', 'park', 'School mails: deadlines you’d otherwise miss', ['daniel', 'max'], [
    { say: 'Dad! I need the form for the zoo trip!', who: 'max' },
    { say: 'The what? Since when?', who: 'daniel' },
    { say: 'Today’s the last day. Ms Lindqvist said.', who: 'max' },
    { type: 'did the school send something about a zoo trip?', who: 'daniel' },
    { stella: 'Yes, Ms Lindqvist on Monday: signed form plus eight euros, due today. The form is attached to her mail.', to: 'daniel', card: 'Due today · Zoo form · €8' },
    { say: 'A signature and eight euros. We can do that.', who: 'daniel' },
    { say: 'You forgot.', who: 'max' },
    { say: 'I didn’t forget. I… delegated.', who: 'daniel' },
  ], { after: 'plan-week' }),

  S(65, 'gym-trial', 'life', 'skyport', 'skybus-cabin', 'bus', 'Free trials and contracts: never pay by accident', ['fatima'], [
    { act: 'push', who: 'fatima' },
    { stella: 'Your gym trial ends on Sunday. After that it’s thirty-nine euros a month. Want a reminder on Saturday to cancel?', to: 'fatima', card: 'Gym trial ends Sun · then €39/month' },
    { think: 'I went there exactly once. And mostly for the sauna.', who: 'fatima' },
    { type: 'yes please. saturday morning', who: 'fatima' },
    { stella: 'Saturday at ten. I’ll put the cancel link right in the reminder.', to: 'fatima', card: 'Sat 10:00 · Cancel gym trial' },
    { think: 'Thirty-nine euros saved. That’s a nice dinner.', who: 'fatima' },
  ], { pose: 'sit' }),

  S(66, 'clock-off', 'life', 'skyport', 'rooftop-terrace', 'rooftop', 'Gentle nudges for a life outside work', ['sam'], [
    { act: 'push', who: 'sam' },
    { stella: 'It’s six. You wanted to finish on time on Thursdays — bouldering with Kim at seven.', to: 'sam', card: '18:00 · Finish · 19:00 Bouldering' },
    { type: 'just one more email', who: 'sam' },
    { stella: 'Sure. I’ll check in again at quarter past.', to: 'sam' },
    { think: '“One more email.” I say that every single Thursday.', who: 'sam' },
    { act: 'phone-away', who: 'sam' },
    { think: 'You know what? It can wait until tomorrow.', who: 'sam' },
  ], { pose: 'lean' }),

  S(67, 'call-mum', 'life', 'homes', 'garden-grace', 'garden', 'Caring for parents: daily reminders', ['grace'], [
    { think: 'Did Mum take her evening pills yesterday? She always just says “yes, yes”.', who: 'grace' },
    { act: 'phone-out', who: 'grace' },
    { type: 'remind me every evening at 7 to call mum about her pills', who: 'grace' },
    { stella: 'Set — every evening at seven. I’ll just write “Call Mum”, nothing more.', to: 'grace', card: 'Daily 19:00 · Call Mum' },
    { think: 'Good. She hates being checked on. But she loves being called.', who: 'grace' },
  ]),

  S(68, 'big-interview', 'life', 'homes', 'delivery-van', 'van', 'Voice: everything for tomorrow, hands-free', ['raj'], [
    { think: 'Tomorrow at ten. Logistics planner. Don’t mess this up, Raj.', who: 'raj' },
    { act: 'voice-note', who: 'raj' },
    { say: 'Stella, what do I need for tomorrow?', who: 'raj' },
    { stella: 'Interview at ten, Commons, fourth floor. Bring your reference letter — it’s in the green folder. Leave by nine fifteen and you’re early.', to: 'raj', card: 'Tomorrow 10:00 · Interview · green folder' },
    { say: 'Green folder. Nine fifteen. Got it.', who: 'raj' },
    { think: 'For the first time I actually feel ready.', who: 'raj' },
  ]),

  S(69, 'just-say-it', 'life', 'homes', 'garden-hiro', 'garden', 'No setup: just say it like you’d tell a friend', ['hiro'], [
    { think: 'My son says I have to “set up” the doctor’s appointment. Set it up how?', who: 'hiro' },
    { type: 'how do I add a doctor appointment', who: 'hiro' },
    { stella: 'Just tell me, like you’d tell a friend.', to: 'hiro' },
    { type: 'doctor tuesday 9', who: 'hiro' },
    { stella: 'Done. Doctor on Tuesday at nine. I’ll remind you on Monday evening.', to: 'hiro', card: 'Tue 09:00 · Doctor' },
    { say: 'That’s it? He made it sound so complicated.', who: 'hiro' },
  ]),

  S(70, 'in-laws', 'life', 'market', 'freshday-aisle', 'shop', 'Remembers what matters to the people around you', ['amara'], [
    { think: 'Dinner with Tunde’s parents tonight. No pressure. None at all.', who: 'amara' },
    { type: 'what can’t Tunde’s mum eat again?', who: 'amara' },
    { stella: 'No pork, and nothing too spicy — she said that at Easter. You also wanted plantains and a bottle of malt.', to: 'amara', card: 'Tonight · no pork · mild · plantains' },
    { say: 'Nothing too spicy. For a Nigerian family dinner.', who: 'amara' },
    { say: 'Lord, give me strength.', who: 'amara' },
  ], { pose: 'sit' }),

  S(71, 'party-or-study', 'students', 'school', 'break-bench', 'schoolyard', 'Study plan that still leaves time for life', ['zoe'], [
    { think: 'Lena’s party on Saturday… and chemistry on Monday. Perfect timing, as always.', who: 'zoe' },
    { act: 'phone-out', who: 'zoe' },
    { type: 'can I go to Lena’s party or do I have to study?', who: 'zoe' },
    { stella: 'You can do both. One study block on Friday at four, one on Sunday at eleven — then Saturday is all yours.', to: 'zoe', card: 'Fri 16:00 · Sun 11:00 · Chemistry' },
    { type: 'deal', who: 'zoe' },
    { think: 'Party: confirmed. And Mum can’t even complain.', who: 'zoe' },
  ], { pose: 'sit' }),

  S(72, 'did-i-pass', 'students', 'campus', 'campus-cafe', 'campus', 'Grades the moment they’re out', ['zara', 'mei'], [
    { say: 'Results are out!', who: 'mei' },
    { say: 'Don’t. I can’t look. I genuinely cannot look.', who: 'zara' },
    { say: 'Then ask Stella. You don’t even have to open the portal.', who: 'mei' },
    { type: 'did I pass statistics?', who: 'zara' },
    { stella: 'You passed! A 2.3 — in the one you were most worried about.', to: 'zara', card: 'Statistics · passed · 2.3' },
    { say: 'I PASSED!', who: 'zara' },
    { say: 'Great. Coffee’s on you.', who: 'mei' },
  ], { pose: 'sit' }),

  S(73, 'night-before', 'students', 'campus', 'library-steps', 'campus', 'Calm before the exam: what you’ve done, what’s next', ['jonas'], [
    { think: 'Exam tomorrow. What if I just… blank?', who: 'jonas' },
    { act: 'phone-out', who: 'jonas' },
    { type: 'I’m freaking out about tomorrow', who: 'jonas' },
    { stella: 'That’s normal. You did all six study sessions and two practice exams. Tomorrow: room H3, nine o’clock, leave by eight fifteen. Tonight: sleep, not more chapters.', to: 'jonas', card: 'Tomorrow 09:00 · H3 · leave 08:15' },
    { think: 'All six sessions. I actually did that.', who: 'jonas' },
    { think: 'Okay. Sleep. Not more chapters.', who: 'jonas' },
  ], { pose: 'sit' }),

  S(74, 'you-decide', 'life', 'park', 'lake-bench', 'lake', 'Your data, your call: Stella forgets on request', ['elias', 'nora'], [
    { say: 'Doesn’t it creep you out? That it knows all that stuff about you?', who: 'nora' },
    { say: 'It only knows what I tell it. Watch.', who: 'elias' },
    { type: 'forget everything about my ex', who: 'elias' },
    { stella: 'Done, it’s gone. Want to see what else I know about you?', to: 'elias', card: 'Forgotten · 6 notes' },
    { say: 'See? I decide what stays.', who: 'elias' },
    { say: 'Okay. Honestly? That’s kind of reassuring.', who: 'nora' },
  ], { pose: 'sit' }),
];
