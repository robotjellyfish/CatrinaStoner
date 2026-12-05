(() => {
  const controls = document.querySelector('[data-tts-controls]');
  if (!controls || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    controls?.remove();
    return;
  }

  const target = document.querySelector(controls.dataset.ttsTarget);
  const button = controls.querySelector('[data-tts-toggle]');
  const status = controls.querySelector('[data-tts-status]');
  const synth = window.speechSynthesis;
  let chunks = [];
  let index = 0;
  let stopped = true;
  let voices = [];

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const setButton = (playing) => {
    button.textContent = playing ? '⏸' : '▶';
    button.setAttribute('aria-label', playing ? 'Pause narration' : 'Listen to this page');
    button.setAttribute('aria-pressed', String(playing));
  };

  const voiceScore = (voice) => {
    const name = voice.name.toLowerCase();
    const lang = voice.lang.toLowerCase();
    let score = 0;
    if (name.includes('british racing green')) score += 2000;
    if (name.includes('google uk english')) score += 1800;
    if (name.includes('british')) score += 1600;
    if (name.includes('daniel')) score += 1500;
    if (lang === 'en-gb') score += 1400;
    if (name.includes('clear') || name.includes('natural')) score += 250;
    if (lang.startsWith('en')) score += 100;
    return score;
  };

  const refreshVoices = () => {
    voices = synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('en'));
    voices.sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
  };

  const getText = () => {
    const clone = target.cloneNode(true);
    clone.querySelectorAll('.tts-controls, script, style, nav, footer').forEach((element) => element.remove());
    return (clone.innerText || clone.textContent || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const makeChunks = (text, maxLength = 1800) => {
    const sentences = text.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [text];
    const result = [];
    let current = '';
    sentences.forEach((sentence) => {
      const next = current ? `${current} ${sentence.trim()}` : sentence.trim();
      if (current && next.length > maxLength) {
        result.push(current);
        current = sentence.trim();
      } else {
        current = next;
      }
    });
    if (current) result.push(current);
    return result;
  };

  const finish = () => {
    stopped = true;
    index = 0;
    setButton(false);
    setStatus('Ready to listen');
  };

  const speakNext = () => {
    if (stopped || index >= chunks.length) {
      finish();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    if (voices[0]) utterance.voice = voices[0];
    utterance.lang = voices[0]?.lang || 'en-GB';
    utterance.rate = 1.05;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.onend = () => {
      index += 1;
      speakNext();
    };
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        finish();
        setStatus('Speech could not be played');
      }
    };
    synth.speak(utterance);
    setStatus(`Reading section ${index + 1} of ${chunks.length}`);
  };

  button.addEventListener('click', () => {
    if (synth.paused && !stopped) {
      synth.resume();
      setButton(true);
      setStatus(`Reading section ${index + 1} of ${chunks.length}`);
      return;
    }
    if (!stopped) {
      synth.pause();
      setButton(false);
      setStatus('Paused');
      return;
    }
    chunks = makeChunks(getText());
    if (!chunks.length) return;
    stopped = false;
    index = 0;
    setButton(true);
    speakNext();
  });

  synth.addEventListener?.('voiceschanged', refreshVoices);
  refreshVoices();
  setButton(false);
  window.addEventListener('beforeunload', () => synth.cancel());
})();
