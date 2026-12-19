import './styles/main.css';
import { AudioManager } from './audio/AudioManager.ts';
import { FightingAI } from './engine/ai.ts';
import { MatchEngine } from './engine/combat.ts';
import { FIXED_DT, RAGE_THRESHOLD, ROUNDS_TO_WIN } from './engine/constants.ts';
import type { AiDifficulty, CharacterId, CombatEvent, GameMode } from './engine/types.ts';
import { InputController } from './input/InputController.ts';
import { SceneManager } from './render/SceneManager.ts';
import { HudView } from './ui/HudView.ts';
import { FaceStudioModal } from './ui/FaceStudioModal.ts';
import type { FighterAppearance } from './engine/types.ts';
import { MenuController } from './ui/MenuController.ts';
import { TouchControls } from './ui/TouchControls.ts';
import { TrainingOverlay } from './ui/TrainingOverlay.ts';

function bootstrap(): void {
  const canvas = document.getElementById('render-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root') as HTMLDivElement | null;
  if (!canvas || !uiRoot) return;

  let sceneManager: SceneManager;
  try {
    sceneManager = new SceneManager(canvas);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    uiRoot.innerHTML = `
      <div class="webgl-fallback">
        <h2>Brak wsparcia WebGL dla Babylon.js</h2>
        <p>Nie udało się zainicjować kontekstu grafiki 3D w przeglądarce.</p>
        <p><small>${msg}</small></p>
      </div>
    `;
    return;
  }

  const audio = new AudioManager();
  const engine = new MatchEngine({ mode: 'VS_AI', p1Character: 'kaze', p2Character: 'vex' });
  const ai = new FightingAI('MEDIUM');

  let activeMode: GameMode = 'VS_AI';
  let inMenu = true;
  let paused = false;

  const touchControls = new TouchControls(
    (state) => inputController.setVirtualInput(state),
    () => audio.unlock()
  );

  const hud = new HudView(
    () => togglePause(),
    () => touchControls.toggleManual()
  );
  const trainingUi = new TrainingOverlay((patch) => {
    engine.setTrainingConfig(patch);
  });

  const menus = new MenuController(audio, {
    onSelectArena: (arenaId) => sceneManager.setArena(arenaId),
    onOpenFaceStudio: () => faceStudio.open(),
    onSelectPreviewChars: (p1, p2, a1, a2) => {
      engine.initMatch(p1, p2, activeMode);
      sceneManager.setAppearances(a1, a2);
      hud.setAppearances(a1, a2);
    },
    onStartMatch: (
      p1: CharacterId,
      p2: CharacterId,
      mode: GameMode,
      diff: AiDifficulty,
      a1: FighterAppearance | null,
      a2: FighterAppearance | null
    ) => {
      sceneManager.setAppearances(a1, a2);
      hud.setAppearances(a1, a2);
      activeMode = mode;
      ai.setDifficulty(diff);
      ai.reset(Date.now() & 0xffff);
      engine.initMatch(p1, p2, mode);
      hud.resetBanners();
      hud.setVisible(true);
      inMenu = false;
      paused = false;
      touchControls.setInMatch(true);
      hud.setTouchToggleActive(touchControls.shouldShow());
      menus.showScreen('IN_GAME');
      audio.setIntenseMusic(false);
    },
    onResume: () => {
      paused = false;
      touchControls.setInMatch(!inMenu);
      hud.setTouchToggleActive(touchControls.shouldShow());
      menus.showScreen('IN_GAME');
    },
    onRematch: () => {
      paused = false;
      inMenu = false;
      ai.reset(Date.now() & 0xffff);
      engine.resetMatch();
      hud.resetBanners();
      hud.setVisible(true);
      touchControls.setInMatch(true);
      hud.setTouchToggleActive(touchControls.shouldShow());
      menus.showScreen('IN_GAME');
      audio.setIntenseMusic(false);
    },
    onGoCharSelect: () => {
      paused = false;
      inMenu = true;
      touchControls.setInMatch(false);
      engine.setTrainingConfig({ enabled: false, showHitboxes: false });
      engine.resetTrainingPositions();
      hud.setVisible(false);
      trainingUi.root.classList.add('hidden');
      menus.showScreen('CHAR_SELECT');
    },
    onReturnMainMenu: () => {
      paused = false;
      inMenu = true;
      touchControls.setInMatch(false);
      engine.setTrainingConfig({ enabled: false, showHitboxes: false });
      engine.resetTrainingPositions();
      hud.setVisible(false);
      trainingUi.root.classList.add('hidden');
      menus.showScreen('MAIN_MENU');
      audio.setIntenseMusic(false);
    }
  });

  const faceStudio = new FaceStudioModal({
    onApply: (player, profile) => {
      menus.applyCustom(player, profile);
      menus.showScreen('CHAR_SELECT');
    },
    onRosterChanged: () => menus.refreshRoster()
  });

  const togglePause = () => {
    if (inMenu) return;
    paused = !paused;
    touchControls.setInMatch(!paused);
    if (paused) {
      menus.showScreen('PAUSE', { fromMenu: false });
    } else {
      menus.showScreen('IN_GAME');
    }
  };

  const inputController = new InputController(
    togglePause,
    () => {
      const cfg = engine.getTrainingConfig();
      if (cfg.enabled && !inMenu && !paused) {
        engine.setTrainingConfig({ showHitboxes: !cfg.showHitboxes });
      }
    },
    () => {
      const cfg = engine.getTrainingConfig();
      if (cfg.enabled && !inMenu && !paused) {
        engine.setTrainingConfig({ resetRequested: true });
      }
    },
    () => {
      audio.unlock();
    }
  );

  uiRoot.append(hud.root, touchControls.root, trainingUi.root, menus.root, faceStudio.root);
  menus.showScreen('MAIN_MENU');

  let lastTime = performance.now();
  let accumulator = 0;

  const loop = (now: number) => {
    const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    const frameEvents: CombatEvent[] = [];

    if (!inMenu && !paused) {
      accumulator += rawDt;
      while (accumulator >= FIXED_DT) {
        const preSnap = engine.getSnapshot();
        const p1Input = inputController.pollPlayer1();
        const p2Input =
          activeMode === 'VS_AI'
            ? ai.computeInput(preSnap)
            : inputController.pollPlayer2();

        const stepEvents = engine.step(p1Input, p2Input);
        frameEvents.push(...stepEvents);
        accumulator -= FIXED_DT;
      }

      if (frameEvents.length > 0) {
        sceneManager.processEvents(frameEvents);
        audio.processEvents(frameEvents);
        hud.processEvents(frameEvents);

        const matchEnd = frameEvents.find((e) => e.type === 'MATCH_END');
        if (matchEnd && matchEnd.type === 'MATCH_END') {
          paused = true;
          touchControls.setInMatch(false);
          menus.showScreen('POST_MATCH', { winnerId: matchEnd.winnerId });
        }
      }
    }

    const snap = engine.getSnapshot();
    const isFinalOrLow =
      !snap.training.enabled &&
      ((snap.p1.roundsWon === ROUNDS_TO_WIN - 1 && snap.p2.roundsWon === ROUNDS_TO_WIN - 1) ||
        snap.p1.hp <= RAGE_THRESHOLD ||
        snap.p2.hp <= RAGE_THRESHOLD);
    audio.setIntenseMusic(!inMenu && isFinalOrLow);

    sceneManager.renderFrame(rawDt, snap, inMenu);
    if (!inMenu) {
      hud.update(snap, activeMode, rawDt * 1000);
      trainingUi.update(snap);
      touchControls.setMeterState(snap.p1.exMeter, snap.p1.rageActive);
    }

    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

bootstrap();
