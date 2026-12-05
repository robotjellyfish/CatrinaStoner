(() => {
  const controls = document.querySelector('[data-tts-controls]');
  if (!controls || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    controls?.remove();
    return;
  }

  const target = document.querySelector(controls.dataset.ttsTarget);
  const playButton = controls.querySelector('[data-tts-play]');
  const pauseButton = controls.querySelector('[data-tts-pause]');
  const stopButton = controls.querySelector('[data-tts-stop]');
  const voiceSelect = controls.querySelector('[data-tts-voice]');
  const status = controls.querySelector('[data-tts-status]');
  const synth = window.speechSynthesis;
  let chunks = [];
  let index = 0;
  let stopped = true;
  let voices = [];

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const setButtons = (playing) => {
    playButton.disabled = playing;
    pauseButton.disabled = !playing;
    stopButton.disabled = stopped;
  };

  const voiceScore = (voice) => {
    const name = voice.name.toLowerCase();
    let score = 0;
    if (name.includes('british racing green')) score += 1000;
    if (name.includes('google uk english')) score += 900;
    if (name.includes('uk english')) score += 800;
    if (voice.lang.toLowerCase() === 'en-gb') score += 700;
    if (name.includes('daniel')) score += 650;
    if (voice.lang.toLowerCase().startsWith('en')) score += 100;
    return score;
  };

  const refreshVoices = () => {
    voices = synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('en'));
    if (!voiceSelect || !voices.length) return;
    const previous = voiceSelect.value;
    voiceSelect.replaceChildren();
    voices.sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
    voices.forEach((voice) => {
      const option = document.createElement('option');
      option.value = voice.voiceURI;
      option.textContent = `${voice.name} (${voice.lang})`;
      voiceSelect.append(option);
    });
    const preferred = voices[0];
    voiceSelect.value = voices.some((voice) => voice.voiceURI === previous) ? previous : preferred.voiceURI;
    voiceSelect.disabled = false;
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

  const speakNext = () => {
    if (stopped || index >= chunks.length) {
      stopped = true;
      index = 0;
      setButtons(false);
      setStatus('Ready to listen');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    const selectedVoice = voices.find((voice) => voice.voiceURI === voiceSelect?.value);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = 1.12;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.onend = () => {
      index += 1;
      speakNext();
    };
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        stopped = true;
        setButtons(false);
        setStatus('Speech could not be played');
      }
    };
    synth.speak(utterance);
    setStatus(`Reading section ${index + 1} of ${chunks.length}`);
  };

  playButton.addEventListener('click', () => {
    if (synth.paused && !stopped) {
      synth.resume();
      setStatus(`Reading section ${index + 1} of ${chunks.length}`);
      return;
    }
    if (!stopped) return;
    chunks = makeChunks(getText());
    if (!chunks.length) return;
    stopped = false;
    index = 0;
    setButtons(true);
    speakNext();
  });

  pauseButton.addEventListener('click', () => {
    if (!stopped) {
      synth.pause();
      setStatus('Paused');
      pauseButton.disabled = true;
      playButton.disabled = false;
    }
  });

  stopButton.addEventListener('click', () => {
    synth.cancel();
    stopped = true;
    index = 0;
    setButtons(false);
    setStatus('Ready to listen');
  });

  synth.addEventListener?.('voiceschanged', refreshVoices);
  refreshVoices();
  window.addEventListener('beforeunload', () => synth.cancel());
  setButtons(false);
})();
