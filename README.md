# Web evolution simulator

An aquarium where herbivores and predators learn to survive: every creature is controlled by a tiny neural network,
and the networks are improved by a genetic algorithm.

This is the web and Android version of the [Python evolution simulator](https://github.com/asket888/python_evolution_simulator),
rewritten in TypeScript. The Python version is the reference for the simulation rules and balance.

**Open it in the browser: https://asket888.github.io/web_evolution_simulator/**

![The aquarium after 70 generations: herbivores, predators, horned herbivores and rocks](docs/demo.gif)

*Generation 70 with rocks and "Herbivores fight back" on: yellow – well-fed herbivores, orange with a horn – fully
fed ones, red – well-fed predators, gray dots – food.*

> Next: the Android app (the APK is already built in the cloud, see below).

## What is on the page

- the live aquarium in a hand-drawn (doodle) style, like a sketch on paper: green tadpoles – herbivores,
  pink fish – predators, gray dots – food, a pale face with crossed-out eyes and the tongue out – a dead herbivore
  (a body for predators), a pale fish belly up – a dead predator (it floats up to the surface);
  light and dark theme follow the system, the wobble of the lines stops if the system asks to reduce motion
- the most successful creatures stand out: every generation starts pale and small; a herbivore turns from pale
  green to yellow and grows with every food it eats (fully at 15), a predator from pale pink to red with every body
  (fully at 8) – only the picture grows, the physics does not change
- one row of playback controls: Play / Pause, speed ½× · 1× · 5× (1× = 10 ticks per second, the same on any screen),
  **+10 gens** fast-forward, **New world**
- a generation lasts 300 ticks (30 s at 1×); between generations the aquarium fades into fog with the number
  of the next generation and a short summary of the finished one
- **New world**: starts over with a new random world
- **Herbivores** (5–50, step 5), **Predators** (0–5) and **Food** (10–30, step 5) counters and the
  **Herbivores fight back** and **Rocks** switches: changing one starts a new world with it
- the horn: a herbivore that has eaten 15 food in a generation (fully grown) turns orange and grows a unicorn horn.
  A predator smaller than it cannot kill it and does not chase it; a bigger (well-fed) predator can, but killing it
  costs 8 energy, more than the body gives. The horn also hurts any predator that touches it (2 energy a tick).
  Predators feel horned herbivores nearby and are born cautious: they turn away from them (an instinct, like
  hunting; evolution tunes how much). A horned herbivore fears only bigger predators; with **Herbivores fight back**
  it goes for smaller predators it sees
- rocks (switch, off by default): 1–3 random stones of irregular shape covering 6–21% of the aquarium (never more
  than 25%), the same for the whole world. They work like the walls: creatures bump into them, slide along them and
  pay the wall penalty for touching; herbivores feel them through the same wall inputs. They do not hide anything:
  creatures see through them
- stats of the last finished generation and a chart (collapsed, opens on click): herbivores / predators survived and
  herbivores killed by generation

The rules are the same as in the Python version (see its README for how herbivores, predators and evolution work),
except:

- a generation is 300 ticks instead of 100, with per-tick hunger and penalties divided by 3 (the same energy budget
  per generation)
- first-generation predators are born with a hunting instinct and caution towards horned herbivores
- herbivores feel walls (and rocks) nearby, two more inputs
- creatures touch walls with the edge of the body, not the centre; dead predators float up to the surface
- growth, the horn, fight back and rocks are new (see above)

## Stack

- [Vite](https://vite.dev) + TypeScript + React – the app
- Canvas 2D – the aquarium
- [Vitest](https://vitest.dev) – tests
- [Capacitor](https://capacitorjs.com) – Android app (Android 7+, built for Android 16 / API 36)
- GitHub Actions – tests, publishes the web app to GitHub Pages and builds the Android APK in the cloud, no Android Studio needed

## Run locally

Requires Node.js 22+.

```bash
npm install
npm run dev      # dev server with hot reload
npm test         # tests
npm run lint     # linter
npm run build    # production build into dist/
```

Balance check without the browser (Node.js 23+ runs the TypeScript core directly) – the same metrics as the
Python experiments, by 10-generation blocks:

```bash
node scripts/balance.ts            # 5 seeds, default settings
node scripts/balance.ts --20       # 20 seeds
node scripts/balance.ts --no-pred  # herbivores only
node scripts/balance.ts --20 --set rocks=true --set org_fight_back=true  # any setting from src/sim/settings.ts
```

## Android APK

Every push to `main` builds a debug APK in GitHub Actions:
open the **Actions** tab → the latest **Build** run → download the `evolution-simulator-debug-apk` artifact,
unzip it and install `app-debug.apk` on the phone (Android asks once to allow installing apps from this source).

Local build without Android Studio (needs JDK 21 and Android SDK command-line tools):

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Project structure

| Path | What is there |
|---|---|
| `src/sim/` | simulation core (pure TypeScript, no UI): world, creatures, brain, evolution, settings |
| `src/ui/` | aquarium drawing and the chart |
| `docs/demo.gif` | the animation in this README |
| `scripts/balance.ts` | headless balance check |
| `src/App.tsx` | the app UI |
| `android/` | Android project generated by Capacitor |
| `.github/workflows/build.yml` | cloud build: lint, tests, web build, GitHub Pages, Android APK |
