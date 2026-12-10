/**
 * Supabase Client Integration for SoundWave
 * Loads Supabase JS SDK via CDN and initializes client using localStorage saved config or defaults.
 */
(function() {
    const STORAGE_KEY_CONFIG = 'soundwave_supabase_config';

    class SoundWaveSupabase {
        constructor() {
            this.client = null;
            this.initSDK();
        }

        initSDK() {
            if (window.supabase) {
                this.setupClient();
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
            script.onload = () => this.setupClient();
            document.head.appendChild(script);
        }

        setupClient() {
            const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
            if (saved) {
                try {
                    const cfg = JSON.parse(saved);
                    if (cfg.url && cfg.anonKey) {
                        this.client = window.supabase.createClient(cfg.url, cfg.anonKey);
                        console.log('SoundWave connected to Supabase successfully.');
                    }
                } catch (e) {
                    console.error('Failed to parse saved Supabase config', e);
                }
            }
        }

        configure(url, anonKey) {
            if (!url || !anonKey) return false;
            const cfg = { url, anonKey };
            localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg));
            this.client = window.supabase.createClient(url, anonKey);
            console.log('Supabase re-configured and connected.');
            return true;
        }

        getClient() {
            return this.client;
        }
    }

    window.SoundWaveSupabaseDB = new SoundWaveSupabase();
})();
