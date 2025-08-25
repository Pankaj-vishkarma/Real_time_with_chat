class RecorderWorklet extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.inputRate = sampleRate; // usually 48000
    const opts = (options && options.processorOptions) || {};
    this.targetRate = opts.targetSampleRate || 16000;
    this.chunkSize = opts.chunkSize || 320; // 20 ms @ 16k
    this._rem = [];          // float32 remainder for downsampling
    this._out = [];          // int16 staging
    this._factor = this.inputRate / this.targetRate;
  }

  // simple box-filter downsample (ok for speech)
  _downsampleBlock(floatBlock) {
    const src = this._rem.length ? Float32Array.from([...this._rem, ...floatBlock]) : floatBlock;
    const factor = this._factor;
    const intFactor = Math.floor(factor);
    const hasInt = Math.abs(factor - intFactor) < 1e-6;

    let out = [];
    if (hasInt) {
      // average every 'intFactor' samples
      const block = intFactor;
      const usable = Math.floor(src.length / block) * block;
      for (let i = 0; i < usable; i += block) {
        let sum = 0;
        for (let k = 0; k < block; k++) sum += src[i + k];
        out.push(sum / block);
      }
      // save remainder
      const remCount = src.length - Math.floor(src.length / block) * block;
      this._rem = Array.from(src.slice(src.length - remCount));
    } else {
      // generic resample via linear interpolation
      let pos = 0;
      const step = factor; // src per dst
      const totalDst = Math.floor(src.length / step);
      for (let j = 0; j < totalDst; j++) {
        const i = Math.floor(pos);
        const frac = pos - i;
        const a = src[i] || 0, b = src[i + 1] || a;
        out.push(a + (b - a) * frac);
        pos += step;
      }
      const consumed = Math.floor(pos);
      this._rem = Array.from(src.slice(consumed));
    }
    return out;
  }

  _flushInt16Chunks(floatSamples) {
    for (let i = 0; i < floatSamples.length; i++) {
      const s = Math.max(-1, Math.min(1, floatSamples[i]));
      this._out.push((s < 0 ? s * 0x8000 : s * 0x7fff) | 0);
      // post in ~20ms packets
      if (this._out.length >= this.chunkSize) {
        const chunk = new Int16Array(this._out.splice(0, this.chunkSize));
        this.port.postMessage(chunk.buffer, [chunk.buffer]);
      }
    }
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;
    const mono = input[0]; // Float32Array
    const down = this._downsampleBlock(mono);
    this._flushInt16Chunks(down);
    return true;
  }
}
registerProcessor("recorder-worklet", RecorderWorklet);
