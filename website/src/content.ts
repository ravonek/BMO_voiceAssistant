export const views = {
  prototype: {
    label: 'Prototype',
    title: 'Built on the workbench.',
    description: 'The real enclosure houses a touch display, Raspberry Pi, a USB camera and a single speaker. The clip shows the assembled robot and its animated display.',
  },
  model: {
    label: '3D model',
    title: 'A printed shell.',
    description: 'Rotate the CAD model to examine the front panel, controls, side lettering and removable rear hatch. The lens cutout uses the current D17 geometry.',
  },
  exploded: {
    label: 'Exploded view',
    title: 'What fits inside.',
    description: 'Explore the electronics and enclosure in 3D. Select a component for a closer look, or adjust the spacing to see how the assembly fits together.',
  },
} as const

export const parts = {
  all: ['Full assembly', 'The shell, limbs, side lettering and electronics separate as you move the slider. Electronics and loose cable runs use approximate geometry.'],
  body: ['BMO enclosure', 'The original 3D-printed shell houses the electronics and includes the original mounting points for the limbs, lettering and panels.'],
  front: ['Faceplate', 'The magnetic front panel carries the decorative controls and the current Ø17 mm camera opening.'],
  pi: ['Raspberry Pi 5', 'The 8 GB board is modelled with a GPIO header, Ethernet, stacked USB ports, USB-C, micro-HDMI and a microSD slot. It sits behind the display.'],
  cooler: ['Active Cooler', 'The Raspberry Pi Active Cooler adds a finned aluminium heatsink and a blower fan over the board.'],
  display: ['Waveshare display', 'The 7-inch 800 × 480 capacitive DSI touchscreen has a front panel, a rear PCB and a ribbon connector. It sits in the printed display tray.'],
  sd: ['Kingston microSD', 'The 64 GB Canvas Go! Plus card is modelled at 11 × 15 × 1 mm with its keyed outline and gold contacts. It fits into the Raspberry Pi card slot.'],
  camera: ['Camera', 'The USB UVC camera, identified in the project as Realtek 0bda:5842, is shown with its PCB and lens. The nominal Ø15 mm lens has a 1 mm radial gap at the Ø17 mm opening.'],
  audio: ['UGREEN CM129', 'The 40964 USB audio adapter is shown with its volume dial, mute controls, USB-A lead and three 3.5 mm jacks. Its placement inside the model is illustrative.'],
  mic: ['Mirfak MC1P', 'The 3.5 mm lavalier microphone has a foam windscreen, lapel clip and plug. Its placement inside the model is illustrative.'],
  speaker: ['Defender SPK-22', 'One complete speaker from the SPK-22 pair sits in a printed frame. Its driver faces the vents in the removable rear hatch.'],
  power: ['27 W power supply', 'The official Raspberry Pi USB-C power supply is shown next to the robot, where it sits in use. The plug shape is illustrative.'],
  magnets: ['N40 magnets', 'The parts list includes 30 N40 magnets. This view shows the 24 CAD positions for 8 × 3 mm discs in the faceplate and rear-hatch pairs.'],
  rear: ['Rear hatch', 'The removable magnetic hatch gives access to the internals. Slots let sound from the speaker reach the outside.'],
  'arm-left': ['Left arm', 'The printed left arm pulls out sideways from its mount in the shell.'],
  'arm-right': ['Right arm', 'The printed right arm pulls out sideways from its mount in the shell.'],
  'leg-left': ['Left leg', 'The printed left leg separates downward from the shell.'],
  'leg-right': ['Right leg', 'The printed right leg separates downward from the shell.'],
  'text-left': ['Left BMO lettering', 'The three raised letters lift away from the left side of the shell.'],
  'text-right': ['Right BMO lettering', 'The three raised letters lift away from the right side of the shell.'],
} as const

export const pipeline = [
  ['Touch', 'Tap the display.', 'A tap starts the listening cycle. Touch control also lets the user interrupt playback or cancel an active turn.', 'idle', 'Idle'],
  ['Listen', 'Speak naturally.', 'The microphone records the utterance. Voice activity detection finds the end of speech.', 'listening', 'Listening'],
  ['Transcribe', 'Turn speech into text.', 'The speech recogniser returns text for the conversation engine.', 'thinking', 'Transcribing'],
  ['AI response', 'Compose the reply.', 'The dialogue model uses the current text and conversation context to generate a reply.', 'thinking', 'Thinking'],
  ['Speak', 'Hear the response.', 'Piper synthesises speech on the Pi. A short follow-up window lets the user continue the conversation.', 'speaking', 'Speaking'],
] as const

export const arcadeGames = [
  ['Tic-tac-toe', 'Strategy', 'Tap a square to place your mark. Make a line of three against a local minimax opponent.', 'tic-tac-toe'],
  ['Pong', 'Arcade', 'Move the paddle to return the ball and score when the opponent misses.', 'pong'],
  ['Snake', 'Arcade', 'Steer the snake to collect food and avoid running into the walls or your own tail.', 'snake'],
  ['Breakout', 'Arcade', 'Move the paddle under the ball to clear the bricks.', 'breakout'],
  ['Memory Game', 'Memory', 'Tap two cards and remember their positions until you find every pair.', 'memory'],
  ['2048', 'Puzzle', 'Swipe to slide and merge matching tiles. Aim for the 2048 tile.', '2048'],
  ['BMO Says', 'Memory', 'Watch BMO’s sequence and repeat it in the same order as it grows.', 'bmo-says'],
  ['Flappy BMO', 'Arcade', 'Tap to rise and time your movement through the gaps.', 'flappy'],
  ['Space Invaders', 'Action', 'Move across the screen and shoot the descending invaders.', 'invaders'],
  ['Chess', 'Strategy', 'Select a piece and then a destination square. Play against a local computer opponent or take turns on the same screen.', 'chess'],
] as const

export const lesson = [
  { speaker: 'BMO', line: 'Let’s practise ordering at a café. What would you like to order?', button: 'Say “I want a coffee”' },
  { speaker: 'You', line: 'I want a coffee.', button: 'Get a more polite phrase' },
  { speaker: 'BMO', line: 'Try “Could I have a coffee, please?” Use “Could I have…?” to make a polite request. Would you like milk?', button: 'Try the phrase' },
  { speaker: 'You', line: 'Could I have a coffee with a little milk, please?', button: 'See BMO’s feedback' },
  { speaker: 'BMO', line: 'Nice work. You made a polite request. “A little milk” means a small amount of milk. Next time, try ordering tea the same way.', button: 'Try again' },
] as const

export const photos = [
  { src: 'prototype-front.webp', alt: 'Front view of the powered BMO prototype' },
  { src: 'prototype-angle.webp', alt: 'Three-quarter view of the assembled prototype' },
  { src: 'inside.webp', alt: 'Open enclosure with its speaker and internal fittings' },
  { src: 'faceplate.webp', alt: 'Removable front panel and camera mount' },
  { src: 'pi.webp', alt: 'Raspberry Pi, display ribbon cable and active cooler' },
  { src: 'enclosure-open.webp', alt: 'Open enclosure showing the display cassette, magnets, speaker, wiring and camera' },
] as const

export const controlScreens = [
  {
    src: 'panel-overview.webp',
    title: 'System overview',
    alt: 'BMO Control Center System overview',
    description: 'Check the face state, connected peripherals and Raspberry Pi services in one view.',
  },
  {
    src: 'panel-tutor.webp',
    title: 'English Tutor',
    alt: 'BMO Control Center English Tutor settings and lesson topics',
    description: 'Choose the CEFR level, correction style and speech speed. Review grammar topics, vocabulary and progress.',
  },
  {
    src: 'panel-face.webp',
    title: 'Face and expressions',
    alt: 'BMO Control Center face preview and emotion controls',
    description: 'Preview expressions, adjust the mouth and check how the robot’s display reflects its state.',
  },
] as const

export const learningScreens = [
  { src: 'learning-menu.webp', title: 'Learning menu', alt: 'BMO English Tutor menu with eight learning modes', description: 'Eight modes bring English practice together on the touchscreen. The menu shows your level, completed lessons and saved vocabulary.' },
  { src: 'learning-grammar.webp', title: 'Grammar', alt: 'Grammar topic picker with CEFR levels and rule summaries', description: 'Browse 18 grammar topics. Open a topic for a rule, examples and a practice exercise.' },
  { src: 'learning-speaking.webp', title: 'Speaking', alt: 'Speaking practice screen with Start dialogue and Switch mode buttons', description: 'Start a spoken dialogue with BMO. Fluency mode focuses on major mistakes, while Accuracy mode gives more detailed corrections.' },
  { src: 'learning-vocabulary.webp', title: 'Vocabulary', alt: 'Illustrated vocabulary card with a translation and example sentence', description: 'Read illustrated word cards with translations and examples. Listen to a word or play it back more slowly.' },
  { src: 'learning-camera.webp', title: 'Camera', alt: 'Camera Learning screen with object, text and homework controls', description: 'The camera screen offers three tasks for a captured frame. Ask BMO about an object, read printed text or show a homework exercise.' },
  { src: 'learning-reading.webp', title: 'Reading', alt: 'Reading view with an English passage, Russian translation and a comprehension question', description: 'Read a short English passage with a Russian translation and a comprehension question. Listen at normal or slower speed.' },
  { src: 'learning-homework.webp', title: 'Homework', alt: 'Homework Assistant screen with hint and camera buttons', description: 'Say a sentence or show an exercise to the camera. BMO offers a hint so you can work through the correction yourself.' },
  { src: 'learning-quiz.webp', title: 'Quiz', alt: 'Quiz view with four answer choices and a placement test option', description: 'Choose an answer and get feedback. The separate ten-question placement quiz estimates your CEFR level.' },
  { src: 'learning-progress.webp', title: 'Progress', alt: 'Progress dashboard with level, completed lessons and frequent mistakes', description: 'Review completed topics, saved words and common mistakes. Set your level from A1 to C1 and choose how BMO handles corrections.' },
] as const
