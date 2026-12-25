import { save } from './core.js';
const T = {
  goal: ['3 LAPS. FINISH FIRST.', '3 TUR. İLK SEN BİTİR.'], race: ['START RACE', 'YARIŞA BAŞLA'], rRed: ['SHOOT RED', 'KIRMIZIYI VUR'], rCy: ['RIDE CYAN', 'TURKUAZDAN GEÇ'], rYe: ['DODGE STRIPES', 'ŞERİTTEN KAÇ'],
  d0: ['EASY', 'KOLAY'], d1: ['MEDIUM', 'ORTA'], d2: ['HARD', 'ZOR'], b0: ['SPEED', 'HIZ'], b1: ['TURNING', 'DÖNÜŞ'], b2: ['SHIELD', 'KALKAN'],
  redfang: ['RED FANG', 'KIZIL DİŞ'], razorfin: ['RAZORFIN', 'JİLET'], wasp: ['WASP', 'YABAN ARISI'], ripper: ['RIPPER', 'YIRTICI'], skewer: ['SKEWER', 'ŞİŞ'], ironox: ['IRON OX', 'DEMİR ÖKÜZ'],
  rattlers: ['TWIN RATTLERS', 'İKİZ TAKIRTI'], scrapshot: ['SCRAPSHOT', 'HURDA SAÇMA'], bursts: ['TRIPLE STING', 'ÜÇLÜ İĞNE'], rotary: ['ROTARY GUN', 'DÖNER MAKİNELİ'], spikes: ['SPIKE DRIVER', 'KAZIK ÇAKAN'], cannons: ['HEAVY CANNONS', 'AĞIR TOPLAR'],
  fire: ['FIRE', 'ATEŞ'], boost: ['BOOST', 'TURBO'], test: ['TEST FIRE', 'ATEŞ DENE'], reload: ['RELOAD', 'DOLUYOR'],
  go: ['GO!', 'BAS!'], hot: ['OVERHEATED', 'MOTOR ISINDI'], lap: ['LAP {0}', 'TUR {0}'], last: ['LAST LAP!', 'SON TUR!'], wreck: ['WIPEOUT', 'DEVRİLDİN'], drop: ['TOO SLOW!', 'YAVAŞ KALDIN!'], ko: ['{0} IS OUT', '{0} DEVRİLDİ'], jam: ['TRAP JAMMED', 'TUZAK DURDU'],
  saw: ['SAW', 'TESTERE'], press: ['CRUSHER', 'PRES'], flame: ['FLAME JET', 'ALEV'], hammer: ['HAMMER', 'ÇEKİÇ'], vortex: ['FIRE WHIRL', 'ATEŞ HORTUMU'], wind: ['CROSSWIND', 'YAN RÜZGÂR'], mine: ['MINES', 'MAYIN'], gap: ['GAP', 'BOŞLUK'],
  cL: ['LEFT', 'SOLA'], cR: ['RIGHT', 'SAĞA'], cGap: ['KEEP SPEED', 'HIZINI KORU'], cOk: ['CLEAR', 'YOL AÇIK'],
  hSteer: ['SLIDE TO STEER', 'KAYDIR, YÖN VER'], hSteerK: ['A  D   STEER', 'A  D   YÖN VER'], hFire: ['HOLD FIRE', 'ATEŞE BASILI TUT'], hFireK: ['HOLD SPACE   FIRE', 'BOŞLUK TUŞUNU TUT   ATEŞ'], hBoost: ['HOLD BOOST', 'TURBOYA BASILI TUT'], hBoostK: ['HOLD SHIFT   BOOST', 'SHIFT BASILI TUT   TURBO'],
  win: ['YOU WIN!', 'KAZANDIN!'], place: ['{0} PLACE', '{0} OLDUN'], best: ['NEW BEST', 'YENİ REKOR'], again: ['RACE AGAIN', 'YİNE YARIŞ'], garage: ['GARAGE', 'GARAJ'], laps: ['LAPS', 'TURLAR'], time: ['TIME', 'SÜRE'], bl: ['BEST LAP', 'EN İYİ TUR'], hits: ['HITS', 'İSABET'], kos: ['KNOCKOUTS', 'DEVİRME'],
  paused: ['PAUSED', 'DURAKLADI'], resume: ['RESUME', 'DEVAM'], restart: ['RESTART', 'BAŞTAN'], no: ['NOT RACED YET', 'HENÜZ YARIŞMADI'],
  kSteer: ['STEER', 'YÖN'], kAir: ['AIRBRAKE', 'HAVA FRENİ'], kBrake: ['BRAKE', 'FREN'], kPause: ['PAUSE', 'DURAKLAT'], sound: ['Sound', 'Ses'], full: ['Fullscreen', 'Tam ekran'], kSpace: ['SPACE', 'BOŞLUK'],
  noGl: ['This game needs WebGL 2. Please update your browser or turn on hardware acceleration.', 'Bu oyun WebGL 2 ister. Tarayıcını güncelle ya da donanım hızlandırmayı aç.'],
};
export const tr = () => save.lang === 'tr';
export const t = (k, a) => { const q = T[k]; return q ? q[tr() ? 1 : 0].replace('{0}', a) : k; };
export const ord = n => (tr() ? n + '.' : n + (['ST', 'ND', 'RD'][n - 1] || 'TH'));
export const clock = s => { const c = Math.round(s * 100), m = Math.floor(c / 6000), r = (c - m * 6000) / 100; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2).replace('.', tr() ? ',' : '.'); };
const W = { hit: ['KLANG!', 'KLANK!'], wreck: ['KABOOM!', 'GÜÜM!'], shred: ['SKREEE!', 'CIRRR!'], slam: ['CRUNCH!', 'ÇATIR!'], bonk: ['BONK!', 'DANN!'], scorch: ['FWOOSH!', 'FOŞŞŞ!'], swirl: ['WHOOOO!', 'VUUUU!'], mine: ['BLAM!', 'BAMM!'], jam: ['KRAK!', 'ÇATT!'], bump: ['THUD!', 'DAN!'], land: ['WHUMP!', 'PATT!'], shout: ['HRAAAGH!', 'HRAAAH!'] };
export const word = k => W[k][tr() ? 1 : 0];
// every letter the torn face needs during a race, in the language in use
export const loud = () => { const i = tr() ? 1 : 0; return Object.values(W).map(w => w[i]).join('') + ['hot', 'lap', 'last', 'wreck', 'drop', 'ko', 'jam', 'redfang', 'razorfin', 'wasp', 'ripper', 'skewer', 'ironox'].map(k => T[k][i]).join('').replace(/[{}]/g, ''); };
