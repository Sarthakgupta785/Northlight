/* The microphone in the sentence box. The original used the browser's own speech service, which only works in browsers such as Chrome:
   in a Windows app it always fails with a network error (tested 29 December 2026). Windows has free dictation of its own, so the button
   puts the cursor in the box and says which keys start it. Today's code is the original's and finds this under the name it expects. */
window.SpeechRecognition = class {
  start() { this.on = true; window.WP.app.toast('Press the Windows key and H, then speak. Windows types it for you.'); setTimeout(() => this.stop(), 0); }
  stop() { if (!this.on) return; this.on = false; this.onend?.(); }
};
