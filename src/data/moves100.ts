import type { HitHeight, MoveCategory } from '../engine/types.ts';

export type CatalogCategory =
  | 'PUNCH'
  | 'KICK'
  | 'MOVING'
  | 'AIR'
  | 'LOW'
  | 'HEAVY'
  | 'SPECIAL'
  | 'THROW'
  | 'SUPER'
  | 'FINISHER';

export interface CatalogMoveDef {
  id: string;
  index: number;
  name: string;
  category: CatalogCategory;
  engineCategory: MoveCategory;
  input: string;
  height: HitHeight;
  damage: number;
  startup: number;
  active: number;
  recovery: number;
  onHit: number;
  onBlock: number;
  pushback: number;
  animationId: string;
  tags: string[];
  description: string;
}

type RawMove = [
  name: string,
  input: string,
  height: HitHeight,
  damage: number,
  startup: number,
  active: number,
  recovery: number,
  onHit: number,
  onBlock: number,
  pushback: number,
  tags: string[],
  description: string
];

const CAT_ENGINE: Record<CatalogCategory, MoveCategory> = {
  PUNCH: 'NORMAL',
  KICK: 'NORMAL',
  MOVING: 'SPECIAL',
  AIR: 'NORMAL',
  LOW: 'NORMAL',
  HEAVY: 'SPECIAL',
  SPECIAL: 'SPECIAL',
  THROW: 'THROW',
  SUPER: 'SUPER',
  FINISHER: 'FINISHER'
};

const RAW_BY_CATEGORY: Record<CatalogCategory, RawMove[]> = {
  PUNCH: [
    ['Flash Jab', '1', 'HIGH', 7, 10, 3, 12, 6, 1, 0.45, ['starter', 'cancel'], 'Błyskawiczny cios prosty lewą ręką.'],
    ['Twin Straight', '2', 'MID', 12, 12, 3, 15, 5, -4, 0.52, ['mid', 'cancel'], 'Klasyczny prawy krzyżowy w korpus.'],
    ['Solar Uppercut', 'D+2', 'MID', 15, 15, 3, 24, 14, -13, 0.35, ['launcher'], 'Wybijający podbródkowy pod juggling.'],
    ['Viper Hook', 'B+2', 'MID', 12, 13, 3, 17, 6, -5, 0.50, ['cancel', 'tracking'], 'Sierpowy średni z lekkim obrotem bioder.'],
    ['Piston Cross', 'F+1', 'MID', 10, 11, 3, 14, 5, -3, 0.48, ['poke', 'cancel'], 'Szybki cios tłokowy z krokiem w przód.'],
    ['Iron Palm Thrust', 'B+1', 'MID', 11, 12, 3, 15, 6, -4, 0.55, ['pushback'], 'Otwarta dłoń odpychająca przeciwnika.'],
    ['Lightning Backfist', '4', 'HIGH', 14, 12, 3, 17, 7, -3, 0.55, ['ch-launcher'], 'Odwrócona pięść wybijająca na kontrze.'],
    ['Body Liver Hook', 'D+1', 'MID', 8, 11, 3, 14, 5, -3, 0.44, ['crouch', 'cancel'], 'Niski hak na wątrobę z uniknięciem High.'],
    ['Guard Break Palm', 'F+1+2', 'MID', 16, 19, 4, 21, 9, -2, 0.60, ['chip', 'wallSplat'], 'Mocna dłoń łamiąca gardę przy ścianie.'],
    ['Dragon Fist Strike', 'DF+1', 'MID', 13, 13, 3, 16, 6, -5, 0.50, ['cancel', 'mid'], 'Dynamiczne uderzenie pięścią smoka.']
  ],
  KICK: [
    ['Low Shin Kick', '3', 'LOW', 9, 14, 3, 18, 1, -12, 0.35, ['low', 'cancel'], 'Szybkie kopnięcie w goleń rywala.'],
    ['Snap Front Kick', 'F+3', 'MID', 12, 13, 3, 17, 5, -6, 0.58, ['spacing'], 'Proste kopnięcie utrzymujące dystans.'],
    ['Cyclone Roundhouse', '4', 'HIGH', 14, 12, 3, 17, 7, -3, 0.55, ['ch-launcher', 'spin'], 'Okrężne kopnięcie na głowę.'],
    ['Axe Heel Drop', 'D+4', 'MID', 15, 17, 4, 22, 18, -11, 0.40, ['knockdown', 'wallSplat'], 'Opuszczające kopnięcie piętą z góry.'],
    ['Crescent High Kick', 'B+4', 'HIGH', 13, 13, 3, 18, 9, -3, 0.52, ['wallSplat', 'spin'], 'Sierpowe kopnięcie łukowe.'],
    ['Spinning Back Kick', 'B+3', 'MID', 15, 15, 3, 21, 12, -10, 0.62, ['wallSplat', 'spin'], 'Kopnięcie z półobrotu w splot słoneczny.'],
    ['Tornado Double Kick', 'UF+4', 'HIGH', 16, 15, 4, 22, 14, -9, 0.50, ['spin', 'multi'], 'Podwójny obrót w powietrzu.'],
    ['Knee Thrust Check', 'DF+3', 'MID', 13, 13, 3, 17, 6, -5, 0.48, ['mid', 'knee'], 'Twarde uderzenie kolanem na dystansie.'],
    ['Side Push Kick', 'F+4', 'MID', 14, 14, 3, 19, 8, -8, 0.68, ['pushback', 'wallSplat'], 'Odrzucające kopnięcie boczne.'],
    ['Meteor Dropkick', 'FF+4', 'MID', 18, 19, 4, 25, 22, -12, 0.42, ['knockdown', 'air'], 'Latający dropkick obiema nogami.']
  ],
  MOVING: [
    ['Running Jab', 'F+1 (ruch)', 'HIGH', 8, 10, 3, 12, 7, 1, 0.45, ['moving', 'cancel'], 'Płynny jab wyprowadzany w marszu do przodu.'],
    ['Dash Lariat', 'FF+2', 'MID', 16, 15, 4, 21, 7, -9, 0.55, ['moving', 'wallSplat', 'armor'], 'Rozpędzony lariat przenoszący pęd dashu.'],
    ['Step-In Upper', 'FF+1', 'MID', 14, 14, 3, 22, 13, -12, 0.36, ['moving', 'launcher'], 'Podbródkowy z naskokiem podczas sprintu.'],
    ['Slide Tackle', 'FF+3', 'LOW', 13, 17, 4, 24, 18, -16, 0.30, ['moving', 'low', 'knockdown'], 'Niski wślizg pod ciosami High.'],
    ['Backdash Counter Palm', 'BB+2', 'MID', 14, 14, 3, 19, 10, -8, 0.52, ['moving', 'whiff'], 'Błyskawiczna kontra wychodząca z backdashu.'],
    ['Sidestep Hook', 'SS+2', 'MID', 13, 12, 3, 17, 8, -5, 0.48, ['moving', 'sidestep'], 'Cios po uniku 3D łapiący liniowe ataki.'],
    ['Sidestep Sweep', 'SS+3', 'LOW', 13, 17, 4, 23, 20, -15, 0.32, ['moving', 'sidestep', 'low'], 'Podcięcie wyprowadzone w ruchu bocznym.'],
    ['Flying Knee Dash', 'FF+4', 'MID', 15, 13, 4, 20, 12, -9, 0.46, ['moving', 'knee', 'wallSplat'], 'Wyskakujące kolano prosto z biegu.'],
    ['Charging Shoulder', 'F+2+3', 'MID', 17, 16, 4, 23, 16, -12, 0.58, ['moving', 'armor', 'wallSplat'], 'Biegowy atak barkiem przebijający presję.'],
    ['Momentum Elbow', 'SS+1', 'MID', 11, 11, 3, 15, 6, -4, 0.50, ['moving', 'sidestep', 'cancel'], 'Łokieć wyprowadzany podczas kroku w bok.']
  ],
  AIR: [
    ['Jump Straight', 'W + 1', 'HIGH', 8, 9, 4, 12, 8, -2, 0.42, ['air', 'cancel'], 'Szybki cios prosty w wyskoku.'],
    ['Air Hook', 'W + 2', 'MID', 12, 11, 4, 14, 10, -4, 0.45, ['air'], 'Sierpowy powietrzny do walki w locie.'],
    ['Flying Side Kick', 'UF + 4', 'MID', 14, 12, 5, 16, 14, -6, 0.52, ['air', 'wallSplat'], 'Klasyczne kopnięcie boczne w locie.'],
    ['Dive Heel Stomp', 'UF + 3', 'MID', 13, 12, 5, 17, 12, -7, 0.40, ['air', 'knockdown'], 'Stomp piętą z opadającego skoku.'],
    ['Air Crescent', 'UB + 4', 'HIGH', 11, 11, 4, 14, 10, -3, 0.48, ['air', 'spin'], 'Defensywne kopnięcie łukowe przy skoku w tył.'],
    ['Meteor Air Elbow', 'W + F+2', 'MID', 15, 13, 5, 18, 16, -8, 0.44, ['air', 'knockdown'], 'Ciężkie spadające uderzenie łokciem.'],
    ['Spiral Air Kick', 'UF + 3+4', 'MID', 16, 14, 5, 19, 18, -9, 0.46, ['air', 'spin', 'wallSplat'], 'Spiralny atak obrotowy w pełnym wyskoku.'],
    ['Rising Air Knee', 'U + 2', 'MID', 13, 10, 4, 15, 12, -8, 0.42, ['air', 'knee'], 'Wznoszące kolano przeciwko skaczącym.'],
    ['Sky Axe Drop', 'U + 4', 'MID', 14, 13, 5, 18, 15, -7, 0.40, ['air', 'overhead'], 'Atak piętą spadający prosto na gardę.'],
    ['Apex Finisher Slash', 'UF + O', 'MID', 20, 14, 5, 22, 22, -12, 0.50, ['air', 'ex', 'wallSplat'], 'Powietrzne cięcie EX kończące juggle.']
  ],
  LOW: [
    ['Ankle Tap', 'D+3', 'LOW', 7, 12, 3, 16, 2, -11, 0.35, ['low', 'crouch'], 'Szybkie trącenie kostki przerywające ruch.'],
    ['Low Dragon Sweep', 'DB+3', 'LOW', 14, 19, 3, 24, 22, -16, 0.30, ['low', 'knockdown'], 'Szerokie podcięcie obalające rywala.'],
    ['Crouch Palm', 'D+1', 'MID', 7, 11, 3, 14, 5, -3, 0.45, ['crouch', 'cancel'], 'Bezpieczne sprawdzenie z niskiej pozycji.'],
    ['Chair-Leg Sweep', 'DF+3', 'LOW', 14, 19, 3, 25, 22, -16, 0.30, ['low', 'knockdown'], 'Biurowe podcięcie nogą z mocnym odrzutem.'],
    ['Toe Breaker', 'D+4 (szybki)', 'LOW', 9, 13, 3, 18, 3, -12, 0.36, ['low'], 'Szybkie kopnięcie w palce stopy.'],
    ['Low Spin Hook', 'DB+4', 'LOW', 13, 17, 4, 23, 16, -15, 0.34, ['low', 'spin'], 'Niskie kopnięcie hakowe z obrotem.'],
    ['Hellslide', 'F+3 (niski)', 'LOW', 14, 18, 4, 24, 20, -17, 0.30, ['low', 'knockdown', 'moving'], 'Długi wślizg zabójcy cienia.'],
    ['Under-Desk Kick', '3 (kuc)', 'LOW', 9, 14, 3, 18, 1, -12, 0.35, ['low', 'crouch'], 'Krótkie kopnięcie spod biurka.'],
    ['Shin Cutter', 'DF+1 (niski)', 'LOW', 10, 14, 3, 19, 4, -13, 0.35, ['low', 'cancel'], 'Ciągnące cięcie piszczela pod mix-up.'],
    ['Earthquake Low', 'D+2+3', 'LOW', 16, 21, 4, 27, 24, -18, 0.32, ['low', 'knockdown'], 'Potężne uderzenie w ziemię przewracające rywala.']
  ],
  HEAVY: [
    ['Shattering Elbow', 'F+2', 'MID', 16, 15, 3, 20, 5, -8, 0.55, ['heavy', 'wallSplat'], 'Potężny łokieć wbijający w ścianę.'],
    ['Overtime Lariat', 'F+2 (Marcus)', 'MID', 16, 16, 4, 21, 6, -9, 0.55, ['heavy', 'armor', 'wallSplat'], 'Pancerne uderzenie ramieniem.'],
    ['Reaper Overhead', 'F+2 (Vex)', 'MID', 16, 19, 4, 22, 18, -11, 0.35, ['heavy', 'overhead', 'knockdown'], 'Ciężki cios z góry łamiący niski blok.'],
    ['Haymaker Crush', 'B+1+2', 'HIGH', 19, 18, 4, 24, 20, -6, 0.62, ['heavy', 'wallSplat'], 'Obszerny sierp na głowę z dużym zasięgiem.'],
    ['Hammerfist Smash', 'F+1+2 (ciężki)', 'MID', 17, 17, 4, 22, 16, -10, 0.48, ['heavy', 'knockdown'], 'Uderzenie młotkowe z góry.'],
    ['Twin Palm Cannon', 'B+2+3', 'MID', 18, 17, 4, 23, 18, -11, 0.70, ['heavy', 'pushback', 'wallSplat'], 'Podwójne pchnięcie dłońmi na pół areny.'],
    ['Titan Headbutt', 'F+3+4', 'MID', 16, 16, 3, 21, 14, -10, 0.52, ['heavy', 'armor'], 'Twarde uderzenie głową w zwarciu.'],
    ['Concrete Knee', 'DF+4', 'MID', 17, 15, 3, 22, 15, -11, 0.46, ['heavy', 'knee', 'wallSplat'], 'Miażdżące kolano w tułów.'],
    ['Iron Back-Chop', 'B+2 (ciężki)', 'MID', 15, 16, 3, 20, 12, -9, 0.52, ['heavy', 'spin'], 'Tnące uderzenie kantem dłoni.'],
    ['Bonebreaker Cross', 'DF+2 (ciężki)', 'MID', 18, 18, 4, 24, 18, -12, 0.50, ['heavy', 'knockdown'], 'Dewastujący krzyżowy prosty.']
  ],
  SPECIAL: [
    ['Hellfire Kunai', '4 (Vex)', 'HIGH', 11, 16, 4, 26, 4, -8, 0.50, ['projectile'], 'Ognisty pocisk kontrolujący dystans.'],
    ['Phantom Teleport', 'F+4 (Vex)', 'MID', 15, 20, 4, 24, 12, -16, 0.30, ['teleport', 'launcher'], 'Teleportacja za plecy i cios wybijający.'],
    ['Rising Dragon Upper', 'F+4 (Kaze)', 'MID', 18, 12, 4, 30, 16, -24, 0.30, ['invincible', 'launcher'], 'Nietykalny wznoszący uppercut przeciw presji.'],
    ['Jet Flash Knee', 'F+4 (Nova)', 'MID', 17, 12, 4, 29, 16, -23, 0.30, ['invincible', 'launcher', 'knee'], 'Błyskawiczne kolano anti-air.'],
    ['EX Shadow Rend', 'EX (O)', 'MID', 20, 14, 4, 20, 16, -12, 0.40, ['ex', 'launcher', 'wallSplat'], 'Wzmocnione cięcie cienia za 100% EX.'],
    ['EX Demon God Fist', 'EX (O)', 'MID', 22, 14, 4, 22, 20, -11, 0.45, ['ex', 'armor', 'wallSplat'], 'Pancerna pięść demona rozbijająca ściany.'],
    ['EX Boardroom Breaker', 'EX (O)', 'MID', 22, 14, 4, 22, 20, -12, 0.45, ['ex', 'armor', 'wallSplat'], 'Korporacyjna szarża EX z pancerzem.'],
    ['EX Supernova Kick', 'EX (O)', 'MID', 21, 13, 4, 21, 18, -12, 0.44, ['ex', 'launcher', 'wallSplat'], 'Energetyczne kopnięcie supernowej EX.'],
    ['Blade Wave Slash', 'QCF+1', 'MID', 13, 15, 4, 22, 8, -9, 0.56, ['projectile', 'special'], 'Fala energii pędząca tuż nad ziemią.'],
    ['Storm Barrage', 'QCF+2', 'MID', 17, 14, 6, 22, 14, -12, 0.50, ['multi', 'special'], 'Błyskawiczna seria czterech ciosów.']
  ],
  THROW: [
    ['Stone Shoulder Throw', 'L / 1+3', 'THROW', 16, 11, 3, 22, 20, 0, 0.50, ['throw', 'launch'], 'Rzut przez ramię wyrzucający przez arenę.'],
    ['HR Powerbomb', 'L (Marcus)', 'THROW', 19, 11, 3, 23, 22, 0, 0.50, ['throw', 'slam'], 'Brutalny powerbomb prosto na posadzkę.'],
    ['Cyber Hurricanrana', 'L (Nova)', 'THROW', 15, 11, 3, 21, 20, 0, 0.50, ['throw', 'spin'], 'Akrobatyczny rzut nogami przez całą arenę.'],
    ['German Suplex Slam', 'B+L', 'THROW', 18, 12, 3, 24, 24, 0, 0.52, ['throw', 'slam'], 'Obalenie przez plecy z dużym odbiciem.'],
    ['Shadow Neckbreaker', 'L (Vex)', 'THROW', 16, 11, 3, 22, 20, 0, 0.50, ['throw', 'twist'], 'Błyskawiczne skręcenie karku w klinczu.'],
    ['Back-Throw Toss', 'BB+L', 'THROW', 15, 12, 3, 22, 20, 0, 0.55, ['throw', 'switch'], 'Przerzut na drugą stronę areny (zmiana rogu).'],
    ['Chokeslam Drop', 'DF+L', 'THROW', 18, 12, 3, 24, 22, 0, 0.48, ['throw', 'slam'], 'Chwyt za gardło i potężne uderzenie o ziemię.'],
    ['Spinning Piledriver', 'F+L', 'THROW', 20, 13, 3, 26, 26, 0, 0.50, ['throw', 'spin', 'slam'], 'Obrót w powietrzu i pionowe wbicie w podłogę.'],
    ['Corner Launch Throw', 'FF+L', 'THROW', 17, 11, 3, 22, 22, 0, 0.72, ['throw', 'wallSplat'], 'Wyrzut na daleki dystans prosto w ścianę.'],
    ['Meteor Overhead Slam', 'UF+L', 'THROW', 19, 13, 3, 25, 24, 0, 0.58, ['throw', 'air', 'slam'], 'Chwyt z wyskoku zakończony zrzutem z góry.']
  ],
  SUPER: [
    ['Crimson Judgment', 'RAGE (O ≤30%)', 'MID', 34, 20, 5, 36, 28, -24, 0.30, ['super', 'armor', 'wallSplat'], 'Rage Art Kaze: potężna seria pięści z pancerzem.'],
    ['Netherworld Execution', 'RAGE (O ≤30%)', 'MID', 34, 20, 5, 36, 28, -24, 0.30, ['super', 'armor', 'wallSplat'], 'Fatal Blow Vexa: ciosy z ciemności.'],
    ['Hostile Takeover', 'RAGE (O ≤30%)', 'MID', 34, 20, 5, 36, 28, -24, 0.30, ['super', 'armor', 'wallSplat'], 'Fatal Blow Marcusa: wrogie przejęcie areny.'],
    ['Starlight Barrage', 'RAGE (O ≤30%)', 'MID', 34, 20, 5, 36, 28, -24, 0.30, ['super', 'armor', 'wallSplat'], 'Rage Art Novy: grad świetlnych kopnięć.'],
    ['Dragon Ascension', 'SUPER 1', 'MID', 32, 19, 5, 34, 26, -22, 0.32, ['super', 'launcher'], 'Wznosząca fala energii smoka.'],
    ['Eclipse Fury', 'SUPER 2', 'MID', 33, 20, 5, 35, 28, -24, 0.34, ['super', 'multi'], 'Zaćmienie słońca połączone z szarżą cienia.'],
    ['Volt Overload', 'SUPER 3', 'MID', 31, 18, 5, 34, 26, -22, 0.35, ['super', 'wallSplat'], 'Przeciążenie elektryczne wybijające w ścianę.'],
    ['Abyssal Slash', 'SUPER 4', 'MID', 33, 20, 5, 36, 28, -24, 0.32, ['super', 'spin'], 'Gigantyczne cięcie półksiężyca.'],
    ['Executive Verdict', 'SUPER 5', 'MID', 35, 21, 5, 36, 30, -24, 0.30, ['super', 'slam'], 'Ostateczny podpis pod kontraktem rywala.'],
    ['Omni Rush', 'SUPER 6', 'MID', 34, 19, 6, 36, 28, -24, 0.34, ['super', 'multi', 'moving'], 'Szybki rajd przez całą szerokość areny.']
  ],
  FINISHER: [
    ['FATALITY: Spinebreaker Palm', 'O (FINISHER)', 'UNBLOCKABLE', 100, 22, 6, 40, 60, 0, 0.80, ['finisher', 'fatality'], 'Ikoniczny cios Kaze kończący walkę.'],
    ['FATALITY: Hellfire Decimation', 'O (FINISHER)', 'UNBLOCKABLE', 100, 22, 6, 40, 60, 0, 0.80, ['finisher', 'fatality'], 'Piekielna egzekucja Vexa.'],
    ['FATALITY: Terminated!', 'O (FINISHER)', 'UNBLOCKABLE', 100, 22, 6, 40, 60, 0, 0.80, ['finisher', 'fatality'], 'Zwolnienie dyscyplinarne Marcusa.'],
    ['FATALITY: Plasma Guillotine', 'O (FINISHER)', 'UNBLOCKABLE', 100, 21, 6, 38, 60, 0, 0.80, ['finisher', 'fatality'], 'Plazmowa gilotyna Novy.'],
    ['BRUTALITY: Thousand Iron Fists', 'F+O (FINISHER)', 'UNBLOCKABLE', 100, 18, 7, 34, 60, 0, 0.85, ['finisher', 'brutality'], 'Błyskawiczna seria tysiąca pięści.'],
    ['BRUTALITY: Shadow Cleave Storm', 'F+O (FINISHER)', 'UNBLOCKABLE', 100, 17, 7, 34, 60, 0, 0.85, ['finisher', 'brutality'], 'Huragan cięć z cienia.'],
    ['BRUTALITY: Red Tape Shredder', 'F+O (FINISHER)', 'UNBLOCKABLE', 100, 19, 7, 34, 60, 0, 0.85, ['finisher', 'brutality'], 'Niszczarka dokumentów na pełnych obrotach.'],
    ['OVERDRIVE: Meteor Ascension', 'D+O (FINISHER)', 'UNBLOCKABLE', 100, 20, 6, 38, 60, 0, 0.80, ['finisher', 'overdrive'], 'Wystrzał rywala niczym meteor w niebo.'],
    ['OVERDRIVE: Abyssal Eclipse', 'D+O (FINISHER)', 'UNBLOCKABLE', 100, 20, 6, 38, 60, 0, 0.80, ['finisher', 'overdrive'], 'Czarna dziura pochłaniająca arenę.'],
    ['OVERDRIVE: Golden Parachute', 'D+O (FINISHER)', 'UNBLOCKABLE', 100, 21, 6, 38, 60, 0, 0.80, ['finisher', 'overdrive'], 'Złoty spadochron z pełnym hukiem.']
  ]
};

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  'PUNCH',
  'KICK',
  'MOVING',
  'AIR',
  'LOW',
  'HEAVY',
  'SPECIAL',
  'THROW',
  'SUPER',
  'FINISHER'
];

export const MOVES_100: CatalogMoveDef[] = (() => {
  const out: CatalogMoveDef[] = [];
  let idx = 1;
  for (const cat of CATALOG_CATEGORIES) {
    for (const [name, input, height, damage, startup, active, recovery, onHit, onBlock, pushback, tags, description] of RAW_BY_CATEGORY[cat]) {
      const padded = String(idx).padStart(3, '0');
      out.push({
        id: `move_${padded}`,
        index: idx,
        name,
        category: cat,
        engineCategory: CAT_ENGINE[cat],
        input,
        height,
        damage,
        startup,
        active,
        recovery,
        onHit,
        onBlock,
        pushback,
        animationId: `anim_${padded}`,
        tags,
        description
      });
      idx++;
    }
  }
  return out;
})();

export function getCatalogMove(id: string): CatalogMoveDef | undefined {
  return MOVES_100.find((m) => m.id === id);
}
