// Audio is generated through SillyTavern's authenticated MiniMax endpoint.
export function createMiniMaxClient(getSettings, getHeaders, fetcher = fetch) {
    const cache = new Map();
    return async (text, signal) => {
        const config = getSettings();
        if (!config.mmVoice?.trim()) throw new Error('请先填写 MiniMax 音色 ID。');
        const body = {
            text, voiceId: config.mmVoice.trim(), apiHost: config.mmHost,
            model: config.mmModel, speed: config.mmSpeed, volume: 1, pitch: 0,
            audioSampleRate: 32000, bitrate: 128000, format: 'mp3',
        };
        const key = JSON.stringify(body);
        if (cache.has(key)) return cache.get(key);
        const response = await fetcher('/api/minimax/generate-voice', {
            method: 'POST', headers: getHeaders(), body: key,
            signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(90000)]),
        });
        if (!response.ok) {
            if (response.status === 404) throw new Error('酒馆缺少 MiniMax 接口，请更新酒馆后重试。');
            let detail = '';
            try { const data = await response.json(); detail = String(data.error ?? '').slice(0, 250); } catch {}
            throw new Error(`MiniMax 请求失败（HTTP ${response.status}）${detail ? '：' + detail : '，请检查密钥、接口地区和音色 ID。'}`);
        }
        const blob = await response.blob();
        if (!blob.size || !blob.type.startsWith('audio/')) throw new Error('MiniMax 接口未返回音频，请检查酒馆版本。');
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        if (cache.size >= 30) cache.delete(cache.keys().next().value);
        cache.set(key, blob);
        return blob;
    };
}
