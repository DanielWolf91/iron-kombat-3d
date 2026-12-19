import './styles/main.css';
import { AudioManager } from './audio/AudioManager.ts';
import { recordArcadeWinTime, recordTournamentWinner } from './data/tournament.ts';
import type { ArcadeLadderState, TournamentState } from './data/tournament.ts';
import { FightingAI } from './engine/ai.ts';
import { MatchEngine } from './engine/combat.ts';
import { FIXED_DT, RAGE_THRESHOLD, ROUNDS_TO_WIN } from './engine/constants.ts';
import type { AiDifficulty, CharacterId, CombatEvent, FighterAppearance, GameMode } from './engine/types.ts';
import { InputController } from './input/InputController.ts';
import { P2PManager } from './net/P2PManager.ts';
import { SceneManager } from './render/SceneManager.ts';
import { ComboTrialHud } from './ui/ComboTrialHud.ts';
import { FaceStudioModal } from './ui/FaceStudioModal.ts';
import { HudView } from './ui/HudView.ts';
import { MenuController } from './ui/MenuController.ts';
import { ModesModal } from './ui/ModesModal.ts';
import { TouchControls } from './ui/TouchControls.ts';
import { TrainingOverlay } from './ui/TrainingOverlay.ts';

function bootstrap(): void {
  const canvas = document.getElementById('render-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root') as HTMLDivElement | null;
  if (!canvas || !uiRoot) return;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js?v=2')
        .then((reg) => {
          void reg.update();
        })
        .catch(() => undefined);
    });
  }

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
  let activeArcade: ArcadeLadderState | null = null;
  let activeTournament: TournamentState | null = null;
  let onlineRole: 'HOST' | 'GUEST' | null = null;

  const p2p = new P2PManager((status, detail) => {
    modesModal.setP2PStatus(status, detail);
  });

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
  const trialHud = new ComboTrialHud(
    () => {
      trialHud.stop();
      paused = false;
      inMenu = true;
      touchControls.setInMatch(false);
      engine.setTrainingConfig({ enabled: false, showHitboxes: false });
      hud.setVisible(false);
      trainingUi.root.classList.add('hidden');
      menus.showScreen('MAIN_MENU');
    },
    () => audio.announce('Combo Complete!')
  );

  const startFight = (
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
    audio.setArena(sceneManager.getArenaId());
    audio.setIntenseMusic(false);
  };

  const modesModal = new ModesModal(p2p, {
    onStartArcade: (ladder) => {
      activeTournament = null;
      onlineRole = null;
      trialHud.stop();
      activeArcade = ladder;
      const stage = ladder.opponents[ladder.stageIndex];
      sceneManager.setArena(stage.arena);
      startFight(ladder.playerChar, stage.charId, 'VS_AI', stage.diff, null, { displayName: stage.name });
    },
    onStartTrial: (charId, route) => {
      activeArcade = null;
      activeTournament = null;
      onlineRole = null;
      startFight(charId, charId === 'kaze' ? 'vex' : 'kaze', 'TRAINING', 'EASY', null, null);
      engine.setTrainingConfig({ enabled: true, autoBlock: 'NEVER', autoHeal: true });
      trialHud.start(charId, route);
    },
    onStartTournamentMatch: (state) => {
      activeArcade = null;
      onlineRole = null;
      trialHud.stop();
      activeTournament = state;
      const cur = state.matches[state.currentMatchIdx];
      if (!cur || !cur.p1 || !cur.p2) return;
      sceneManager.setArena('sello_office');
      startFight(
        cur.p1.charId,
        cur.p2.charId,
        'LOCAL_2P',
        'MEDIUM',
        { displayName: cur.p1.name },
        { displayName: cur.p2.name }
      );
    },
    onStartOnlineMatch: (role) => {
      activeArcade = null;
      activeTournament = null;
      trialHud.stop();
      onlineRole = role;
      startFight('kaze', 'vex', 'LOCAL_2P', 'MEDIUM', null, null);
    },
    onPreviewAnim: (animId) => {
      audio.unlock();
      sceneManager.previewCatalogAnim(animId);
    }
  });

  const menus = new MenuController(audio, {
    onSelectArena: (arenaId) => {
      sceneManager.setArena(arenaId);
      audio.setArena(arenaId);
    },
    onOpenFaceStudio: () => faceStudio.open(),
    onOpenModes: (tab) => modesModal.open(tab),
    onSelectPreviewChars: (p1, p2, a1, a2) => {
      engine.initMatch(p1, p2, activeMode);
      sceneManager.setAppearances(a1, a2);
      hud.setAppearances(a1, a2);
    },
    onStartMatch: (p1, p2, mode, diff, a1, a2) => {
      activeArcade = null;
      activeTournament = null;
      onlineRole = null;
      trialHud.stop();
      startFight(p1, p2, mode, diff, a1, a2);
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
      activeArcade = null;
      activeTournament = null;
      onlineRole = null;
      trialHud.stop();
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
      activeArcade = null;
      activeTournament = null;
      onlineRole = null;
      trialHud.stop();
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

  uiRoot.append(hud.root, touchControls.root, trainingUi.root, trialHud.root, menus.root, faceStudio.root, modesModal.root);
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
        const localP1 = inputController.pollPlayer1();
        let p1Input = localP1;
        let p2Input;

        if (onlineRole && p2p.isConnected()) {
          p2p.sendLocalInput(localP1);
          const remote = p2p.getRemoteInput();
          if (onlineRole === 'HOST') {
            p1Input = localP1;
            p2Input = remote;
          } else {
            p1Input = remote;
            p2Input = localP1;
          }
        } else {
          p2Input =
            activeMode === 'VS_AI'
              ? ai.computeInput(preSnap)
              : inputController.pollPlayer2();
        }

        const stepEvents = engine.step(p1Input, p2Input);
        frameEvents.push(...stepEvents);
        accumulator -= FIXED_DT;
      }

      if (frameEvents.length > 0) {
        sceneManager.processEvents(frameEvents);
        if (frameEvents.some((e) => e.type === 'STAGE_BREAK')) {
          audio.setArena(sceneManager.getArenaId());
        }
        audio.processEvents(frameEvents);
        hud.processEvents(frameEvents);

        const matchEnd = frameEvents.find((e) => e.type === 'MATCH_END');
        if (matchEnd && matchEnd.type === 'MATCH_END') {
          paused = true;
          touchControls.setInMatch(false);

          if (activeArcade && matchEnd.winnerId === 1) {
            activeArcade.wins += 1;
            activeArcade.stageIndex += 1;
            if (activeArcade.stageIndex < activeArcade.opponents.length) {
              const nextStage = activeArcade.opponents[activeArcade.stageIndex];
              sceneManager.setArena(nextStage.arena);
              window.setTimeout(() => {
                if (activeArcade) {
                  startFight(activeArcade.playerChar, nextStage.charId, 'VS_AI', nextStage.diff, null, {
                    displayName: nextStage.name
                  });
                }
              }, 1400);
            } else {
              recordArcadeWinTime(Date.now() - activeArcade.startedAtMs);
              activeArcade = null;
              menus.showScreen('POST_MATCH', { winnerId: matchEnd.winnerId });
            }
          } else if (activeTournament && (matchEnd.winnerId === 1 || matchEnd.winnerId === 2)) {
            const updated = recordTournamentWinner(activeTournament, matchEnd.winnerId);
            activeTournament = updated;
            inMenu = true;
            hud.setVisible(false);
            menus.showScreen('MAIN_MENU');
            modesModal.openTournamentBracket(updated);
          } else {
            menus.showScreen('POST_MATCH', { winnerId: matchEnd.winnerId });
          }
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
      trialHud.update(snap);
      touchControls.setMeterState(snap.p1.exMeter, snap.p1.rageActive, snap.phase === 'FINISHER_WINDOW');
    }

    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

bootstrap();
