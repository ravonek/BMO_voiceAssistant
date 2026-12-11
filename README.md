<h1 align="center">BMO · Robot English Tutor</h1>

<p align="center">
  A Raspberry Pi 5 desk robot for practising everyday English.<br>
  KBTU · ACEN1401 final project
</p>

<p align="center">
  <strong><a href="https://bmo-english-tutor.netlify.app/">Live project</a></strong> &nbsp;·&nbsp;
  <a href="https://bmo-english-tutor.netlify.app/#learning-center">Learning Center</a> &nbsp;·&nbsp;
  <a href="https://bmo-english-tutor.netlify.app/#build">Explore the build</a> &nbsp;·&nbsp;
  <a href="INSTALL_RASPBERRY_PI.md">Set up the robot</a>
</p>

<p align="center">
  <a href="https://bmo-english-tutor.netlify.app/#build"><img src="website/public/media/hero.webp" width="540" alt="The assembled turquoise BMO prototype with its touchscreen showing BMO's face"></a>
</p>

## Try BMO

Learners can know the vocabulary and still hesitate when it is time to speak. BMO gives them a way to practise short conversations, hear a phrase and try saying it again at their own pace.

| Demo | What you can try |
| --- | --- |
| [Learning Center](https://bmo-english-tutor.netlify.app/#learning-center) | Open one of eight activities. Try a café dialogue with BMO's voice and typed dialogue, review vocabulary, or answer a short quiz. BMO reacts to your answers and the session tracks your progress. |
| [3D build](https://bmo-english-tutor.netlify.app/#build) | Rotate the enclosure and pull the model apart to see the display, Raspberry Pi, camera and internal mounts. |
| [Controls](https://bmo-english-tutor.netlify.app/#interaction) | Explore the robot's facial expressions, the steps in a voice turn and screenshots of the Control Center. |
| [Arcade](https://bmo-english-tutor.netlify.app/#arcade) | Play ten browser games, including Snake, Memory and Chess. |

Camera activities on the website use sample frames. The live project needs no API key or connection to a Raspberry Pi.

<p align="center">
  <a href="https://bmo-english-tutor.netlify.app/#learning-center"><img src="docs/images/learning-center.webp" width="920" alt="Interactive Learning Center with tiles for Grammar, Speaking, Vocabulary, Camera, Reading, Homework, Quiz and Progress"></a>
</p>

## How the robot works

The printed enclosure holds a Raspberry Pi 5, a 7-inch Waveshare DSI touchscreen, a Realtek USB camera, a Mirfak microphone, a UGREEN audio adapter and one Defender speaker.

```text
Microphone → Push-to-talk / voice detection → Speech-to-text → Dialogue → Piper → Speaker
Camera → Still-frame input on request → Dialogue
```

The Python runtime uses local Piper playback and can capture a camera still on request. The website has its own TypeScript implementation of the interactive demos and uses prerecorded clips made with the [Custom BMO Voice](https://github.com/brenpoly/be-more-agent/releases/tag/v1.0-voice).

## Run locally

**Website** · Node.js 22.12 or later in the Node 22 line.

```sh
git clone https://github.com/ravonek/BMO_voiceAssistant.git
cd BMO_voiceAssistant/website
npm ci
npm run dev
```

Use `npm run build` to produce the static site in `website/dist/`. See the [website guide](website/README.md) for browser checks, media sources and Netlify settings.

**Raspberry Pi** · Start with the [installation guide](INSTALL_RASPBERRY_PI.md). The [runtime guide](docs/robot-runtime.md) covers interactive and headless operation. See the [repository test report](TEST_REPORT.md) and the [project validation page](https://bmo-english-tutor.netlify.app/#validation) for the scope of device and software checks.

## Team

| Team member | Contribution |
| --- | --- |
| **Kozhaniyaz Mariyam** · Team Lead | Hardware development and system architecture |
| **Kanat Nuray** | Software development and 3D modelling in Fusion 360 |
| **Aubekerov Anuar** | Component selection and testing |
| **Zhangyrbay Baurzhan** | BMO's face and emotional expressions |

## Credits

This student fan project builds on [Be More Agent](https://github.com/brenpoly/be-more-agent). See the [repository license](LICENSE), [third-party register](THIRD_PARTY.md) and [website guide](website/README.md) for attribution covering the code, media and voice.
