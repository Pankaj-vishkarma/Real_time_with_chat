class PlayerWorklet extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const opts = (options && options.processorOptions) || {};
    this.srcRate = opts.sourceSampleRate || 24000;
    this.dstRate = sampleRate;            // usually 48000
    this.srcBuf = new Float32Array(0);    // queued source samples
    this.readPos = 0;                     // float index in srcBuf
    this.port.onmessage = (e) => {
      const msg = e.data;
      if (msg?.type === "flush") {
        this.srcBuf = new Float32Array(0);
        this.readPos = 0;
      } else if (msg instanceof ArrayBuffer) {
        // append new Int16 PCM to srcBuf
        const int16 = new Int16Array(msg);
        const f32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) f32[i] = int16[i] / 0x8000;
        const merged = new Float32Array(this.srcBuf.length + f32.length);
        merged.set(this.srcBuf, 0);
        merged.set(f32, this.srcBuf.length);
        this.srcBuf = merged;
      }
    };
  }

  process(_, outputs) {
    const out = outputs[0][0];
    const step = this.srcRate / this.dstRate; // src advance per 1 dst sample
    for (let i = 0; i < out.length; i++) {
      const i0 = Math.floor(this.readPos);
      const frac = this.readPos - i0;
      const a = this.srcBuf[i0] || 0;
      const b = this.srcBuf[i0 + 1] || a;
      out[i] = a + (b - a) * frac;
      this.readPos += step;
    }
    // drop consumed samples occasionally to keep buffer small
    const drop = Math.floor(this.readPos) - 1;
    if (drop > 0 && drop < this.srcBuf.length) {
      this.srcBuf = this.srcBuf.slice(drop);
      this.readPos -= drop;
    }
    return true;
  }
}
registerProcessor("player-worklet", PlayerWorklet);
