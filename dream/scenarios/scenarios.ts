// Die 56 Szenarien der Traumwelt. Jede Zeile wird vorab vertont (tools/voices.mjs) und Wort für Wort eingeblendet.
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

  S(2, 'tick-off', 'life', 'market', 'freshday-aisle', 'shop', 'Tick items off the list', ['amara'], [
    { think: 'Milk… got it.', who: 'amara' },
    { type: 'got the milk', who: 'amara' },
    { stella: 'Ticked off. Still on your list: bread and basil.', to: 'amara', card: 'Shopping · bread · basil' },
    { say: 'Basil. Of course I forgot the basil.', who: 'amara' },
  ], { pose: 'sit' }),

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

  S(6, 'undo', 'life', 'skyport', 'skybus-stop', 'plaza', 'Undo (7 days)', ['kwame'], [
    { think: 'No, no, no. I just deleted my whole gym session.', who: 'kwame' },
    { type: 'undo that', who: 'kwame' },
    { stella: 'Restored. Your gym session is back on Wednesday at seven.', to: 'kwame', card: 'Wed 19:00 · Gym' },
    { think: 'Okay. Breathe.', who: 'kwame' },
  ]),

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

  S(10, 'inbox-clean', 'life', 'market', 'cafe-window', 'cafe', 'Newsletters and spam go to the trash', ['sofia'], [
    { think: 'My inbox used to be pure chaos…', who: 'sofia' },
    { stella: 'Morning, Sofia. I moved fourteen newsletters to the trash. Nothing is deleted for good — you can restore any of them.', to: 'sofia', card: 'Mail · 14 to trash · 2 important' },
    { think: 'Two important ones. That I can handle.', who: 'sofia' },
  ], { pose: 'sit' }),

  S(11, 'draft-send', 'life', 'skyport', 'fountain', 'plaza', 'Reply drafts, sent only after “Send”', ['okafor', 'ada'], [
    { say: 'I can’t make the appointment at the city office on Tuesday.', who: 'okafor' },
    { say: 'Mum. Just tell Stella.', who: 'ada' },
    { type: 'tell the city office I can’t come on Tuesday', who: 'okafor' },
    { stella: 'Here’s a polite draft asking for a new date next week. Shall I send it?', to: 'okafor', card: 'Draft · City office · New date' },
    { say: 'Send.', who: 'okafor' },
    { stella: 'Sent. I’ll let you know when they reply.', to: 'okafor' },
    { say: 'See? Easy.', who: 'ada' },
  ]),

  S(12, 'deadline-mail', 'life', 'homes', 'garden-hiro', 'garden', 'Deadlines from mail into the planner', ['hiro'], [
    { act: 'push', who: 'hiro' },
    { stella: 'Your insurance needs the signed form by the twelfth. I put it in your planner for Thursday.', to: 'hiro', card: 'Thu · Send insurance form' },
    { think: 'Good. Then the roses can have my afternoon.', who: 'hiro' },
  ]),

  S(13, 'restaurant', 'life', 'market', 'market-square', 'street', 'Restaurant search with booking links', ['gio', 'tess', 'malik', 'yuna'], [
    { say: 'Okay, where are we eating tonight?', who: 'gio' },
    { say: 'Italian. Non-negotiable.', who: 'tess' },
    { say: 'I just want something open at eight.', who: 'malik' },
    { type: 'Italian for four at 8pm nearby', who: 'tess' },
    { stella: 'Three Italian places within six hundred metres are open at eight. Trattoria Sole takes bookings online — here’s the link.', to: 'tess', card: 'Trattoria Sole · 450 m · open · Book →' },
    { say: 'Sole! I love that place.', who: 'yuna' },
  ]),

  S(14, 'never-books', 'life', 'market', 'market-square', 'street', 'Stella never books or pays for you', ['malik', 'tess'], [
    { say: 'Can’t she just book it for us?', who: 'malik' },
    { type: 'can you just book it?', who: 'tess' },
    { stella: 'I never book or pay for you — but the booking link is ready. It’s two taps.', to: 'tess' },
    { say: 'Fair. Two taps I can do.', who: 'malik' },
  ], { after: 'restaurant' }),

  S(15, 'in-stock', 'life', 'market', 'hardware-door', 'shop', 'Availability with a cited source', ['tomasz'], [
    { think: 'Do they even have the drill, or am I walking in for nothing?', who: 'tomasz' },
    { type: 'does the hardware store have the cordless drill?', who: 'tomasz' },
    { stella: 'Their website says it’s in stock today. Source: the store’s product page.', to: 'tomasz', card: 'In stock · source: store website' },
    { think: 'Then we’re in business.', who: 'tomasz' },
  ]),

  S(16, 'run-goal', 'life', 'park', 'jogging-path', 'lake', 'Weekly goals without streaks', ['aisha'], [
    { say: 'Phew…', who: 'aisha' },
    { type: 'ran 5k today', who: 'aisha' },
    { stella: 'Nice run! That’s two of three this week.', to: 'aisha', card: 'Run 3× a week · 2 of 3' },
    { think: 'One more on Sunday. Easy pace.', who: 'aisha' },
  ], { pose: 'jog' }),

  S(17, 'guitar', 'life', 'park', 'willow-lawn', 'park', 'Gentle nudge for a stale goal', ['liam'], [
    { act: 'push', who: 'liam' },
    { stella: 'You haven’t played guitar in two weeks. Want a quiet slot this weekend? No pressure.', to: 'liam', card: 'Sat 16:00 · Guitar? ' },
    { think: 'Two weeks already… yeah. Saturday sounds nice.', who: 'liam' },
  ], { pose: 'sit' }),

  S(18, 'water-plants', 'life', 'homes', 'garden-grace', 'garden', 'Recurring tasks', ['grace'], [
    { think: 'The basil looks thirsty again.', who: 'grace' },
    { type: 'water the plants every Monday and Thursday', who: 'grace' },
    { stella: 'Set — every Monday and Thursday at six in the evening.', to: 'grace', card: 'Mon · Thu 18:00 · Water plants' },
  ]),

  S(19, 'rent', 'life', 'homes', 'porch-mateo', 'garden', 'Monthly reminders', ['mateo'], [
    { think: 'Last month I almost forgot the rent. Never again.', who: 'mateo' },
    { type: 'remind me about rent on the 1st every month', who: 'mateo' },
    { stella: 'I’ll remind you on the first of every month at nine.', to: 'mateo', card: 'Monthly · 1st · Rent' },
  ], { pose: 'lean' }),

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

  S(22, 'what-stella-knows', 'life', 'park', 'lake-bench', 'lake', '“What Stella knows about you”', ['elias'], [
    { think: 'I wonder what she actually knows about me.', who: 'elias' },
    { type: 'what do you know about me?', who: 'elias' },
    { stella: 'You run on Tuesdays, you prefer mornings for focused work, your sister is Linnea, and you’d like to read more. You can change or delete any of it.', to: 'elias', card: 'What Stella knows · 4 facts · Edit' },
  ], { pose: 'sit' }),

  S(23, 'forget', 'life', 'park', 'lake-bench', 'lake', '“Forget that”', ['elias'], [
    { think: 'That old address shouldn’t be in there anymore.', who: 'elias' },
    { type: 'forget my old address', who: 'elias' },
    { stella: 'Forgotten.', to: 'elias' },
    { think: 'Good.', who: 'elias' },
  ], { pose: 'sit', after: 'what-stella-knows' }),

  S(24, 'picnic-weather', 'life', 'park', 'meadow-south', 'park', 'Weather', ['kenji', 'hana'], [
    { say: 'Grandpa, is it going to rain on our picnic?', who: 'hana' },
    { say: 'Let us ask.', who: 'kenji' },
    { type: 'will it rain this afternoon?', who: 'kenji' },
    { stella: 'Sunshine until six, and a light breeze. Perfect picnic weather.', to: 'kenji', card: '☀ 24° · no rain until 18:00' },
    { say: 'Perfect picnic weather!', who: 'hana' },
  ]),

  S(25, 'news', 'life', 'skyport', 'skybus-cabin', 'bus', 'Daily news', ['fatima'], [
    { think: 'Ten minutes to the office. What’s happening in the world?', who: 'fatima' },
    { type: 'what’s going on in the world?', who: 'fatima' },
    { stella: 'Here are your three stories for today: the new tidal power plant opened on the coast, the city is planting ten thousand more trees, and the women’s football final is tonight.', to: 'fatima', card: 'Today’s news · 3 stories' },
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

  S(27, 'voice-note', 'life', 'homes', 'delivery-van', 'van', 'Voice messages', ['raj'], [
    { act: 'voice-note', who: 'raj' },
    { say: 'Stella, remind me to call the depot at four.', who: 'raj' },
    { stella: 'Reminder set for four o’clock: call the depot.', to: 'raj', card: '16:00 · Call depot' },
    { think: 'Three more parcels, then lunch.', who: 'raj' },
  ]),

  S(28, 'mail-stella', 'life', 'skyport', 'office-steps', 'plaza', 'Mail to stella@evolsior.com', ['chloe'], [
    { think: 'I’ll just forward the invite to Stella.', who: 'chloe' },
    { type: 'Fwd: Conference invite → stella@evolsior.com', who: 'chloe' },
    { stella: 'Thanks, Chloe. I added the conference on March the third to your calendar, nine to five.', to: 'chloe', card: 'Mar 3 · Conference · 09–17' },
  ]),

  S(29, 'health', 'life', 'park', 'lake-path', 'lake', 'Health summary (steps, sleep)', ['walter'], [
    { think: 'The doctor will ask again how I’m sleeping.', who: 'walter' },
    { type: 'how did I sleep this week?', who: 'walter' },
    { stella: 'Seven hours a night on average, and you walked eight thousand four hundred steps a day. Better than last week.', to: 'walter', card: 'Sleep 7h · 8,400 steps/day' },
    { say: 'Ha. Not bad for eighty-one.', who: 'walter' },
  ], { pose: 'walk' }),

  S(30, 'screen-time', 'life', 'park', 'bench-willow', 'park', 'Screen-time goals per app', ['zoe'], [
    { think: 'I’m on that video app way too much…', who: 'zoe' },
    { type: 'how was my screen time this week?', who: 'zoe' },
    { stella: 'You stayed within your forty-five minute limit on five of seven days.', to: 'zoe', card: 'Screen time · 5 of 7 days within limit' },
    { think: 'Five of seven. Okay, that’s actually fine.', who: 'zoe' },
  ], { pose: 'sit' }),

  S(31, 'calendar-drag', 'life', 'skyport', 'rooftop-terrace', 'rooftop', 'Calendar: drag to move', ['sam'], [
    { think: 'The review clashes with lunch. Let’s just drag it.', who: 'sam' },
    { act: 'drag', who: 'sam' },
    { stella: 'Moved to one thirty. Your four o’clock stays free.', to: 'sam', card: 'Review 13:30 · 16:00 free' },
  ], { pose: 'lean' }),

  S(32, 'quiet-night', 'life', 'homes', 'door-adaeze', 'garden', 'No pushes at night', ['adaeze'], [
    { think: 'Twelve hours. Please, let my phone stay quiet today.', who: 'adaeze' },
    { type: 'I’m sleeping until 3pm', who: 'adaeze' },
    { stella: 'Sleep well, Adaeze. No pushes until you’re up — everything waits in your briefing.', to: 'adaeze', card: 'Quiet until 15:00' },
  ]),

  S(33, 'permissions', 'life', 'skyport', 'fountain-east', 'plaza', 'Permissions: ask / notify / auto', ['lucas'], [
    { think: 'I don’t want anything deleted without me knowing.', who: 'lucas' },
    { type: 'always ask me before deleting anything', who: 'lucas' },
    { stella: 'Okay. I’ll always ask you first before deleting anything.', to: 'lucas', card: 'Deleting · Ask first' },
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

  S(36, 'overnight', 'life', 'skyport', 'skybus-stop-2', 'plaza', 'What Stella did overnight', ['yusuf'], [
    { think: 'Let’s see what happened while I slept.', who: 'yusuf' },
    { stella: 'Overnight I sorted nine mails, and I moved your yoga to Friday because of the late meeting.', to: 'yusuf', card: 'Overnight · 9 mails sorted · Yoga → Fri' },
    { think: 'I like this new life.', who: 'yusuf' },
  ]),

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

  S(39, 'homework-no-date', 'students', 'school', 'schoolyard-tree', 'schoolyard', 'Homework without a date', ['leyla'], [
    { think: 'History homework… page forty-five… number three. When is that due?', who: 'leyla' },
    { type: 'History homework p. 45 no. 3', who: 'leyla' },
    { stella: 'Got it — due at your next history lesson, on Wednesday.', to: 'leyla', card: 'History · p. 45 no. 3 · Wed' },
  ], { after: 'due-tomorrow' }),

  S(40, 'homework-autopilot', 'students', 'school', 'schoolyard-tree', 'schoolyard', 'Homework autopilot in your handwriting', ['finn'], [
    { think: 'Did my physics sheet actually get done?', who: 'finn' },
    { type: 'is my physics homework done?', who: 'finn' },
    { stella: 'Page forty-five, number sixteen is solved — in your handwriting, ready in FreeNotes. Have a look before class.', to: 'finn', card: 'Physics · p. 45 no. 16 · ✓ FreeNotes' },
    { think: 'Okay, I’ll actually read it this time.', who: 'finn' },
  ], { after: 'homework-no-date' }),

  S(41, 'quiz', 'students', 'campus', 'campus-lawn', 'campus', 'Flashcards: “Quiz me”', ['tariq', 'hannah'], [
    { say: 'Quiz me on biology. I’m doomed.', who: 'hannah' },
    { type: 'quiz me on biology', who: 'tariq' },
    { stella: 'What does the mitochondrion do?', to: 'tariq', card: 'Biology · card 1 of 12' },
    { say: 'It’s the power plant of the cell!', who: 'hannah' },
    { stella: 'Right — it makes the cell’s energy. Next card.', to: 'tariq' },
    { say: 'Okay. Maybe not doomed.', who: 'hannah' },
  ], { pose: 'sit' }),

  S(42, 'notes-photos', 'students', 'campus', 'library-steps', 'campus', 'Notes from photos → summary + flashcards', ['mei'], [
    { act: 'photo', who: 'mei' },
    { think: 'Four pages of lecture notes. Let’s see.', who: 'mei' },
    { stella: 'Your summary is ready, plus twenty-four flashcards and two open questions. Should I add them to your exam?', to: 'mei', card: 'Summary · 24 cards · 2 questions' },
    { type: 'yes, add them', who: 'mei' },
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

  S(44, 'average', 'students', 'campus', 'campus-cafe', 'cafe', 'Uni grades with ECTS-weighted average', ['jonas'], [
    { think: 'After that last exam… how’s my average now?', who: 'jonas' },
    { type: 'how’s my average?', who: 'jonas' },
    { stella: 'Your ECTS-weighted average is one point eight.', to: 'jonas', card: 'Average 1.8 · 64 ECTS' },
    { act: 'sip', who: 'jonas' },
  ], { pose: 'sit' }),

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

  S(47, 'missed-block', 'students', 'school', 'bike-racks', 'schoolyard', 'Missed study block, rescheduled', ['emma'], [
    { act: 'push', who: 'emma' },
    { stella: 'You missed chemistry study yesterday. Tonight at seven is free — move it there?', to: 'emma', card: 'Chemistry · move to 19:00?' },
    { type: 'yes', who: 'emma' },
  ], { after: 'pe-cancelled' }),

  S(48, 'cards-due', 'students', 'skyport', 'skybus-cabin-2', 'bus', 'Flashcards due', ['zara'], [
    { think: 'Bus ride. Might as well do something useful.', who: 'zara' },
    { stella: 'Twenty-three cards are due today — that’s about ten minutes.', to: 'zara', card: '23 cards due · ~10 min' },
  ], { pose: 'sit' }),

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

  S(53, 'oat-milk', 'life', 'market', 'cafe-counter', 'cafe', 'Lists + memory at work', ['rafa'], [
    { think: 'Oat milk is running low again.', who: 'rafa' },
    { act: 'phone-out', who: 'rafa' },
    { type: 'add 12 oat milk to Monday’s order', who: 'rafa' },
    { stella: 'Added to Monday’s order. You also wanted to ask the supplier about compostable lids.', to: 'rafa', card: 'Monday order · 12 oat milk · lids?' },
    { say: 'Right, the lids. Thanks.', who: 'rafa' },
  ]),

  S(54, 'dripping-tap', 'life', 'market', 'toolhouse-aisle', 'shop', 'Remembers photos + answers questions', ['theo'], [
    { think: 'Washers, washers… which size again?', who: 'theo' },
    { act: 'phone-out', who: 'theo' },
    { type: 'what do I need for the dripping kitchen tap?', who: 'theo' },
    { stella: 'From the photo you took on Sunday: a three-eighths inch washer and some plumber’s tape. Both are on the shelf in front of you.', to: 'theo', card: 'Kitchen tap · 3/8" washer · tape' },
    { say: 'Oh. They really are.', who: 'theo' },
  ]),

  S(55, 'tulip-friday', 'life', 'market', 'florist-counter', 'shop', 'Recurring reminders by voice', ['odile'], [
    { think: 'Mrs Okafor wants white tulips every Friday. I will forget that.', who: 'odile' },
    { act: 'voice-note', who: 'odile' },
    { say: 'Stella, remind me every Friday morning to put white tulips aside for Mrs Okafor.', who: 'odile' },
    { stella: 'Done. Every Friday at eight: white tulips for Mrs Okafor.', to: 'odile', card: 'Every Fri 08:00 · Tulips · Mrs Okafor' },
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
];
