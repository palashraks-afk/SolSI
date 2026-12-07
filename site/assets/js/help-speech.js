const unavailable = "On-device speech is unavailable here. You can type instead.";
const unclear = "Speech was unclear. Check or edit the text, or type it in.";
const language = "en-US";

export function bindDictation({ button, field, status, append = false, onText = () => {} }) {
  const label = button.textContent;
  let session = null;

  function finish(current) {
    if (session !== current) return false;
    session = null;
    button.textContent = label;
    button.setAttribute("aria-pressed", "false");
    return true;
  }

  function cancel() {
    const current = session;
    if (current && finish(current)) current.recognition?.abort();
  }

  function accept(current, transcript, uncertain) {
    if (!finish(current)) return;
    if (transcript.trim()) {
      field.value = (append && current.original.trim() ? current.original + "\n" : "") + transcript;
      onText({ uncertain });
    }
    status.textContent = uncertain || !transcript.trim() ? unclear : "Check or edit the transcript above.";
  }

  async function start() {
    status.textContent = "";
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition?.available || !("processLocally" in Recognition.prototype)) {
      status.textContent = unavailable;
      return;
    }

    const current = { original: field.value, recognition: null, draft: "" };
    session = current;
    button.textContent = "Stop listening";
    button.setAttribute("aria-pressed", "true");
    try {
      const available = await Recognition.available({ langs: [language], processLocally: true });
      if (session !== current) return;
      if (available !== "available") {
        finish(current);
        status.textContent = unavailable;
        return;
      }

      const recognition = new Recognition();
      current.recognition = recognition;
      recognition.processLocally = true;
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.onresult = event => {
        if (session !== current) return;
        const result = event.results[event.resultIndex];
        const alternative = result?.[0];
        current.draft = alternative?.transcript ?? current.draft;
        if (result?.isFinal) {
          accept(current, current.draft, alternative?.confidence < 0.6);
        }
      };
      recognition.onnomatch = event => accept(current, event.results?.[0]?.[0]?.transcript ?? current.draft, true);
      recognition.onend = () => accept(current, current.draft, true);
      recognition.onerror = event => {
        if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
          if (finish(current)) status.textContent = "Microphone unavailable. You can type instead.";
        } else if (event.error === "language-not-supported" || event.error === "network") {
          if (finish(current)) status.textContent = unavailable;
        } else {
          accept(current, current.draft, true);
        }
      };
      status.textContent = "Listening on this device…";
      recognition.start();
    } catch {
      if (finish(current)) status.textContent = unavailable;
    }
  }

  button.addEventListener("click", () => {
    if (session?.recognition) {
      try {
        session.recognition.stop();
      } catch {
        cancel();
        status.textContent = unclear;
      }
    } else if (session) {
      cancel();
      status.textContent = "";
    } else {
      start();
    }
  });
  field.addEventListener("input", () => {
    cancel();
    status.textContent = "";
  });
  return cancel;
}
