import { XP_COLOR } from '../config.js';

const XP_HEX = `#${XP_COLOR.toString(16).padStart(6, '0')}`;

function cardMarkup(card, index) {
  const level = card.level > 1 ? `<div class="upgrade-level">Lv ${card.level}</div>` : '';
  return `
    <button class="upgrade-card" type="button" data-card-index="${index}" style="--rarity:${card.color}">
      <div class="upgrade-rarity">${card.rarity}</div>
      <strong>${card.name}</strong>
      ${level}
      <p>${card.description}</p>
      <span>[${index + 1}]</span>
    </button>
  `;
}

export function drawUpgradeScreen(root, cards, onSelect) {
  root.innerHTML = `
    <section class="upgrade-overlay">
      <h1 style="color:${XP_HEX}">LEVEL UP!</h1>
      <div class="upgrade-cards">
        ${cards.map(cardMarkup).join('')}
      </div>
    </section>
  `;

  for (const card of root.querySelectorAll('.upgrade-card')) {
    card.addEventListener('click', () => {
      onSelect(Number.parseInt(card.dataset.cardIndex, 10));
    });
  }
}

export function clearUpgradeScreen(root) {
  root.innerHTML = '';
}
