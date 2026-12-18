---
name: fighting-game-architect
description: Projektowanie i implementacja gier typu bijatyka (fighting games) w stylu Tekken i Mortal Kombat. Uzywaj, gdy uzytkownik prosi o stworzenie gry bijatyki, systemu walki, listy ciosow (movelist), frame data, hitboxow, postaci, aren, AI przeciwnika lub balansu dla gry walki 2D/2.5D/3D.
---
# fighting-game-architect

Kompleksowy przewodnik projektowania i kodowania gier typu bijatyka inspirowanych seriami Tekken i Mortal Kombat, z naciskiem na precyzyjna mechanike klatek, czytelna architekture danych i satysfakcjonujace czucie walki.

## When to Use

- Tworzenie od podstaw gry typu bijatyka (2D lub 2.5D/3D) w dowolnym silniku lub przegladarce (HTML5 Canvas, Unity, Godot, Unreal).
- Projektowanie architektury systemu walki: maszyny stanów, hitboxow, hurtboxow i pushboxow.
- Tworzenie kart postaci, archetypow, specjalizacji, list ciosow (movelist) i balansu na podstawie frame data.
- Projektowanie aren (granice, sciany, interaktywne elementy) oraz AI przeciwnika.
- Dodawanie mechanik zaawansowanych: combo, juggling, parowanie, rzuty, paski energii i ciosy konczace (Rage Art, Fatal Blow, Fatality).

## Steps

### 1. Ustal fundamenty projektu

Na poczatku potwierdz lub przyjmij domyslne zalozenia (jesli uzytkownik ich nie podal, przyjmij domyslne i wyraznie je wymien):

- **Wymiar:** 2D (klasyczny Mortal Kombat - brak ruchu w glab) lub 2.5D/3D (Tekken - sidestep i walka na plaszczyznie).
- **Stala szybkosc symulacji:** Zawsze projektuj logike walki pod staly krok czasowy **60 FPS** (1 klatka = 16.67 ms). Nigdy nie uzalezniaj czasu trwania ciosow od zmiennego `deltaTime` bez akumulatora klatek, poniewaz psuje to determinizm i frame data.
- **Architektura data-driven:** Oddziel silnik walki od danych. Postacie, ciosy i areny trzymaj w osobnych strukturach danych (np. JSON/TS), aby dodawanie nowej zawartosci nie wymagalo przepisywania logiki.

### 2. Zbuduj maszyne stanow (State Machine)

Kazda postac musi znajdowac sie w dokladnie jednym stanie w danej klatce. Zdefiniuj wyrazne przejscia miedzy stanami:

- `IDLE`, `WALK_FORWARD`, `WALK_BACKWARD`, `CROUCH`, `JUMP`
- `DASH`, `BACKDASH` (oraz `SIDESTEP` dla 2.5D/3D)
- `ATTACK_STARTUP`, `ATTACK_ACTIVE`, `ATTACK_RECOVERY`
- `BLOCK_HIGH`, `BLOCK_LOW`, `BLOCKSTUN`
- `HITSTUN`, `LAUNCHED` (powietrze / juggle), `KNOCKDOWN`, `WAKEUP`
- `THROW_STARTUP`, `THROWN`, `SUPER_FREEZE`

Zasada: cios nie moze byc przerwany dowolnym ruchem, chyba ze ma zdefiniowane okno `cancelWindow` (np. cancel z normala w cios specjalny).

### 3. Zaimplementuj system kolizji i wysokosci ciosow

Rozdziel kolizje na trzy niezalezne warstwy:

- **Pushbox:** zapobiega przenikaniu sie modeli postaci.
- **Hurtbox:** obszar, w ktory postac moze otrzymac obrazenia (zmienia sie np. przy kucaniu).
- **Hitbox:** obszar aktywny wylacznie w fazie `ACTIVE` ataku.

Kazdy cios musi posiadac wysokosc (`HIGH`, `MID`, `LOW`, `UNBLOCKABLE`):

- `HIGH`: blokowany na stojaco, mozna pod nim kucnac (whiff).
- `MID`: blokowany na stojaco, trafia kucajacego przeciwnika.
- `LOW`: blokowany na kucaco, trafia stojacego przeciwnika.
- `THROW`: lamie blok, wymaga wyrwania sie (`throw tech`) w krotkim oknie klatek.

### 4. Zdefiniuj Frame Data i strukture ciosu

Kazdy cios w danych postaci zapisuj w jednolitym schemacie:

```json
{
  "id": "df2_launcher",
  "name": "Uppercut Launcher",
  "input": "DF+2",
  "height": "MID",
  "damage": 18,
  "startup": 15,
  "active": 3,
  "recovery": 22,
  "onHit": 8,
  "onBlock": -12,
  "launches": true,
  "meterGain": 10
}
```

Dbaj o balans: szybkie ciosy (10-12 klatek) zadaja male obrazenia i sa bezpieczne na bloku (`onBlock` od -3 do +1); silne launchery i niskie podciecia sa wolniejsze i karalne na bloku (`onBlock` ponizej -10).

### 5. Dodaj system Combo, zasobow i Game Feel

- **Input Buffer:** buforuj wcisniecia gracza z ostatnich 6-10 klatek, aby ciosy i specjale wchodzily plynnie po zakonczeniu poprzedniej animacji.
- **Damage Scaling:** kazde kolejne trafienie w jednym combo zadaje mniejszy procent obrazen (np. 100%, 85%, 70%, 55%, minimum 30%), aby uniknac zabijania jednym combo.
- **Paski i mechaniki specjalne:** pasek zdrowia, pasek energii (EX moves, super ataki) oraz mechanika comebacku (np. Rage Art / Fatal Blow ponizej 30% HP).
- **Game Feel (Juice):** dodaj **hitstop** (zamrozenie animacji obu postaci na 3-8 klatek przy trafieniu), delikatny `screenShake`, iskry (inne dla trafienia, inne dla bloku) oraz wyrazne efekty dzwiekowe.

### 6. Zaprojektuj roznorodne postacie, areny i AI

- **Archetypy postaci:** roznicuj bohaterow nie tylko wygladem, ale stylem gry: *Rushdown* (szybki, krotki zasieg), *Zoner* (pociski, kontrola dystansu), *Grappler* (silne rzuty, duzo HP), *All-Rounder* (zbalansowany), *Mix-up* (trudne do zablokowania kombinacje High/Low).
- **Areny:** zdefiniuj wymiary, granice (`wall` z mozliwoscia odbicia `wallSplat` lub przejscia na nowa strefe), tlo wielowarstwowe (parallax) oraz ewentualne interaktywne elementy.
- **AI przeciwnika:** zbuduj proste drzewko decyzyjne oparte na dystansie (bliski, sredni, daleki), stanie gracza i poziomie trudnosci. Dodaj sztuczne opoznienie reakcji (np. 12-20 klatek), aby AI nie zachowywalo sie jak oszukujacy bot czytajacy inputy.

### 7. Weryfikacja

Przed oddaniem kodu lub projektu sprawdz:

- Czy logika klatek dziala deterministycznie (60 FPS)?
- Czy kazdy cios ma kompletne `startup`, `active`, `recovery`, `height` oraz `onBlock`?
- Czy istnieje jasna kontra na kazda silna taktyke (np. rzut kontruje blok, kucanie kontruje `HIGH`, kara za zablokowany `LOW`)?

## Gotchas

- **Nieskonczone combo (Infinites):** zawsze dodawaj limit podbicia w powietrzu (grawitacja rosnaca z kazdym ciosem) lub limit `hitstun`, aby nie dalo sie zamknac przeciwnika w petli.
- **Brak pushboxa:** bez oddzielnego pushboxa postacie nachodza na siebie i psuja kierunek bloku (cross-up bug).
- **Zbyt skomplikowany start:** najpierw uruchom grywalny prototyp z 2 postaciami (np. All-Rounder vs Rushdown), 1 arena i 5-6 podstawowymi ciosami, a dopiero potem skaluj roster i dodawaj Fatality czy tryb fabularny.
- **Czytanie inputow przez AI:** nigdy nie pozwalaj AI reagowac w 1. klatce po wcisnieciu przycisku przez gracza - sprawia to, ze gra wydaje sie nieuczciwa.
