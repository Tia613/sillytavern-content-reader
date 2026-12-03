// Android engines can ignore pause()/resume(). Cancel there, retaining the last
// reported word boundary; native pause retains the exact position on other engines.
export class ReaderPlayer {
    constructor(synth, makeUtterance, { fallback = false, changed = () => {}, prepareAudio, makeAudio = () => new Audio() } = {}) {
        Object.assign(this, { synth, makeUtterance, fallback, changed, prepareAudio, makeAudio });
        this.token = 0;
        this.stop();
    }
    stop() {
        this.token++;
        this.controller?.abort();
        this.releaseAudio();
        this.active = false; this.paused = false; this.index = 0;
        this.offset = 0; this.boundary = 0; this.chunks = []; this.key = null;
        this.current = null;
        this.synth?.cancel(); this.changed(this);
    }
    play(chunks, key) {
        this.stop(); this.chunks = chunks; this.key = key;
        this.active = chunks.length > 0;
        // Use one media element throughout the session, including on iOS.
        if (chunks.some(chunk => chunk.kind === 'dialogue')) {
            this.audio = this.makeAudio();
            this.audio.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
            this.audio.play().then(() => { if (!this.audioUrl) this.audio?.pause(); }).catch(() => {});
        }
        this.next();
    }
    releaseAudio() {
        if (this.audio) {
            this.audio.onended = null; this.audio.onerror = null;
            this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load();
        }
        if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
        this.audioUrl = null; this.audio = null; this.loading = false;
    }
    async nextAudio(token, chunk) {
        this.loading = true; this.changed(this);
        this.controller = new AbortController();
        try {
            const blob = await this.prepareAudio(chunk.text, this.controller.signal);
            if (token !== this.token) return;
            if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
            this.audioUrl = URL.createObjectURL(blob);
            this.audio.src = this.audioUrl;
            this.audio.onended = () => {
                if (token !== this.token) return;
                this.index++; this.offset = 0; this.boundary = 0; this.next();
            };
            this.audio.onerror = () => {
                if (token !== this.token) return;
                this.stop(); this.changed(this, '音频播放失败，请重新播放。');
            };
            this.loading = false;
            if (!this.paused) await this.resumeAudio(token);
        } catch (error) {
            if (token !== this.token) return;
            this.stop(); this.changed(this, error.message);
        }
    }
    async resumeAudio(token) {
        try {
            await this.audio.play();
            if (token === this.token) this.changed(this);
        } catch (error) {
            if (token !== this.token) return;
            this.paused = true;
            this.changed(this, error.name === 'NotAllowedError' ? '浏览器需要手动播放，请点「继续」。已生成的台词会保留。' : '播放受阻，请点继续重试。');
        }
    }
    next() {
        if (!this.active || this.paused) return;
        if (this.index >= this.chunks.length) {
            this.active = false; this.current = null; this.releaseAudio(); this.changed(this); return;
        }
        const token = this.token;
        const chunk = this.chunks[this.index];
        if (chunk.kind === 'dialogue') { this.nextAudio(token, chunk); return; }
        const base = this.offset;
        const utterance = this.makeUtterance((chunk.text ?? chunk).slice(base));
        this.current = utterance;
        utterance.onboundary = event => {
            if (token === this.token && Number.isInteger(event.charIndex)) this.boundary = base + event.charIndex;
        };
        utterance.onend = () => {
            if (token !== this.token) return;
            this.current = null; this.index++; this.offset = 0; this.boundary = 0;
            this.next();
        };
        utterance.onerror = event => {
            if (token !== this.token) return;
            this.stop(); this.changed(this, event.error);
        };
        this.changed(this);
        this.synth.speak(utterance);
    }
    toggle() {
        if (!this.active) return;
        if (this.chunks[this.index]?.kind === 'dialogue') {
            this.paused = !this.paused;
            if (this.paused) this.audio?.pause();
            else if (!this.loading) this.resumeAudio(this.token);
            this.changed(this); return;
        }
        if (!this.paused) {
            this.paused = true;
            if (this.fallback) {
                this.token++; this.offset = this.boundary; this.current = null;
                this.synth.cancel();
            } else this.synth.pause();
            this.changed(this);
        } else {
            this.paused = false;
            if (this.current) { this.synth.resume(); this.changed(this); }
            else this.next();
        }
    }
}
