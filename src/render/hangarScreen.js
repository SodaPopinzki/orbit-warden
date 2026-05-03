import { HANGAR_UPGRADES } from '../systems/meta.js';

export function drawHangarScreen(root, ctx) {
  const { meta } = ctx;
  const cards = HANGAR_UPGRADES.map((upgrade, i) => {
    const tier = meta.tier(upgrade.id);
    const maxed = tier >= upgrade.tiers;
    const cost = meta.costNext(upgrade.id);
    const blocked = upgrade.requires?.allBosses && !meta.data.allBossesEver;
    const affordable = !maxed && !blocked && meta.data.gold >= cost;
    const stateClass = maxed ? 'maxed' : blocked ? 'locked' : affordable ? 'affordable' : 'expensive';
    const costLabel = maxed
      ? 'MAX'
      : blocked
        ? 'Locked · Beat all 5 bosses'
        : `${cost}g`;
    const tierLabel = upgrade.tiers === 1 ? (tier > 0 ? 'OWNED' : 'Single tier') : `Tier ${tier} / ${upgrade.tiers}`;
    return `
      <div class="hangar-card ${stateClass}" data-hangar-id="${upgrade.id}" data-hangar-index="${i + 1}">
        <div class="hangar-key">${i + 1}</div>
        <h3>${upgrade.name}</h3>
        <p>${upgrade.desc}</p>
        <div class="hangar-tier">${tierLabel}</div>
        <div class="hangar-cost">${costLabel}</div>
      </div>`;
  }).join('');

  root.innerHTML = `
    <div class="hangar-overlay">
      <h1>HANGAR</h1>
      <div class="hangar-gold">${meta.data.gold}g available</div>
      <div class="hangar-grid">${cards}</div>
      <p class="hangar-hint">1–9 purchase · ESC back to title</p>
    </div>
  `;

  for (const card of root.querySelectorAll('.hangar-card')) {
    card.addEventListener('click', () => {
      ctx.onPurchase?.(card.dataset.hangarId);
    });
  }
}
