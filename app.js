(function () {
  'use strict';

  const menu = window.LAKESIDE_MENU;
  // The entry page retries missing scripts in order.
  if (!menu) return;
  const screen = menu.screen1 ? 'screen1' : 'screen2';
  const data = menu[screen];
  const root = document.getElementById('stage');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const price = (value, className) => value == null || value === ''
    ? '' : `<span class="${className}">${esc(value)}</span>`;

  function photo(className, path) {
    const webp = path.endsWith('.png') ? ` srcset="${esc(path.slice(0, -4))}.webp"` : '';
    return `<img class="product-photo ${className}" src="${esc(path)}" alt=""${webp} decoding="async">`;
  }

  root.className = screen;
  const header = `
    <header class="topbar">
      <div class="brand">
        <svg class="beacon" width="72" height="72" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M5 38 Q14 32 24 38 T43 38" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M16 35 L20 14 H28 L32 35Z" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M18 14 V9 H30 V14Z" fill="var(--brick)"/>
          <path d="M23 5 H25 V9 H23Z M22 24 H26 V35 H22Z" fill="currentColor"/>
          <path d="M14 12 L5 8 M34 12 L43 8" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="brandname">${esc(menu.brand)}</div>
      </div>
    </header>`;

  // Keep the complete name in the data for the print menu.
  function itemName({ name, nameBreakAfter }) {
    const text = esc(name);
    if (!nameBreakAfter) return text;
    const words = text.split(' ');
    if (nameBreakAfter >= words.length || nameBreakAfter < 1) return text;
    return words.slice(0, nameBreakAfter).join(' ') + '<br>' + words.slice(nameBreakAfter).join(' ');
  }

  function renderCupsAndDrinks() {
    const { cups, scoops, drinks } = data;

    return `
    <h1 class="visually-hidden">${esc(data.title)}</h1>
    <main class="menu-columns" aria-label="${esc(data.title)}">
      <section class="cups-section" aria-label="Strawberry cups and special">
        ${cups.map((item, index) => `
          <article class="cup-row" aria-labelledby="cup-${index}">
            <div class="cup-photo-space photo-backdrop">
              ${photo('cup-photo', item.image)}
              ${item.styleLabel ? `
                <div class="cup-style-label">
                  <img class="cup-flag" src="${esc(item.styleLabel.image)}" alt="" decoding="async">
                  <span class="menu-sticker cup-style-banner">${esc(item.styleLabel.text)}</span>
                </div>` : ''}
            </div>
            <div class="cup-copy${item.styleLabel ? ' has-banner' : ''}">
              <div class="option-heading">
                <h2 class="item-name" id="cup-${index}">${itemName(item)}</h2>
                ${price(item.price, 'item-price')}
              </div>
              <p class="item-description">${esc(item.note)}</p>
            </div>
          </article>`).join('')}
      </section>
      <div class="scoops-and-drinks">
        <section class="scoops-section" aria-labelledby="scoops-title">
          <h2 id="scoops-title" class="section-title">${esc(scoops.name)}</h2>
          <p class="menu-sticker scoop-caption">${esc(scoops.caption)}</p>
          <dl class="scoop-prices">${scoops.sizes.map(item => `
            <div><dt>${esc(item.name)}</dt><dd>${price(item.price, 'scoop-price')}</dd></div>`).join('')}
          </dl>
          <ul class="scoop-addons">${scoops.addons.map(item => `
            <li><span>${esc(item.name)}</span>${price(item.price, 'scoop-addon-price')}</li>`).join('')}
          </ul>
        </section>
        <section class="drinks-section" aria-labelledby="drinks-title">
          <table class="drinks-menu" aria-labelledby="drinks-title">
            <thead>
              <tr>
                <th scope="col"><h2 id="drinks-title" class="section-title tilted-title">${esc(drinks.name)}</h2></th>
                ${drinks.sizes.map(size => `<th scope="col" class="drink-size-heading">${esc(size.name)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${drinks.items.map(item => `
                <tr class="drink-row">
                  <th scope="row">
                    <div class="drink-details">
                      <div class="drink-copy">
                        <div class="option-heading">
                          <h3 class="item-name">${itemName(item)}</h3>
                          ${item.sticker ? `<span class="menu-sticker winter-sticker">${esc(item.sticker)}</span>` : ''}
                        </div>
                        ${item.note ? `<p class="item-description">${esc(item.note)}</p>` : ''}
                      </div>
                      ${item.image ? `
                        <div class="drink-photo-space photo-backdrop">
                          ${photo('drink-photo', item.image)}
                        </div>` : ''}
                    </div>
                  </th>
                  ${item.status
                    ? `<td class="drink-status" colspan="${drinks.sizes.length}"><span class="menu-sticker drink-status-banner">${esc(item.status)}</span></td>`
                    : drinks.sizes.map(size => `<td class="drink-price">${price(item.prices[size.key], 'item-price')}</td>`).join('')}
                </tr>`).join('')}
            </tbody>
          </table>
        </section>
      </div>
    </main>`;
  }

  function renderWaffleMenu() {
    const { waffles, customization } = data;
    const recommendedSauces = new Set(customization.recommendedSauces);
    const recommendationLabel = esc(customization.recommendationLabel);
    const recommendationStar = '<span class="recommendation-star" aria-hidden="true">★</span>';

    return `
    <h1 class="visually-hidden">${esc(data.title)}</h1>
    <main class="waffle-screen" aria-label="${esc(data.title)}">
      <div class="menu-columns waffle-columns">
        ${waffles.map((category, index) => `
          <section class="waffle-section" aria-labelledby="waffle-${index}">
            <h2 id="waffle-${index}" class="section-title">${esc(category.name)}</h2>
            <div class="waffle-menu">
              <div class="waffle-photo-space photo-backdrop">
                ${photo('waffle-photo', category.image)}
              </div>
              <ol class="waffle-options">
                ${category.options.map(item => `
                  <li class="waffle-option">
                    <div class="option-heading"><h3 class="item-name">${itemName(item)}</h3>${price(item.price, 'item-price')}</div>
                    ${item.note ? `<p class="item-description">${esc(item.note)}</p>` : ''}
                  </li>`).join('')}
              </ol>
            </div>
          </section>`).join('')}
      </div>
      <footer class="customization-lists" aria-label="Shared waffle choices">
        <div class="sauce-group">
          <h2>${esc(customization.sauceHeading)}</h2>
          <ul class="sauce-list">${customization.sauces.map(sauce => {
            const recommendation = recommendedSauces.has(sauce)
              ? `&nbsp;${recommendationStar}<span class="visually-hidden"> (${recommendationLabel})</span>`
              : '';
            return `<li>${esc(sauce)}${recommendation}</li>`;
          }).join('')}</ul>
          ${customization.sauces.some(sauce => recommendedSauces.has(sauce))
            ? `<p class="recommendation-legend">${recommendationStar} ${recommendationLabel}</p>`
            : ''}
        </div>
        <div class="topping-group">
          <h2>${esc(customization.toppingHeading)}</h2>
          <ul class="topping-list">${customization.toppings.map(topping => `<li>${esc(topping)}</li>`).join('')}</ul>
        </div>
      </footer>
    </main>`;
  }

  // Image errors don't bubble. Capture them before inserting the photos.
  root.addEventListener('error', ({ target }) => {
    if (target.tagName !== 'IMG') return;
    if (target.dataset.retried) {
      target.style.visibility = 'hidden';
      return;
    }
    target.dataset.retried = 'true';
    const original = new URL(target.src);
    original.searchParams.set('retry', Date.now());
    target.src = original.href;
    target.removeAttribute('srcset');
  }, true);
  root.innerHTML = header + (screen === 'screen1' ? renderCupsAndDrinks() : renderWaffleMenu());
  const fittedText = root.querySelectorAll(`
    .item-name, .item-description, .section-title,
    .scoop-prices dt, .scoop-addons li > span:first-child,
    .item-price, .scoop-price, .scoop-addon-price, .drink-size-heading, .drink-status-banner,
    .customization-lists li, .customization-lists h2
  `);

  function fitMenuText() {
    // Reset to the design size. Layout widths exclude the canvas transform.
    for (const text of fittedText) text.style.fontSize = '';
    for (const text of fittedText) {
      const available = text.clientWidth;
      if (!available || text.scrollWidth <= available) continue;
      let size = parseFloat(getComputedStyle(text).fontSize);
      // Recheck the actual result because TV fonts can round glyph widths.
      while (size > 1 && text.scrollWidth > available) {
        size = Math.max(1, Math.floor(size * available / text.scrollWidth));
        text.style.fontSize = `${size}px`;
      }
    }
  }

  function scale() {
    const width = document.documentElement.clientWidth || innerWidth;
    const height = document.documentElement.clientHeight || innerHeight;
    const ratio = Math.min(width / 1920, height / 1080);
    const x = Math.max(0, (width - 1920 * ratio) / 2);
    const y = Math.max(0, (height - 1080 * ratio) / 2);
    root.style.transform = `translate(${x}px,${y}px) scale(${ratio})`;

    fitMenuText();
  }

  const fullscreenButton = document.getElementById('fullscreen-toggle');
  const display = document.documentElement;
  const requestFullscreen = display.requestFullscreen || display.webkitRequestFullscreen;
  let hideControls;

  function showControls() {
    clearTimeout(hideControls);
    fullscreenButton.classList.add('is-visible');
    hideControls = setTimeout(() => fullscreenButton.classList.remove('is-visible'), 4000);
  }

  function updateFullscreen() {
    fullscreenButton.hidden = !requestFullscreen || !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!fullscreenButton.hidden) {
      fullscreenButton.focus?.();
      showControls();
    }
    scale();
  }

  fullscreenButton.addEventListener('click', async () => {
    try {
      // Fullscreen must be requested from a user gesture, such as a click or remote selection.
      await requestFullscreen.call(display);
    } catch (error) {
      fullscreenButton.textContent = 'Retry fullscreen';
      fullscreenButton.title = 'Use the browser fullscreen option or F11 if fullscreen is blocked.';
      showControls();
    }
  });
  if (requestFullscreen) {
    addEventListener('pointermove', showControls);
    addEventListener('pointerdown', showControls);
  }
  document.addEventListener('fullscreenchange', updateFullscreen);
  document.addEventListener('webkitfullscreenchange', updateFullscreen);
  addEventListener('resize', scale);
  // A failed or empty stylesheet leaves photos at their natural size.
  // Retry once with a fresh URL and measure the text after styles apply.
  if (getComputedStyle(root).display !== 'grid') {
    const stylesheet = document.querySelector('link[rel="stylesheet"]');
    root.style.visibility = 'hidden';
    function finishRetry() {
      if (getComputedStyle(root).display !== 'grid') {
        root.textContent = 'Menu styles could not load. Please refresh the page.';
      }
      root.style.visibility = '';
      scale();
    }
    stylesheet.onload = stylesheet.onerror = finishRetry;
    stylesheet.href = 'style.css?retry=' + Date.now();
  }
  updateFullscreen();
  document.fonts?.ready.then(scale);
})();
