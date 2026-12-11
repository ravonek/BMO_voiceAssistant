import { learningScreens } from './content'
import type { Expression } from './faces'

const modes = [
  ['grammar', 'Grammar', 'Rules and examples', 'mint'],
  ['speaking', 'Speaking', 'Guided conversation', 'green'],
  ['vocabulary', 'Vocabulary', 'Words and pronunciation', 'gold'],
  ['camera', 'Camera', 'Learn from an image', 'blue'],
  ['reading', 'Reading', 'Short texts and translation', 'lilac'],
  ['homework', 'Homework', 'Hints and corrections', 'coral'],
  ['quiz', 'Quiz', 'Check your English', 'gold'],
  ['progress', 'Progress', 'Review this session', 'mint'],
] as const
type Mode = typeof modes[number][0]

const words = [
  { id: 'apple', word: 'Apple', ru: 'яблоко', example: 'This is an apple.', icon: '🍎' },
  { id: 'cup', word: 'Cup', ru: 'чашка', example: 'A cup of tea is on the table.', icon: '☕' },
  { id: 'book', word: 'Book', ru: 'книга', example: 'The book is very interesting.', icon: '📘' },
]

const passages = [
  {
    id: 'morning', title: 'BMO’s Morning', level: 'A1',
    en: 'BMO wakes up early in the morning. The sun is bright. BMO drinks imaginary tea and reads a tiny book.',
    ru: 'Бимо просыпается рано утром. Солнце светит ярко. Бимо пьёт воображаемый чай и читает маленькую книгу.',
    question: 'What does BMO read in the morning?', answers: ['A tiny book', 'A newspaper', 'A letter'], correct: 0,
  },
  {
    id: 'habit', title: 'Small Daily Steps', level: 'B1',
    en: 'Learning a language takes steady curiosity. Even ten minutes of speaking every day builds real confidence.',
    ru: 'Изучение языка требует постоянного любопытства. Даже десять минут разговора каждый день формируют уверенность.',
    question: 'How much speaking practice can help each day?', answers: ['An hour', 'Ten minutes', 'Two minutes'], correct: 1,
  },
]

const grammar = [
  { title: 'Present Simple', rule: 'Use it for habits and routines. Add -s or -es after he, she or it in affirmative sentences.', example: 'I read every evening. She reads every evening.', question: 'She ___ like tea.', answers: ['don’t', 'doesn’t'], correct: 1 },
  { title: 'Present Continuous', rule: 'Use am, is or are with a verb ending in -ing for something happening now.', example: 'He is reading a book.', question: 'I ___ now.', answers: ['am reading', 'is reading'], correct: 0 },
  { title: 'Articles', rule: 'Use a before a consonant sound and an before a vowel sound.', example: 'A book. An apple.', question: 'I want ___ orange.', answers: ['a', 'an'], correct: 1 },
]

const quiz = [
  { question: 'Choose the correct sentence.', answers: ['She don’t like tea.', 'She doesn’t like tea.', 'She doesn’t likes tea.', 'She do not like tea.'], correct: 1, explanation: 'Use doesn’t followed by the base verb.' },
  { question: 'There is ___ apple on the table.', answers: ['a', 'an', 'some', 'any'], correct: 1, explanation: 'Use an before the vowel sound in apple.' },
  { question: 'Which sentence describes something happening now?', answers: ['I read every day.', 'I read yesterday.', 'I am reading now.', 'I will read tomorrow.'], correct: 2, explanation: 'Am reading describes an action in progress.' },
]

const cameraSamples = [
  { title: 'Name an object', image: '🍎', original: '', result: 'Apple · яблоко', example: 'This is an apple.' },
  { title: 'Read text', image: '▤', original: 'Please close the door.', result: 'Пожалуйста, закройте дверь.', example: '“Please” makes this request more polite.' },
  { title: 'Check homework', image: '✎', original: 'She don’t like tea.', result: 'She doesn’t like tea.', example: 'Use doesn’t with he, she or it.' },
]

const speakingPrompt = 'Good morning! What would you like to order?'

function button(label: string, action: string, options = '') {
  return `<button type="button" class="learning-button" data-learning-action="${action}" ${options}>${label}</button>`
}

function choices(options: readonly string[], selected: number | null, correct: number) {
  return `<div class="learning-choices">${options.map((label, i) => {
    const outcome = selected === i ? `data-result="${i === correct ? 'correct' : 'incorrect'}"` : ''
    return button(label, `answer-${i}`, `aria-pressed="${selected === i}" ${outcome}`)
  }).join('')}</div>`
}

function activityTitle(title: string, instruction: string) {
  return `<div class="learning-heading"><h4 tabindex="-1" id="learning-activity-title">${title}</h4><p>${instruction}</p></div>`
}

function feedback(answer: number | null, correct: number, explanation: string) {
  if (answer === null) return ''
  const result = answer === correct ? 'Correct.' : 'Try again.'
  return `<p class="learning-feedback" role="status">${result}${explanation ? ` ${explanation}` : ''}</p>`
}

export function mountLearningCenter({
  openScreenshots,
  animate,
  reducedMotion,
}: {
  openScreenshots: (trigger: HTMLButtonElement, index: number) => void
  animate: (element: Element, keyframes: Keyframe[], duration?: number) => void
  reducedMotion: MediaQueryList
}) {
  const stage = document.querySelector<HTMLElement>('#learning-stage')!
  const back = document.querySelector<HTMLButtonElement>('#learning-back')!
  const screenshots = document.querySelector<HTMLButtonElement>('#learning-screenshots')!
  const title = document.querySelector<HTMLElement>('#learning-view-title')!
  const description = document.querySelector<HTMLElement>('#learning-description')!
  const announcement = document.querySelector<HTMLElement>('#learning-announcement')!
  const audioStatus = document.querySelector<HTMLElement>('#learning-audio-status')!
  const companion = document.querySelector<HTMLElement>('#learning-companion')!
  const player = new Audio()
  const savedWords = new Set<string>()
  const studiedTopics = new Set<string>()
  const quizAnswers = new Map<number, number>()
  let mode: Mode | null = null
  let topicIndex = 0
  let wordIndex = 0
  let passageIndex = 0
  let cameraIndex = 0
  let quizIndex = 0
  let grammarAnswer: number | null = null
  let readingAnswer: number | null = null
  let speakingMode: 'Fluency' | 'Accuracy' = 'Fluency'
  let dialogueOpen = false
  let dialogueAnswer = false
  let translationOpen = false
  let homeworkStep = 0
  let cameraResult = false
  let audioClip = ''
  let audioRequest = 0
  let finishTyping: (() => void) | undefined
  let reactionTimer: number | undefined

  const screenIndex = () => modes.findIndex(([id]) => id === mode) + 1
  screenshots.onclick = () => openScreenshots(screenshots, screenIndex())
  screenshots.hidden = false

  function setFace(expression: Expression, hold = 0) {
    window.clearTimeout(reactionTimer)
    companion.dataset.face = expression
    if (hold) reactionTimer = window.setTimeout(() => setFace('idle'), hold)
  }

  function celebrate(anchor: HTMLElement) {
    if (reducedMotion.matches) return
    const sparks = document.createElement('span')
    sparks.className = 'learning-sparks'
    sparks.setAttribute('aria-hidden', 'true')
    for (let index = 0; index < 8; index++) sparks.append(document.createElement('i'))
    anchor.append(sparks)
    window.setTimeout(() => sparks.remove(), 620)
  }

  function clearAudio() {
    audioRequest++
    player.pause()
    setFace('idle')
    audioStatus.hidden = true
  }

  async function playAudio(clip: string, slow: boolean) {
    const request = ++audioRequest
    if (audioClip !== clip) {
      player.src = new URL(`media/tutor-bmo-${clip}.mp3`, document.baseURI).href
      audioClip = clip
    }
    player.playbackRate = slow ? .72 : 1
    player.currentTime = 0
    audioStatus.textContent = slow ? 'Playing slowly…' : 'Playing audio…'
    audioStatus.hidden = false
    try {
      await player.play()
    } catch {
      if (request === audioRequest) {
        audioStatus.textContent = 'Audio could not play. Tap the audio button to retry.'
        setFace('idle')
      }
    }
  }
  player.addEventListener('playing', () => setFace('speaking'))
  player.addEventListener('waiting', () => { if (!player.paused) setFace('thinking') })
  player.addEventListener('pause', () => {
    if (companion.dataset.face === 'speaking' || companion.dataset.face === 'thinking') setFace('idle')
  })
  player.addEventListener('ended', () => { audioStatus.hidden = true; setFace('idle') })
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) finishTyping?.()
  })

  function typeSpeakingPrompt() {
    if (reducedMotion.matches) return
    const line = stage.querySelector<HTMLElement>('.learning-transcript')!
    const skip = line.querySelector<HTMLButtonElement>('[data-learning-action="finish-typing"]')!
    const typed = document.createElement('span')
    typed.className = 'message-typed'
    typed.setAttribute('aria-hidden', 'true')
    line.querySelector('.message-body')!.append(typed)
    line.dataset.typing = 'writing'
    skip.hidden = false

    const started = performance.now()
    let frame: number
    let visible = 0
    finishTyping = () => {
      cancelAnimationFrame(frame)
      delete line.dataset.typing
      typed.remove()
      if (document.activeElement === skip) {
        stage.querySelector<HTMLButtonElement>('[data-learning-action="listen"]')?.focus({ preventScroll: true })
      }
      skip.hidden = true
      finishTyping = undefined
    }
    function advance(now: number) {
      const hasAudioTime = Number.isFinite(player.duration) && player.duration > 0 && player.currentTime > 0
      const progress = hasAudioTime
        ? player.currentTime / (player.duration * .94)
        : (now - started - 420) / 1850
      const count = Math.min(speakingPrompt.length, Math.floor(progress * speakingPrompt.length))
      if (count > visible) {
        visible = count
        typed.textContent = speakingPrompt.slice(0, count)
      }
      if (visible === speakingPrompt.length) finishTyping?.()
      else frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
  }

  const audioButtons = `${button('Listen', 'listen')}${button('Play slower', 'slow')}`

  function render() {
    switch (mode) {
      case null:
        return `
          ${activityTitle('Choose an activity', 'Explore the Learning Center and try a short practice example.')}
          <div id="learning-menu" class="learning-menu" role="group" aria-label="Explore BMO’s learning modes">
            ${modes.map(([id, name, detail, colour]) => `
              <button type="button" class="learning-tile" data-learning-action="open-${id}" data-colour="${colour}">
                <span class="learning-tile-icon" aria-hidden="true"></span>
                <strong>${name}</strong><small>${detail}</small><span class="learning-tile-arrow" aria-hidden="true">↗</span>
              </button>`).join('')}
          </div>`
      case 'speaking':
        return `${activityTitle('Speaking', 'Choose how much feedback you want, then practise a café conversation.')}
          <div class="learning-actions" role="group" aria-label="Speaking mode">
            ${button('Fluency', 'fluency', `aria-pressed="${speakingMode === 'Fluency'}"`)}
            ${button('Accuracy', 'accuracy', `aria-pressed="${speakingMode === 'Accuracy'}"`)}
          </div>
          <div class="learning-card"><p>${speakingMode === 'Fluency' ? 'Focus on keeping the conversation going. BMO highlights mistakes that make your meaning unclear.' : 'Focus on grammar and word choice. BMO points out smaller details and explains corrections.'}</p>
            ${dialogueOpen ? `<blockquote class="learning-transcript">
              <div class="learning-transcript-head"><small>BMO</small>${button('Show full message', 'finish-typing', 'hidden')}</div>
              <span class="message-body"><span class="message-full">${speakingPrompt}</span></span>
            </blockquote>
              <div class="learning-actions">${audioButtons}${button(dialogueAnswer ? 'Hide example reply' : 'Show example reply', 'reply', `aria-expanded="${dialogueAnswer}"`)}${button('End dialogue', 'end-dialogue')}</div>
              ${dialogueAnswer ? '<p class="learning-feedback">Try saying “Could I have a coffee, please?”</p>' : ''}
              <p class="learning-note">Practise aloud with the sample. Live voice conversation runs on the robot.</p>`
              : `<div class="learning-actions">${button('Start dialogue', 'start-dialogue', 'data-primary')}</div>`}
          </div>`
      case 'grammar': {
        const topic = grammar[topicIndex]
        return `${activityTitle('Grammar', 'Read a rule and try a question. The robot includes 18 grammar topics.')}
          <div class="learning-actions" role="group" aria-label="Grammar topics">
            ${grammar.map(({ title }, i) => button(title, `topic-${i}`, `aria-pressed="${topicIndex === i}"`)).join('')}
          </div><div class="learning-card"><p>${topic.rule}</p><blockquote>${topic.example}</blockquote>
          <p class="learning-question">${topic.question}</p>${choices(topic.answers, grammarAnswer, topic.correct)}
          ${feedback(grammarAnswer, topic.correct, '')}</div>`
      }
      case 'vocabulary': {
        const entry = words[wordIndex]
        const saved = savedWords.has(entry.id)
        return `${activityTitle('Vocabulary', 'Listen to an example and save a word to this session.')}
          <div class="learning-card"><div class="learning-word">
            <span class="learning-illustration" aria-hidden="true">${entry.icon}</span>
            <div><strong>${entry.word}</strong><p lang="ru">${entry.ru}</p></div>
          </div><blockquote>${entry.example}</blockquote>
          <div class="learning-actions">${audioButtons}${button(saved ? 'Remove saved word' : 'Save word', 'save-word', `aria-pressed="${saved}"`)}</div></div>
          <div class="learning-pager">${button('← Previous word', 'previous-word')}<span>${wordIndex + 1} of ${words.length}</span>${button('Next word →', 'next-word')}</div>`
      }
      case 'camera': {
        const sample = cameraSamples[cameraIndex]
        return `${activityTitle('Camera', 'Choose a task and explore it with a sample frame.')}
          <div class="learning-actions" role="group" aria-label="Camera tasks">
            ${cameraSamples.map(({ title }, i) => button(title, `camera-${i}`, `aria-pressed="${cameraIndex === i}"`)).join('')}
          </div>
          <div class="learning-card"><div class="learning-camera-frame"><span aria-hidden="true">${sample.image}</span><p>${sample.original || 'An apple on a desk'}</p></div>
          <div class="learning-actions">${button(cameraResult ? 'Hide sample result' : 'Show sample result', 'camera-result', `data-primary aria-expanded="${cameraResult}"`)}</div>
          ${cameraResult ? `<div class="learning-feedback"><strong>${sample.result}</strong><p>${sample.example}</p></div>` : ''}</div>`
      }
      case 'reading': {
        const passage = passages[passageIndex]
        return `${activityTitle('Reading', 'Read a short passage and check what you understood.')}
          <div class="learning-card"><h5>${passage.title} <span class="learning-level">${passage.level}</span></h5>
            <p>${passage.en}</p><div class="learning-actions">${audioButtons}${button(translationOpen ? 'Hide translation' : 'Show translation', 'translate', `aria-expanded="${translationOpen}"`)}</div>
            ${translationOpen ? `<p class="learning-feedback" lang="ru">${passage.ru}</p>` : ''}
            <p class="learning-question">${passage.question}</p>${choices(passage.answers, readingAnswer, passage.correct)}
            ${feedback(readingAnswer, passage.correct, '')}
          </div>
          <div class="learning-pager">${button('← Previous text', 'previous-text')}<span>${passageIndex + 1} of ${passages.length}</span>${button('Next text →', 'next-text')}</div>`
      }
      case 'homework':
        return `${activityTitle('Homework', 'Try correcting this sentence with a hint from BMO.')}
          <div class="learning-card"><blockquote>She don’t like tea.</blockquote>
            <div class="learning-actions">${button(homeworkStep ? 'Reset example' : 'Show hint', homeworkStep ? 'reset-homework' : 'hint')}
            ${homeworkStep === 1 ? button('Show correction', 'correction', 'data-primary') : ''}</div>
            ${homeworkStep === 1 ? '<p class="learning-feedback">Which form of “do” goes with she?</p>' : ''}
            ${homeworkStep === 2 ? '<p class="learning-feedback"><strong>She doesn’t like tea.</strong> Use doesn’t with he, she or it.</p>' : ''}
          </div>`
      case 'quiz': {
        const item = quiz[quizIndex]
        const answer = quizAnswers.get(quizIndex) ?? null
        return `${activityTitle('Quiz', `Question ${quizIndex + 1} of ${quiz.length}. Choose an answer.`)}
          <progress class="learning-quiz-meter" value="${quizAnswers.size}" max="${quiz.length}" aria-label="Quiz questions answered"></progress>
          <div class="learning-card"><p class="learning-question">${item.question}</p>${choices(item.answers, answer, item.correct)}
            ${answer === null ? '' : `<p class="learning-feedback" role="status">${answer === item.correct ? 'Correct.' : 'Review the rule.'} ${item.explanation}</p>`}
            <div class="learning-actions">${button('Restart quiz', 'reset-quiz')}${answer !== null ? button(quizIndex + 1 < quiz.length ? 'Next question →' : 'View progress →', 'next-question', 'data-primary') : ''}</div>
          </div>`
      }
      case 'progress': {
        const correct = quiz.filter((item, index) => quizAnswers.get(index) === item.correct).length
        return `${activityTitle('Progress', 'Review your work from this visit. BMO tracks a separate profile on the robot.')}
          <dl class="learning-stats">
            <div><dt>Grammar topics passed</dt><dd>${studiedTopics.size}</dd></div>
            <div><dt>Saved words</dt><dd>${savedWords.size}</dd></div>
            <div><dt>Correct quiz answers</dt><dd>${correct} / ${quiz.length}</dd></div>
          </dl>
          ${savedWords.size ? `<p class="learning-feedback">Saved words · ${words.filter(({ id }) => savedWords.has(id)).map(({ word }) => word).join(', ')}</p>` : ''}
          <div class="learning-actions">${button('Open quiz', 'open-quiz')}${button('Open vocabulary', 'open-vocabulary')}</div>`
      }
    }
  }

  function renderStage(actionToFocus?: string) {
    const transcript = finishTyping && stage.querySelector('.learning-transcript')
    stage.innerHTML = render()
    if (transcript) stage.querySelector('.learning-transcript')?.replaceWith(transcript)
    const target = actionToFocus && Array.from(stage.querySelectorAll<HTMLButtonElement>('button'))
      .find(control => control.dataset.learningAction === actionToFocus)
    const heading = stage.querySelector<HTMLElement>('#learning-activity-title')
    if (actionToFocus) {
      const focus = target || heading
      focus?.focus({ preventScroll: true })
      const top = focus?.getBoundingClientRect().top
      const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0
      if (top !== undefined && (top < headerBottom || top >= window.innerHeight - 48)) {
        focus?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
    }
    return target || undefined
  }

  function openMode(next: Mode | null, returnTo?: Mode) {
    finishTyping?.()
    clearAudio()
    mode = next
    announcement.textContent = ''
    const screen = learningScreens[screenIndex()]
    back.hidden = next === null
    title.textContent = screen.title
    description.textContent = next ? screen.description : 'Choose one of eight activities to try a short example.'
    renderStage(returnTo ? `open-${returnTo}` : next ? 'heading' : undefined)
    if (next) {
      const heading = stage.querySelector('.learning-heading')!
      animate(heading, [{ opacity: .45, translate: '0 7px' }, { opacity: 1, translate: '0 0' }], 260)
      animate(stage, [{ opacity: .65 }, { opacity: 1 }], 240)
    } else {
      stage.querySelector('.learning-menu')?.classList.add('learning-menu-enter')
    }
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return
    const tile = (event.target as Element).closest<HTMLElement>('.learning-tile')
    if (!tile) return
    const box = tile.getBoundingClientRect()
    tile.style.setProperty('--glow-x', `${event.clientX - box.left}px`)
    tile.style.setProperty('--glow-y', `${event.clientY - box.top}px`)
  })

  back.onclick = () => { if (mode) openMode(null, mode) }
  stage.addEventListener('click', event => {
    const control = (event.target as Element).closest<HTMLButtonElement>('button[data-learning-action]')
    const action = control?.dataset.learningAction
    if (!action) return
    const [command, value] = action.split('-')
    const index = Number(value)
    if (command === 'open') {
      const target = modes.find(([id]) => id === value)
      if (target) openMode(target[0])
      return
    }
    if (command === 'listen' || command === 'slow') {
      finishTyping?.()
      const clip = mode === 'speaking' ? 'speaking' : mode === 'reading' ? passages[passageIndex].id : words[wordIndex].id
      void playAudio(clip, command === 'slow')
      if (mode === 'speaking') typeSpeakingPrompt()
      return
    }
    let focus = action
    let correct: boolean | undefined
    switch (action) {
      case 'fluency': speakingMode = 'Fluency'; break
      case 'accuracy': speakingMode = 'Accuracy'; break
      case 'start-dialogue':
        dialogueOpen = true
        focus = 'listen'
        void playAudio('speaking', false)
        break
      case 'finish-typing': finishTyping?.(); return
      case 'end-dialogue': finishTyping?.(); clearAudio(); dialogueOpen = false; dialogueAnswer = false; focus = 'start-dialogue'; break
      case 'reply': dialogueAnswer = !dialogueAnswer; break
      case 'previous-word':
      case 'next-word':
        clearAudio()
        wordIndex = (wordIndex + words.length + (command === 'next' ? 1 : -1)) % words.length
        announcement.textContent = words[wordIndex].word
        break
      case 'save-word': {
        const { id, word } = words[wordIndex]
        const removed = savedWords.delete(id)
        if (!removed) savedWords.add(id)
        announcement.textContent = removed ? `${word} removed` : `${word} saved`
        break
      }
      case 'camera-result': cameraResult = !cameraResult; break
      case 'translate': translationOpen = !translationOpen; break
      case 'previous-text':
      case 'next-text':
        clearAudio()
        passageIndex = (passageIndex + passages.length + (command === 'next' ? 1 : -1)) % passages.length
        readingAnswer = null
        translationOpen = false
        announcement.textContent = passages[passageIndex].title
        break
      case 'hint': homeworkStep = 1; focus = 'correction'; break
      case 'correction': homeworkStep = 2; focus = 'reset-homework'; break
      case 'reset-homework': homeworkStep = 0; focus = 'hint'; break
      case 'reset-quiz': quizIndex = 0; quizAnswers.clear(); focus = 'heading'; break
      case 'next-question':
        if (quizIndex + 1 === quiz.length) {
          openMode('progress')
          return
        }
        quizIndex++
        focus = 'heading'
        break
      default:
        if (command === 'topic') { topicIndex = index; grammarAnswer = null }
        if (command === 'camera') { cameraIndex = index; cameraResult = false }
        if (command === 'answer') {
          if (mode === 'quiz') {
            quizAnswers.set(quizIndex, index)
            correct = quiz[quizIndex].correct === index
          }
          if (mode === 'reading') {
            readingAnswer = index
            correct = passages[passageIndex].correct === index
          }
          if (mode === 'grammar') {
            grammarAnswer = index
            const topic = grammar[topicIndex]
            correct = index === topic.correct
            if (correct) studiedTopics.add(topic.title)
          }
        }
    }
    const target = renderStage(focus)
    if (action === 'start-dialogue') {
      typeSpeakingPrompt()
      animate(stage.querySelector('.learning-transcript')!, [{ opacity: .55 }, { opacity: 1 }], 290)
    }
    if (correct !== undefined && target) {
      const feedback = stage.querySelector('.learning-feedback')!
      if (correct) celebrate(target)
      feedback.classList.add(correct ? 'learning-confirmed' : 'learning-retry')
      if (player.paused) setFace(correct ? 'happy' : 'confused', 900)
    }
    if (action === 'save-word' && target?.getAttribute('aria-pressed') === 'true') {
      celebrate(target)
      if (player.paused) setFace('happy', 900)
    }
    if (action === 'camera-result' && cameraResult) {
      stage.querySelector('.learning-camera-frame')?.classList.add('learning-scanned')
      stage.querySelector('.learning-feedback')?.classList.add('learning-scan-result')
      setFace('surprised', 750)
    }
    if (action === 'previous-word' || action === 'next-word') {
      const side = command === 'next' ? 1 : -1
      animate(stage.querySelector('.learning-word')!, [{ opacity: .5, translate: `${side * 10}px 0` }, { opacity: 1, translate: '0 0' }], 280)
    }
    if (action === 'previous-text' || action === 'next-text' || action === 'next-question' || command === 'topic') {
      animate(stage.querySelector('.learning-card')!, [{ opacity: .56 }, { opacity: 1 }], 250)
    }
    if (action === 'reply' || action === 'translate' || action === 'hint' || action === 'correction') {
      const feedback = stage.querySelector('.learning-feedback')
      if (feedback) animate(feedback, [{ opacity: .35 }, { opacity: 1 }], 270)
    }
  })
  renderStage()
}
