# Pitch Quest

Pitch Quest is a personal, browser-only pitch-training game for young singers. Its GitHub Pages URL is publicly reachable, while all microphone audio stays on-device: nothing is recorded or uploaded.

## Run it locally

Prerequisite: Node 22.

```sh
npm ci
npm run dev
npm run dev:lan
npm test
npm run build
npm run preview
```

`npm run dev` works on this computer at localhost. Use `npm run dev:lan` for HTTPS testing from an iPad on the same network. `npm run preview` is for checking the production build.

## Dad's five-minute iPad check

1. Open the HTTPS deployment URL on the iPad in Safari.
2. Tap **Start**, then allow microphone access when Safari asks.
3. Hum in Playground: the comet should follow the voice.
4. Play one Copy Cat round using the iPad speakers.
5. Pick Twinkle and sing it once.

The microphone prompt should appear once, the pitch display should respond, and each activity should continue smoothly. If microphone access was declined, use Safari's page menu (**aA**) → **Website Settings** → **Microphone** → **Allow**. If that does not help, use the iPad **Settings** app → **Apps** → **Safari** → **Microphone**, then reload Pitch Quest and tap Start again.

## Publish with GitHub Pages

1. Create a GitHub repository and push this project to its `main` branch. The initial workflow run can fail before Pages is enabled.
2. In GitHub, open **Settings** → **Pages** → **Build and deployment** and select **GitHub Actions** as the source.
3. GitHub requires Pages to be enabled first. Go to **Actions** → **Deploy Pitch Quest** → **Run workflow**, or re-run the initial failed workflow.
4. Wait for the workflow to finish, then open its deployment URL.

The workflow publishes `dist` automatically; there is no separate upload step.
