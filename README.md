# IRON KOMBAT 3D

Przeglądarkowa gra bijatyka 2.5D/3D łącząca precyzyjną mechanikę **Tekken 3** (3D sidestep, launchery, juggling, wall splat, key-poses) z dynamiką i brutalnością **Mortal Kombat** (pociski, teleporty, ciosy EX, Rage Art / Fatal Blow oraz Finishery po K.O.).

## Gra online (GitHub Pages)

- **Zagraj w przeglądarce:** [https://danielwolf91.github.io/iron-kombat-3d/](https://danielwolf91.github.io/iron-kombat-3d/)

## Stack technologiczny i architektura

- **Silnik 3D i Cel-Shading:** [Babylon.js](https://www.babylonjs.com/) (`@babylonjs/core`, `@babylonjs/loaders`) z pluginem 3-pasmowego shadera anime (`ToonCelPlugin` + stepped rim light), obrysami tuszowymi (`OutlineRenderer`), 19-kościanymi modelami `.glb` anime z Blendera (`public/models/*.glb`) ze skinningiem i mapowaniem UV twarzy, płomienistą aurą Ki (Dragon Ball), komiksowymi wybuchami trafień (starbursts / heksagonalne tarcze bloku), impact flash i speed-lines.
- **Silnik walki (`src/engine/` & `src/data/`):** czysty TypeScript bez zależności od renderera i DOM, deterministyczna pętla **60 FPS** (`16.67 ms` fixed-timestep), 8-klatkowy input buffer, trzy niezależne warstwy kolizji (`Pushbox`, `Hurtbox`, `Hitbox`) oraz pełna maszyna stanów.
- **HUD i Menu (`src/ui/`, `src/styles/`):** Vanilla CSS overlay (16:9) z portretami wojowników i animacją trafienia, Face Studio, Training Mode z podglądem 3D hitboxów, Input History i Live Frame Data Bar.
- **Audio (`src/audio/`):** proceduralny syntezator Web Audio API (zerowa latencja, warstwy Whiff/Hit/Block/KO, przerywanie głosu przy trafieniu, spiker oraz dwuwarstwowy dynamiczny soundtrack).

## Postacie

- **KAZE** *(All-Rounder / styl Tekken 3)* — zbalansowany mistrz żelaznej pięści z szybkim jabem (`+1` na bloku), mocnym `Uppercut Launcher (D+2)` pod juggling, bezpiecznym `Shattering Elbow (F+2)` pod `wallSplat` i nietykalnym `Rising Dragon Upper (F+4)`.
- **VEX** *(Mix-up / Zoner / styl Mortal Kombat)* — zabójca cienia z miksem Low/Overhead (`Ankle Slice`, `Reaper Overhead`), dystansowym pociskiem `Hellfire Kunai (4)` i zaskakującym `Phantom Teleport Strike (F+4)`.
- **MARCUS** *(Office Brawler / Grappler / styl Tekken)* — menedżer z piekła rodem w białej koszuli i czerwonym krawacie: pancerny `Overtime Lariat (F+2)` z `wallSplat`, wybijający `Performance Review Tackle (F+4)`, potężny rzut `HR Powerbomb` (19 DMG) oraz Rage Art `Hostile Takeover`.

## Face Studio (Twarze zespołu)

- Otwórz **FACE STUDIO** z Menu Głównego lub ekranu Wyboru Postaci, aby wgrać zdjęcie dowolnej osoby, wykadrować je (Zoom / X / Y), przepuścić przez automatyczny filtr **cel-shading** (posteryzacja + krawędzie Sobela) mapowany bezpośrednio na teksturę UV głowy 3D, a także dobrać fryzurę, opaskę, okulary, brodę, kolor aury Ki lub opcjonalnie wgrać własny model `.glb` / `.vrm` w sesji przeglądarki.
- **Prywatność:** wgrane zdjęcia i profile są zapisywane **wyłącznie lokalnie w przeglądarce (`localStorage`)** — nigdy nie trafiają na serwer ani do publicznego repozytorium. Aby udostępnić stworzony skład współpracownikom, skorzystaj z przycisków **Eksport / Import paczki (`.json`)**.

## Sterowanie

### Gracz 1 (P1)
| Akcja | Klawiatura | Gamepad |
| :--- | :--- | :--- |
| Ruch / Blok (trzymaj Tył) | `A` / `D` (2× = Dash / Backdash) | Krzyżak / Lewa gałka |
| Skok / Kucanie (Blok Low) | `W` / `S` | Góra / Dół |
| Sidestep 3D (unik w głąb/przód) | `Q` / `E` | `L1` / `R1` |
| Cios 1 (`HIGH` Jab) | `U` | `X` / `Kwadrat` |
| Cios 2 (`MID` / `F+2` Specjal / `D+2` Launcher) | `I` | `Y` / `Trójkąt` |
| Kop 3 (`LOW` / `D+3` Podcięcie Sweep) | `J` | `A` / `Krzyżyk` |
| Kop / Specjal 4 (`4` / `F+4`) | `K` | `B` / `Kółko` |
| Rzut (`THROW`) | `L` (lub `U+J`) | `L2` |
| `EX` / `Rage Art (≤30% HP)` / `Finisher` | `O` | `R2` |

### Gracz 2 (Local 2P)
- **Ruch / Skok / Kuc:** Strzałki `←` `→` `↑` `↓`
- **Sidestep 3D:** `[` / `]` (lub `Numpad 7` / `9`)
- **Ciosy 1 / 2 / 3 / 4:** `M`, `,`, `.`, `/` (lub `Numpad 4` / `5` / `1` / `2`)
- **Rzut / EX · Rage · Finisher:** `;` / `'` (lub `Numpad 3` / `6`)

### Skróty globalne i Training Mode
- `Esc` — Pauza / Lista ciosów (Movelist) / Mikser Audio
- `F1` — Włącz / wyłącz 3D Hitbox Viewer (Pushbox, Hurtbox, Hitbox)
- `F2` — Natychmiastowy reset pozycji w Training Mode

## Skrypty deweloperskie

```bash
npm install           # instalacja zależności
npm run dev           # serwer deweloperski Vite (port 5173)
npm run build         # sprawdzenie typów TS + build produkcyjny
npm run test          # testy jednostkowe silnika 60 FPS i balansu (Vitest)
npm run audit:balance # audyt matematyczny frame data i reguł risk-reward
```
