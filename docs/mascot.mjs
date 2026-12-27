const mascot = document.querySelector('.mascot');
const downloadLink = document.querySelector('.download-link');
const stage = mascot.closest('main');
const face = mascot.querySelector('.face');
const context = face.getContext('2d');
const artScale = 4;
const artWidth = face.width / artScale;
const artHeight = face.height / artScale;

const eyeOrigins = [{ x: 36, y: 49 }, { x: 52, y: 50 }];
const eyeWidth = 10;
const eyeHeight = 8;
const gazeCenter = { x: 49, y: 53.5 };
const gazeDepth = 24;
const neutralGaze = 4;
const eyeFrames = new Image();
eyeFrames.src = './mascot/eyes.png';

const mouth = { x: 39, y: 68, width: 20, height: 12 };
const mouthFrames = new Image();
mouthFrames.src = './mascot/mouth.png';
const framesPerSecond = 24;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (context) {
  context.scale(artScale, artScale);
  context.imageSmoothingEnabled = false;
}

const voice = document.querySelector('audio');
// Each digit selects a mouth shape from the recorded voice envelope, sampled at 24 Hz.
const greetings = [
  {
    source: voice.getAttribute('src'),
    mouthCues: '1123444444432233234432111133332123332211111111111111',
  },
  {
    source: './mascot/habibi.mp3',
    mouthCues: '11123343321233344344432221122211112343344443332111112234334434433221122233333333321111111233333333332',
  },
];
const downloadPhrases = [
  {
    source: './mascot/download.mp3',
    mouthCues: '1111111111123444434444434444443332221112433444322233322332232223433333332',
  },
  {
    source: './mascot/nu-voznya.mp3',
    mouthCues: '11134443244323444444333333212221',
  },
  {
    source: './mascot/vse-budet.mp3',
    mouthCues: '11112244444432233322222111111111111111111111111111111111',
  },
];

let gazeFrame = neutralGaze;
let mouthFrame = 0;
let speechAnimation = 0;
let activePhrase = greetings[0];
let nextGreeting = 0;
let nextDownloadPhrase = 0;
let downloadNeedsGesture = false;
let hasGreeted = false;

function followPointer(event) {
  if (event.pointerType === 'touch' || !context || !eyeFrames.naturalWidth) return;

  const { left, top, width, height } = face.getBoundingClientRect();
  const x = (event.clientX - left) * artWidth / width - gazeCenter.x;
  const y = (event.clientY - top) * artHeight / height - gazeCenter.y;

  // Project one target in front of the face so both eyes rotate together.
  const distance = Math.hypot(x, y, gazeDepth);
  const column = Math.round(x / distance) + 1;
  const row = Math.round(y / distance) + 1;
  const frame = row * 3 + column;
  if (frame === gazeFrame) return;

  if (frame === neutralGaze) {
    resetGaze();
    return;
  }

  gazeFrame = frame;
  eyeOrigins.forEach((eye, index) => {
    context.drawImage(eyeFrames,
      frame * eyeWidth, index * eyeHeight, eyeWidth, eyeHeight,
      eye.x, eye.y, eyeWidth, eyeHeight);
  });
}

function resetGaze() {
  if (gazeFrame === neutralGaze) return;
  gazeFrame = neutralGaze;
  for (const eye of eyeOrigins) {
    context.clearRect(eye.x, eye.y, eyeWidth, eyeHeight);
  }
}

function paintMouth(frame) {
  if (!context || !mouthFrames.naturalWidth || frame === mouthFrame) return;
  mouthFrame = frame;

  if (frame === 0) {
    context.clearRect(mouth.x, mouth.y, mouth.width, mouth.height);
    return;
  }

  const sourceWidth = mouth.width * artScale;
  const sourceHeight = mouth.height * artScale;
  context.drawImage(mouthFrames,
    (frame - 1) * sourceWidth, 0, sourceWidth, sourceHeight,
    mouth.x, mouth.y, mouth.width, mouth.height);
}

function animateSpeech() {
  if (reducedMotion.matches || voice.paused || voice.ended) {
    stopSpeech();
    return;
  }

  const cueIndex = Math.floor(voice.currentTime * framesPerSecond);
  paintMouth(Number(activePhrase.mouthCues[cueIndex] ?? 0));
  speechAnimation = requestAnimationFrame(animateSpeech);
}

function stopSpeech() {
  cancelAnimationFrame(speechAnimation);
  speechAnimation = 0;
  paintMouth(0);
}

async function playPhrase(phrase) {
  activePhrase = phrase;
  if (voice.getAttribute('src') !== phrase.source) voice.src = phrase.source;

  try {
    await voice.play();
    return 'playing';
  } catch (error) {
    if (error.name === 'NotAllowedError') return 'blocked';
    if (error.name !== 'AbortError') {
      console.warn('Не удалось воспроизвести реплику.', error);
    }
    return 'failed';
  }
}

async function greet() {
  if (!voice.paused || await playPhrase(greetings[nextGreeting]) !== 'playing') return;
  hasGreeted = true;
  nextGreeting = (nextGreeting + 1) % greetings.length;
}

async function previewDownload() {
  const index = nextDownloadPhrase;
  const result = await playPhrase(downloadPhrases[index]);
  if (nextDownloadPhrase !== index) return;

  downloadNeedsGesture = result === 'blocked';
  if (result === 'playing') {
    nextDownloadPhrase = (index + 1) % downloadPhrases.length;
  }
}

window.addEventListener('pointermove', followPointer, { passive: true });
document.documentElement.addEventListener('pointerleave', resetGaze);
window.addEventListener('blur', resetGaze);

voice.addEventListener('playing', () => {
  if (!speechAnimation) animateSpeech();
});
voice.addEventListener('pause', stopSpeech);
voice.addEventListener('waiting', stopSpeech);
voice.addEventListener('ended', stopSpeech);

downloadLink.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'touch') void previewDownload();
});

document.addEventListener('click', event => {
  if (downloadLink.contains(event.target)) return;

  if (downloadNeedsGesture) {
    void previewDownload();
  } else if (document.body.classList.contains('scene-ready') && stage.contains(event.target) &&
             (!hasGreeted || mascot.contains(event.target))) {
    void greet();
  }
});

async function showScene() {
  const background = document.querySelector('.backdrop img');
  const portrait = mascot.querySelector('img');
  const images = await Promise.allSettled([background.decode(), portrait.decode(), document.fonts.ready]);
  if (images.some(image => image.status === 'rejected')) {
    console.warn('Не удалось загрузить изображение сцены.');
  }

  document.body.classList.add('scene-ready');
  await Promise.allSettled(document.body.getAnimations().map(animation => animation.finished));
  if (!hasGreeted) void greet();
}

void showScene();
