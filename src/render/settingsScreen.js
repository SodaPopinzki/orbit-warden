const STORAGE_KEY = 'orbitWarden:settings';

const DEFAULTS = {
  muted: false,
  reduceShake: false,
  reduceFlashes: false,
  showFps: false,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (e) {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    // ignore
  }
}

export function drawSettingsScreen(root, ctx) {
  const { settings } = ctx;
  const row = (id, label) => `
    <label class="settings-row">
      <input type="checkbox" data-setting="${id}" ${settings[id] ? 'checked' : ''} />
      <span>${label}</span>
    </label>`;
  root.innerHTML = `
    <div class="settings-overlay">
      <h1>SETTINGS</h1>
      <div class="settings-list">
        ${row('muted', 'Mute audio')}
        ${row('reduceShake', 'Reduce screen shake')}
        ${row('reduceFlashes', 'Reduce flashes')}
        ${row('showFps', 'Show FPS counter')}
      </div>
      <p class="settings-hint">ESC to return</p>
    </div>
  `;

  for (const input of root.querySelectorAll('input[data-setting]')) {
    input.addEventListener('change', () => {
      ctx.onChange?.(input.dataset.setting, input.checked);
    });
  }
}
