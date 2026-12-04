// Besetzung der Traumwelt „Haven, 2126“. Jede Figur hat ein festes Aussehen und eine feste Stimme (OpenAI TTS).
// Texte englisch; Kommentare deutsch.

export type Voice = 'alloy' | 'ash' | 'ballad' | 'coral' | 'echo' | 'fable' | 'nova' | 'onyx' | 'sage' | 'shimmer' | 'verse' | 'marin' | 'cedar';

export interface Look {
  /** Hautton 0 (sehr hell) … 1 (sehr dunkel) */
  skin: number;
  build: 'slim' | 'average' | 'curvy' | 'heavy' | 'athletic';
  height: number; // Meter
  age: 'child' | 'teen' | 'adult' | 'senior';
  hair: 'short' | 'buzz' | 'long' | 'bun' | 'curly' | 'afro' | 'braids' | 'bald' | 'ponytail' | 'hijab';
  hairColor: string;
  outfit: string; // Kurzbeschreibung, wird vom Charakter-Baukasten in Teile übersetzt
  colors: [string, string, string]; // Ober-, Unterteil, Akzent
  props?: ('phone' | 'coffee' | 'cane' | 'wheelchair' | 'guitar' | 'watering-can' | 'backpack' | 'tote' | 'helmet' | 'tablet' | 'flowers')[];
}

export interface Person {
  id: string;
  name: string;
  look: Look;
  voice: Voice;
  /** Regieanweisung für gpt-4o-mini-tts */
  style: string;
  /** Tonhöhe in Halbtönen (Kinder) */
  pitch?: number;
}

/** Stella: immer dieselbe Stimme, dieselbe Anweisung. */
export const STELLA_VOICE: { voice: Voice; style: string } = {
  voice: 'marin',
  style: 'You are Stella, a calm, warm personal assistant. Speak softly and clearly, friendly and unhurried, with a gentle smile in your voice. Never theatrical.',
};

const p = (id: string, name: string, voice: Voice, style: string, look: Look, pitch?: number): Person => ({ id, name, voice, style, look, pitch });

export const CAST: Person[] = [
  // ── Life ──
  p('devin', 'Devin', 'ash', 'Man in his mid thirties, relaxed, slightly distracted, talking to himself.', { skin: 0.55, build: 'average', height: 1.82, age: 'adult', hair: 'curly', hairColor: '#2a1d14', outfit: 'oversized hoodie, cargo pants, white sneakers', colors: ['#6f8f7a', '#3b3f45', '#f2efe6'], props: ['phone', 'tote'] }),
  p('amara', 'Amara', 'coral', 'Woman around forty, cheerful and practical, Nigerian-British accent.', { skin: 0.85, build: 'curvy', height: 1.66, age: 'adult', hair: 'braids', hairColor: '#120d0a', outfit: 'cardigan over linen dress', colors: ['#d9a35b', '#e8e0d2', '#7a4b2a'], props: ['wheelchair', 'phone'] }),
  p('marco', 'Marco', 'verse', 'Italian man around thirty, warm, a bit nervous and romantic.', { skin: 0.35, build: 'slim', height: 1.78, age: 'adult', hair: 'short', hairColor: '#3a2618', outfit: 'denim jacket, black jeans', colors: ['#5a7aa6', '#1e1f24', '#e7d6c3'], props: ['phone'] }),
  p('jun', 'Jun', 'sage', 'Korean man around thirty, dry humour, gentle.', { skin: 0.3, build: 'athletic', height: 1.75, age: 'adult', hair: 'short', hairColor: '#0e0e10', outfit: 'bomber jacket, wide trousers', colors: ['#2d3a2f', '#c9c2b4', '#e86f4c'] }),
  p('rosa', 'Rosa', 'shimmer', 'Spanish grandmother in her seventies, lively, a little forgetful, laughs easily.', { skin: 0.4, build: 'heavy', height: 1.58, age: 'senior', hair: 'bun', hairColor: '#cfcac4', outfit: 'floral blouse, long skirt', colors: ['#b5527a', '#4b3a5e', '#f3e9dc'], props: ['phone'] }),
  p('kwame', 'Kwame', 'onyx', 'Ghanaian man around forty, confident, a bit stressed, deep voice.', { skin: 0.9, build: 'athletic', height: 1.88, age: 'adult', hair: 'buzz', hairColor: '#0b0907', outfit: 'tailored suit with sneakers', colors: ['#2b3242', '#2b3242', '#ffffff'], props: ['phone'] }),
  p('lena', 'Lena', 'nova', 'German woman around thirty, sleepy morning voice, content.', { skin: 0.12, build: 'slim', height: 1.7, age: 'adult', hair: 'ponytail', hairColor: '#c9a46a', outfit: 'knit sweater, wide trousers', colors: ['#e9dcc6', '#6b6f5a', '#d46b4f'], props: ['coffee', 'phone'] }),
  p('omar', 'Omar', 'echo', 'Egyptian man around 25, easy-going, a little guilty.', { skin: 0.5, build: 'slim', height: 1.76, age: 'adult', hair: 'curly', hairColor: '#1b120c', outfit: 'track jacket, joggers', colors: ['#1f4e5f', '#202124', '#f5c542'], props: ['phone'] }),
  p('priya', 'Priya', 'coral', 'Indian-British woman around 35, quick, witty.', { skin: 0.6, build: 'average', height: 1.62, age: 'adult', hair: 'long', hairColor: '#120c08', outfit: 'blazer over t-shirt, jeans', colors: ['#8c2f39', '#2c3e57', '#f0e6d8'], props: ['phone', 'tablet'] }),
  p('ben', 'Ben', 'ash', 'Australian man around 35, laid back, sighs a lot.', { skin: 0.15, build: 'heavy', height: 1.8, age: 'adult', hair: 'short', hairColor: '#8a5a2b', outfit: 'polo shirt, chinos', colors: ['#3f6e56', '#c8b89a', '#222222'] }),
  p('sofia', 'Sofia', 'shimmer', 'Brazilian woman around 28, nervous before a first date, laughs easily.', { skin: 0.5, build: 'curvy', height: 1.65, age: 'adult', hair: 'curly', hairColor: '#3b2416', outfit: 'cropped jacket, high-waist trousers', colors: ['#e0a96d', '#31473a', '#ffffff'], props: ['coffee', 'phone'] }),
  p('okafor', 'Mrs. Okafor', 'sage', 'Nigerian woman in her fifties, polite, firm, a little tired.', { skin: 0.88, build: 'heavy', height: 1.64, age: 'adult', hair: 'hijab', hairColor: '#0d0a08', outfit: 'long patterned dress, headscarf', colors: ['#1d6f6a', '#e3b04b', '#7a2e3a'], props: ['phone'] }),
  p('ada', 'Ada', 'nova', 'Teenage girl around 15, Nigerian-British, helpful, a bit impatient.', { skin: 0.82, build: 'slim', height: 1.6, age: 'teen', hair: 'afro', hairColor: '#0d0a08', outfit: 'oversized tee, baggy jeans, chunky sneakers', colors: ['#f4f1ea', '#4a6fa5', '#ff7eb3'] }, 1),
  p('hiro', 'Hiro', 'cedar', 'Japanese man around sixty, calm gardener, speaks slowly.', { skin: 0.3, build: 'slim', height: 1.68, age: 'senior', hair: 'short', hairColor: '#8d8d8d', outfit: 'work apron, rolled sleeves, garden boots', colors: ['#5d6b4f', '#4a3c30', '#d9cbb0'], props: ['phone'] }),
  p('gio', 'Gio', 'verse', 'Young man around 25, enthusiastic, hungry.', { skin: 0.35, build: 'average', height: 1.79, age: 'adult', hair: 'short', hairColor: '#2b1a10', outfit: 'vintage windbreaker, shorts', colors: ['#d6573e', '#2f3b4c', '#f2f2f2'] }),
  p('tess', 'Tess', 'nova', 'Irish woman around 25, decisive, a little bossy in a fun way.', { skin: 0.08, build: 'athletic', height: 1.72, age: 'adult', hair: 'long', hairColor: '#b3451f', outfit: 'leather jacket, mini skirt, boots', colors: ['#1c1c1c', '#5b4a7a', '#e8c27a'], props: ['phone'] }),
  p('malik', 'Malik', 'onyx', 'African-American man around 25, joking, easy-going.', { skin: 0.8, build: 'heavy', height: 1.85, age: 'adult', hair: 'braids', hairColor: '#0b0907', outfit: 'varsity jacket, joggers', colors: ['#24395c', '#9c9c9c', '#f4c95d'] }),
  p('yuna', 'Yuna', 'shimmer', 'Young woman around 25, soft-spoken, curious.', { skin: 0.25, build: 'slim', height: 1.6, age: 'adult', hair: 'bun', hairColor: '#1a1410', outfit: 'pastel overshirt, wide jeans', colors: ['#bcd4e6', '#3d4a5c', '#f6d1c1'] }),
  p('tomasz', 'Tomasz', 'cedar', 'Polish craftsman around 45, practical, slightly grumpy but kind.', { skin: 0.15, build: 'heavy', height: 1.84, age: 'adult', hair: 'bald', hairColor: '#7a6a5a', outfit: 'work trousers with knee pads, fleece vest', colors: ['#c76b29', '#3e4248', '#ececec'], props: ['phone'] }),
  p('aisha', 'Aisha', 'coral', 'Somali woman around 30, teasing best friend, warm, loud laugh.', { skin: 0.78, build: 'athletic', height: 1.73, age: 'adult', hair: 'hijab', hairColor: '#0d0a08', outfit: 'sport hijab, running jacket, leggings', colors: ['#2e7d6b', '#1c1c22', '#ff9f68'], props: ['phone'] }),
  p('liam', 'Liam', 'echo', 'Scottish man around 30, a bit wistful.', { skin: 0.1, build: 'slim', height: 1.83, age: 'adult', hair: 'long', hairColor: '#4a3020', outfit: 'flannel shirt, corduroy trousers', colors: ['#8a3b2e', '#5a4b3a', '#e6dccd'], props: ['guitar', 'phone'] }),
  p('grace', 'Grace', 'sage', 'Filipino woman around 50, warm, worried about her elderly mother.', { skin: 0.45, build: 'curvy', height: 1.55, age: 'adult', hair: 'short', hairColor: '#1a1410', outfit: 'linen shirt, garden apron', colors: ['#f0d9a8', '#6e8b5e', '#c75b4a'], props: ['watering-can', 'phone'] }),
  p('mateo', 'Mateo', 'ash', 'Mexican man around 28, locked out again, self-ironic.', { skin: 0.5, build: 'average', height: 1.74, age: 'adult', hair: 'short', hairColor: '#120c08', outfit: 'cap, graphic tee, shorts', colors: ['#f2f2f2', '#2f4f4f', '#e05a47'], props: ['phone'] }),
  p('daniel', 'Daniel', 'cedar', 'Father around forty, Dutch, calm, slightly overwhelmed.', { skin: 0.12, build: 'heavy', height: 1.9, age: 'adult', hair: 'short', hairColor: '#b08a5a', outfit: 'quilted vest, sweater, jeans', colors: ['#40566b', '#d6cbb7', '#2c2c2c'], props: ['phone'] }),
  p('max', 'Max', 'fable', 'Boy around eight, curious, excited.', { skin: 0.12, build: 'slim', height: 1.3, age: 'child', hair: 'short', hairColor: '#c9a46a', outfit: 'rain jacket, shorts, sneakers with lights', colors: ['#f5c542', '#2f4f6f', '#ff6b6b'] }, 4),
  p('nia', 'Nia', 'nova', 'Kenyan woman around 30, caring, organised.', { skin: 0.88, build: 'average', height: 1.7, age: 'adult', hair: 'afro', hairColor: '#0b0907', outfit: 'wrap top, wide linen trousers', colors: ['#e3b04b', '#efe7da', '#2e5e4e'], props: ['phone'] }),
  p('jess', 'Jess', 'shimmer', 'Woman around 30, chatty, American.', { skin: 0.2, build: 'heavy', height: 1.63, age: 'adult', hair: 'ponytail', hairColor: '#5a3a22', outfit: 'oversized denim shirt, leggings', colors: ['#6d8fb5', '#2a2a2a', '#f7c6a3'] }),
  p('elias', 'Elias', 'echo', 'Swedish man around 35, thoughtful, privacy-minded.', { skin: 0.05, build: 'slim', height: 1.86, age: 'adult', hair: 'bun', hairColor: '#d8c08a', outfit: 'turtleneck, long coat', colors: ['#1f2a36', '#8c7b65', '#f2efe9'], props: ['phone'] }),
  p('kenji', 'Kenji', 'cedar', 'Japanese grandfather in his seventies, gentle, slow.', { skin: 0.3, build: 'slim', height: 1.65, age: 'senior', hair: 'short', hairColor: '#e0e0e0', outfit: 'cardigan, pressed trousers, sun hat', colors: ['#8b9a7a', '#4a4a4a', '#f2e8d5'], props: ['phone'] }),
  p('hana', 'Hana', 'fable', 'Girl around seven, bright, impatient for the picnic.', { skin: 0.3, build: 'slim', height: 1.22, age: 'child', hair: 'ponytail', hairColor: '#120c08', outfit: 'yellow dress, rubber boots', colors: ['#f7d354', '#79b4a9', '#e86f8a'] }, 5),
  p('fatima', 'Fatima', 'coral', 'Moroccan woman around 40, commuter, calm, curious.', { skin: 0.5, build: 'average', height: 1.67, age: 'adult', hair: 'hijab', hairColor: '#120c08', outfit: 'trench coat, headscarf, loafers', colors: ['#c2a27c', '#7d3c4a', '#f2f0eb'], props: ['phone', 'tote'] }),
  p('bigjoe', 'Big Joe', 'onyx', 'Jamaican sanitation worker in his fifties, big laugh, booming voice.', { skin: 0.85, build: 'heavy', height: 1.9, age: 'adult', hair: 'bald', hairColor: '#0b0907', outfit: 'hi-vis sanitation overalls, gloves', colors: ['#ff8a1f', '#2d3e50', '#d7ff3d'], props: ['phone'] }),
  p('carla', 'Carla', 'nova', 'Portuguese sanitation worker around 30, quick, teasing.', { skin: 0.35, build: 'athletic', height: 1.68, age: 'adult', hair: 'ponytail', hairColor: '#2b1a10', outfit: 'hi-vis sanitation overalls, cap', colors: ['#ff8a1f', '#2d3e50', '#d7ff3d'] }),
  p('raj', 'Raj', 'verse', 'Indian delivery driver around 30, busy, cheerful.', { skin: 0.65, build: 'average', height: 1.74, age: 'adult', hair: 'short', hairColor: '#0b0907', outfit: 'courier uniform, cap', colors: ['#3a5ba0', '#2a2a2a', '#ffd23f'], props: ['phone'] }),
  p('chloe', 'Chloe', 'shimmer', 'French woman around 30, efficient office worker.', { skin: 0.1, build: 'slim', height: 1.69, age: 'adult', hair: 'short', hairColor: '#1a1410', outfit: 'cream blazer, black trousers', colors: ['#efe6d6', '#1e1e1e', '#b3263b'], props: ['phone', 'coffee'] }),
  p('walter', 'Walter', 'cedar', 'English gentleman in his eighties, slow, amused.', { skin: 0.1, build: 'average', height: 1.74, age: 'senior', hair: 'short', hairColor: '#f0f0f0', outfit: 'tweed jacket, flat cap', colors: ['#7a6a4f', '#5a5a5a', '#c9b38a'], props: ['cane', 'phone'] }),
  p('zoe', 'Zoe', 'nova', 'Teen girl around 16, a little embarrassed, honest.', { skin: 0.4, build: 'average', height: 1.64, age: 'teen', hair: 'long', hairColor: '#6b3a8a', outfit: 'cropped hoodie, cargo skirt, platform shoes', colors: ['#c6b3e6', '#2f2f3a', '#9ae6b4'] , props: ['phone'] }, 1),
  p('sam', 'Sam', 'sage', 'Designer around 35, non-binary, calm, precise.', { skin: 0.6, build: 'slim', height: 1.72, age: 'adult', hair: 'buzz', hairColor: '#d1c3ff', outfit: 'boxy shirt, wide pleated trousers', colors: ['#f4f1ea', '#283845', '#ff7eb3'], props: ['tablet', 'phone'] }),
  p('adaeze', 'Adaeze', 'coral', 'Nigerian nurse around 35, exhausted after a night shift, soft voice.', { skin: 0.86, build: 'curvy', height: 1.7, age: 'adult', hair: 'braids', hairColor: '#0b0907', outfit: 'scrubs under a long cardigan', colors: ['#6fa8a0', '#6fa8a0', '#e9e1d5'], props: ['phone'] }),
  p('lucas', 'Lucas', 'echo', 'Brazilian man around 40, careful, a bit anxious.', { skin: 0.55, build: 'heavy', height: 1.77, age: 'adult', hair: 'curly', hairColor: '#2a1d14', outfit: 'linen shirt, chinos', colors: ['#d8c3a5', '#4b5d67', '#1f1f1f'], props: ['phone'] }),
  p('ines', 'Ines', 'shimmer', 'Spanish mother around forty, busy, kind.', { skin: 0.3, build: 'average', height: 1.66, age: 'adult', hair: 'long', hairColor: '#2b1a10', outfit: 'striped top, wide jeans', colors: ['#f2f2f2', '#355070', '#e56b6f'], props: ['coffee', 'phone'] }),
  p('paul', 'Paul', 'ash', 'German father around forty, a bit absent-minded.', { skin: 0.12, build: 'average', height: 1.83, age: 'adult', hair: 'short', hairColor: '#6b5a48', outfit: 'zip sweater, jeans', colors: ['#5c6f68', '#2a2f3a', '#f0e8dc'] }),
  p('yusuf', 'Yusuf', 'onyx', 'Turkish father around 45, tired, a lot on his mind, relieved when it is sorted.', { skin: 0.4, build: 'heavy', height: 1.8, age: 'adult', hair: 'short', hairColor: '#3a3a3a', outfit: 'wool coat, scarf', colors: ['#3d3d47', '#2a2a2a', '#c94f3d'], props: ['phone'] }),

  // ── Students ──
  p('mia', 'Mia', 'nova', 'Teen girl around 15, German, organised, a little stressed.', { skin: 0.1, build: 'slim', height: 1.62, age: 'teen', hair: 'ponytail', hairColor: '#c9a46a', outfit: 'school hoodie, jeans, backpack', colors: ['#9fb8ad', '#3a4a6b', '#ffffff'], props: ['backpack', 'phone'] }, 1.5),
  p('jayden', 'Jayden', 'verse', 'Teen boy around 15, Black British, confident, helpful.', { skin: 0.82, build: 'athletic', height: 1.74, age: 'teen', hair: 'afro', hairColor: '#0b0907', outfit: 'track top, tapered joggers', colors: ['#1f3b73', '#1a1a1a', '#f4f4f4'], props: ['backpack', 'phone'] }, 1),
  p('leyla', 'Leyla', 'shimmer', 'Teen girl around 15, Turkish-German, chatty.', { skin: 0.4, build: 'average', height: 1.6, age: 'teen', hair: 'long', hairColor: '#1a1410', outfit: 'denim jacket, plaid skirt', colors: ['#6d8fb5', '#7a3e3e', '#f2efe6'], props: ['backpack', 'phone'] }, 1.5),
  p('finn', 'Finn', 'fable', 'Teen boy around 14, sleepy, laid back.', { skin: 0.08, build: 'heavy', height: 1.68, age: 'teen', hair: 'curly', hairColor: '#b3451f', outfit: 'oversized tee, shorts, high socks', colors: ['#f2c14e', '#3d405b', '#ffffff'], props: ['backpack', 'phone'] }, 2),
  p('zara', 'Zara', 'nova', 'Student around 19, Somali-Swedish, dramatic about grades, then overjoyed.', { skin: 0.4, build: 'average', height: 1.68, age: 'adult', hair: 'long', hairColor: '#1a1410', outfit: 'puffer vest, hoodie, jeans', colors: ['#3d5a80', '#98c1d9', '#ee6c4d'], props: ['phone', 'backpack'] }),
  p('noah', 'Noah', 'echo', 'Teen boy around 15, hopeful.', { skin: 0.5, build: 'slim', height: 1.7, age: 'teen', hair: 'short', hairColor: '#2a1d14', outfit: 'windbreaker, cargo pants', colors: ['#2e8b57', '#333333', '#f7f7f7'], props: ['helmet', 'phone'] }, 1.5),
  p('emma', 'Emma', 'coral', 'Teen girl around 15, practical, sarcastic.', { skin: 0.2, build: 'athletic', height: 1.65, age: 'teen', hair: 'short', hairColor: '#3b2416', outfit: 'cycling jacket, leggings', colors: ['#e76f51', '#264653', '#e9c46a'], props: ['helmet', 'backpack', 'phone'] }, 1.5),
  p('tariq', 'Tariq', 'ash', 'Pakistani-British student around 20, focused.', { skin: 0.6, build: 'slim', height: 1.78, age: 'adult', hair: 'short', hairColor: '#0b0907', outfit: 'knit vest over shirt, trousers', colors: ['#7f5539', '#e6ccb2', '#283618'], props: ['phone', 'backpack'] }),
  p('hannah', 'Hannah', 'nova', 'German student around 20, quick, competitive.', { skin: 0.08, build: 'curvy', height: 1.7, age: 'adult', hair: 'curly', hairColor: '#d8c08a', outfit: 'university sweatshirt, jeans', colors: ['#5a189a', '#2b2d42', '#f8f9fa'] }),
  p('mei', 'Mei', 'sage', 'Chinese student around 21, calm, methodical.', { skin: 0.25, build: 'slim', height: 1.6, age: 'adult', hair: 'bun', hairColor: '#0b0907', outfit: 'long cardigan, tote bag, glasses', colors: ['#cdb4db', '#1d3557', '#f1faee'], props: ['tote', 'phone'] }),
  p('lucia', 'Lucía', 'shimmer', 'Colombian student around 22, worried but upbeat.', { skin: 0.5, build: 'average', height: 1.64, age: 'adult', hair: 'long', hairColor: '#2a1d14', outfit: 'cropped puffer, wide jeans', colors: ['#ffb4a2', '#3a506b', '#ffffff'], props: ['phone', 'backpack'] }),
  p('stellaf', 'Stella F.', 'coral', 'Greek student around 22, supportive friend, jokes that she has the same name.', { skin: 0.3, build: 'heavy', height: 1.66, age: 'adult', hair: 'curly', hairColor: '#1a1410', outfit: 'oversized blazer, band tee', colors: ['#2a2a2a', '#d9d9d9', '#ff7eb3'] }),
  p('jonas', 'Jonas', 'echo', 'Austrian student around 23, anxious the night before an exam, calms down.', { skin: 0.1, build: 'average', height: 1.85, age: 'adult', hair: 'short', hairColor: '#8a6a4a', outfit: 'overshirt, chinos', colors: ['#6b705c', '#cb997e', '#ffe8d6'], props: ['coffee', 'phone'] }),
  p('amir', 'Amir', 'verse', 'Iranian student around 22, busy, grateful.', { skin: 0.45, build: 'slim', height: 1.77, age: 'adult', hair: 'curly', hairColor: '#120c08', outfit: 'bomber jacket, black jeans', colors: ['#3a5a40', '#1b1b1b', '#dad7cd'], props: ['phone', 'backpack'] }),
  p('kai', 'Kai', 'ash', 'Student around 21, Hawaiian, laid back.', { skin: 0.55, build: 'heavy', height: 1.8, age: 'adult', hair: 'long', hairColor: '#120c08', outfit: 'hawaiian shirt, shorts', colors: ['#2a9d8f', '#e9c46a', '#264653'], props: ['phone'] }),
  p('sara', 'Sara', 'nova', 'Swedish student around 21, hurried.', { skin: 0.05, build: 'slim', height: 1.74, age: 'adult', hair: 'long', hairColor: '#e8d8a8', outfit: 'trench coat, sneakers', colors: ['#d4a373', '#22223b', '#fefae0'], props: ['backpack'] }),
  p('kofi', 'Kofi', 'verse', 'Ghanaian apprentice mechanic around 17, eager.', { skin: 0.9, build: 'athletic', height: 1.76, age: 'teen', hair: 'buzz', hairColor: '#0b0907', outfit: 'work overalls tied at waist, t-shirt', colors: ['#264653', '#f4a261', '#ffffff'], props: ['phone'] }, 0.5),
  p('brigitte', 'Brigitte', 'sage', 'Workshop master around fifty, Austrian, dry, kind.', { skin: 0.15, build: 'heavy', height: 1.7, age: 'adult', hair: 'short', hairColor: '#9a9a9a', outfit: 'work jacket, safety glasses on head', colors: ['#3d5a80', '#293241', '#ee6c4d'] }),
  p('teodor', 'Teodor', 'fable', 'Polish neighbour around 45, friendly, delighted to be remembered.', { skin: 0.15, build: 'average', height: 1.8, age: 'adult', hair: 'short', hairColor: '#6b4f3a', outfit: 'cardigan, chinos', colors: ['#c9b79c', '#3a4a5c', '#f2efe6'] }),
  p('nora', 'Nora', 'shimmer', 'Woman around 35, sceptical about tech, curious, open to being convinced.', { skin: 0.3, build: 'average', height: 1.68, age: 'adult', hair: 'long', hairColor: '#3b2a20', outfit: 'linen shirt, jeans', colors: ['#e6ece6', '#3a4a5c', '#f2b5c4'] }),
  // ── in den Läden und Restaurants (Modelle: MPFB-Statisten, siehe people.json) ──
  p('nadia', 'Nadia', 'coral', 'Woman in her thirties, friendly, a little rushed, buying bread for a brunch.', { skin: 0.3, build: 'average', height: 1.68, age: 'adult', hair: 'long', hairColor: '#3b2a20', outfit: 'light trench coat, jeans', colors: ['#d8cfc4', '#3a4a5c', '#f2efe6'], props: ['phone', 'tote'] }),
  p('bea', 'Bea', 'shimmer', 'Woman around thirty, warm, organised, slightly amused.', { skin: 0.7, build: 'average', height: 1.7, age: 'adult', hair: 'curly', hairColor: '#120c08', outfit: 'linen shirt, wide trousers', colors: ['#f2efe6', '#6f8a78', '#e6a07a'], props: ['phone'] }),
  p('sami', 'Sami', 'echo', 'Man around thirty, cheerful, a bit guilty about money.', { skin: 0.35, build: 'average', height: 1.78, age: 'adult', hair: 'short', hairColor: '#1a1410', outfit: 'knit sweater, chinos', colors: ['#9a8a74', '#2e3238', '#ffffff'], props: ['phone'] }),
  p('rafa', 'Rafa', 'ash', 'Barista in his late twenties, calm, focused, friendly.', { skin: 0.4, build: 'slim', height: 1.76, age: 'adult', hair: 'short', hairColor: '#120c08', outfit: 'apron over a white tee', colors: ['#2f3b35', '#2e3238', '#cfe3c8'], props: ['phone'] }),
  p('theo', 'Theo', 'verse', 'Man in his forties, practical, mildly lost in a hardware store.', { skin: 0.15, build: 'heavy', height: 1.8, age: 'adult', hair: 'short', hairColor: '#6b4f3a', outfit: 'quilted vest, flannel shirt', colors: ['#3d5a80', '#c9b79c', '#e8a56a'], props: ['phone'] }),
  p('odile', 'Odile', 'sage', 'Florist around fifty, French, warm, busy.', { skin: 0.1, build: 'average', height: 1.66, age: 'adult', hair: 'bun', hairColor: '#8a7a6a', outfit: 'linen apron, rolled sleeves', colors: ['#e6ece6', '#6f8a78', '#f2b5c4'], props: ['phone', 'flowers'] }),
  p('ali', 'Ali', 'ash', 'Student around 20, relaxed, a little behind on planning.', { skin: 0.6, build: 'athletic', height: 1.8, age: 'adult', hair: 'short', hairColor: '#0b0907', outfit: 'hoodie, cargo pants', colors: ['#6f8f7a', '#3b3f45', '#f2efe6'], props: ['phone', 'backpack'] }),
  p('ruby', 'Ruby', 'nova', 'Student around 20, quick, a bit nervous about presenting.', { skin: 0.25, build: 'slim', height: 1.64, age: 'adult', hair: 'ponytail', hairColor: '#9c4a2a', outfit: 'cardigan, jeans', colors: ['#cdb4db', '#1d3557', '#f1faee'], props: ['tote'] }),
];

export const castById = new Map(CAST.map((c) => [c.id, c]));
