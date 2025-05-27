// Float32Array → Uint8Array (PCM16LE, 24 kHz)
export function float32ToPCM16(
    input: Float32Array,
    downSampleRatio = 2
): Uint8Array {
    const newLen = Math.floor(input.length / downSampleRatio);
    const down = new Float32Array(newLen);

    for (let i = 0; i < newLen; i++) {
        const idx = i * downSampleRatio;
        let sum = 0;
        for (let j = 0; j < downSampleRatio; j++) sum += input[idx + j];
        down[i] = sum / downSampleRatio;
    }

    const pcm16 = new Int16Array(newLen);
    for (let i = 0; i < newLen; i++) {
        const s = Math.max(-1, Math.min(1, down[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return new Uint8Array(pcm16.buffer);
}
