export function createArtLoader({ scene, artRoot, getVisibleArt, setVisibleArt }) {
  const artwork = new Map();
  let requestedArt = '';

  function loadArt(url) {
    const visibleArt = getVisibleArt();
    if (visibleArt.getAttribute('src') === url) return Promise.resolve(visibleArt);

    if (!artwork.has(url)) {
      const image = new Image();
      image.className = 'apd-art';
      image.alt = '';
      image.src = url;
      artwork.set(url, image.decode().then(() => image, () => {
        artwork.delete(url);
        return null;
      }));
    }
    return artwork.get(url);
  }

  async function setArt(art) {
    const url = artRoot + art + '.webp';
    requestedArt = url;
    if (scene.dataset.art === art) return;

    const image = await loadArt(url);
    const visibleArt = getVisibleArt();
    if (!image || requestedArt !== url || visibleArt === image) return;

    // Use the decoded node itself so the previous art stays in place until the swap.
    visibleArt.replaceWith(image);
    setVisibleArt(image);
    scene.dataset.art = art;
    artwork.delete(url);
  }

  return { loadArt, setArt };
}

const STAGE_STATUS_LABELS = {
  cleared: 'Đã qua',
  available: 'Đã mở',
  locked: 'Đã khóa',
};

export function renderStageList({
  levels,
  saved,
  difficulty,
  stageStatus,
  createButton,
  onSelectStage,
}) {
  return levels.map((level, chapter) => {
    const group = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = level.name;
    const grid = document.createElement('div');
    for (const [step, objective] of level.steps.entries()) {
      const status = stageStatus(saved, chapter, step);
      const node = createButton(objective.label, () => onSelectStage(difficulty, chapter, step));
      node.dataset.stage = chapter + '-' + step;
      node.disabled = status === 'locked';
      if (status === 'available') node.setAttribute('aria-current', 'step');
      const badge = document.createElement('small');
      badge.textContent = STAGE_STATUS_LABELS[status];
      node.append(badge);
      grid.append(node);
    }
    group.append(title, grid);
    return group;
  });
}

export function describeTask(hero, enemies, goal) {
  // A live attack takes priority over a different machine in recovery.
  const threat = enemies.find(enemy => enemy.hp > 0 && enemy.action === 'strike' && enemy.attack)
    ?? enemies.find(enemy => enemy.hp > 0 && enemy.attack);
  const opening = !threat && enemies.some(enemy =>
    enemy.hp > 0 && enemy.profile.boss && enemy.action === 'recover' && Math.abs(hero.x - enemy.x) <= 180);
  const phase = threat ? threat.action : opening ? 'opening' : '';
  const label = threat ? '▲ ' + threat.attack.spec.name : opening ? '◇ Hở lõi · Phản công' : goal;
  const progress = phase === 'windup' ? 1 - threat.timer / threat.duration : null;
  return { phase, label, progress };
}
