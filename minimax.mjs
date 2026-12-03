// Audio is generated through SillyTavern's authenticated MiniMax endpoint.
export function createMiniMaxClient(getSettings, getHeaders, fetcher = fetch) {
    const cache = new Map();
    return async (text, signal) => {
        const config = getSettings();
        if (!config.mmVoice?.trim()) throw new Error('请先填写 MiniMax 音色 ID。');
        const body = {
            text, voiceId: config.mmVoice.trim(), apiHost: config.mmHost,
            model: config.mmModel, speed: config.mmSpeed,
            volume: config.mmVolume ?? 1, pitch: config.mmPitch ?? 0,
            audioSampleRate: 32000, bitrate: 128000, format: 'mp3',
        };
        const endpoint = config.mmAdvanced ? '/api/plugins/content-reader-voice/generate' : '/api/minimax/generate-voice';
        if (config.mmAdvanced) {
            body.voiceModify = { pitch: config.mmDeep ?? 0, timbre: config.mmTimbre ?? 0, intensity: config.mmIntensity ?? 0 };
            if (config.mmMood < 0) body.emotion = 'calm';
            if (config.mmMood > 0) body.emotion = 'happy';
        }
        const payload = JSON.stringify(body);
        const key = endpoint + payload;
        if (cache.has(key)) return cache.get(key);
        const response = await fetcher(endpoint, {
            method: 'POST', headers: getHeaders(), body: payload,
            signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(90000)]),
        });
        if (!response.ok) {
            if (response.status === 404) throw new Error(config.mmAdvanced ? '请先安装正文听书服务端插件并重启酒馆，或关闭高级音色调节。' : '酒馆缺少 MiniMax 接口，请更新酒馆后重试。');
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
