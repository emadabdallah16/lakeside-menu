const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const directory = join(__dirname, '..');
const app = readFileSync(join(directory, 'app.js'), 'utf8');


function render({ path = '/index.html', search = '', width = 1920, height = 1080, edit, editDocument, getComputedStyle = () => ({ display: 'grid' }) } = {}) {
  const stage = { style: {}, addEventListener() {}, querySelectorAll: () => [] };
  const events = {};
  const timers = [];
  const timeouts = new Map();
  const classes = new Set();
  const fullscreenButton = {
    hidden: true, textContent: 'Enter fullscreen',
    classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
    addEventListener: (event, callback) => { fullscreenButton[event] = callback; }
  };
  const document = {
    documentElement: { clientWidth: 0, clientHeight: 0 },
    getElementById: id => {
      assert.ok(['stage', 'fullscreen-toggle'].includes(id));
      return id === 'stage' ? stage : fullscreenButton;
    },
    addEventListener: (event, callback) => { events[event] = callback; }
  };
  if (editDocument) editDocument(document);
  let reloads = 0;
  const context = {
    window: {},
    getComputedStyle,
    document,
    location: { pathname: path, search, reload: () => reloads++ },
    URLSearchParams, innerWidth: width, innerHeight: height,
    addEventListener: (event, callback) => { events[event] = callback; },
    setTimeout: (callback, delay) => { const id = {}; timeouts.set(id, { callback, delay }); return id; },
    clearTimeout: id => timeouts.delete(id),
    setInterval: (callback, delay) => { timers.push({ callback, delay }); }
  };
  vm.createContext(context);
  const screen = path.endsWith('screen2.html') || search === '?screen=2' ? 'screen2' : 'screen1';
  vm.runInContext(readFileSync(join(directory, screen + '-data.js'), 'utf8'), context);
  if (edit) edit(context.window.LAKESIDE_MENU);
  vm.runInContext(app, context);
  return { stage, context, events, timers, timeouts, classes, fullscreenButton, get reloads() { return reloads; } };
}

test('all entry points select the intended TV and its complete menu', () => {
  for (const options of [{}, { path: '/screen1.html' }, { search: '?screen=1' }]) {
    const { stage } = render(options);
    assert.equal(stage.className, 'screen1');
    for (const name of ['Belgian Chocolate<br>Strawberry Cup', 'Dubai Chocolate<br>Strawberry Cup', 'Ice Cream', 'Hot Drinks', 'Sahlab', 'Hot Chocolate', 'French Vanilla Cappuccino', 'Mocha Latte Cappuccino']) {
      assert.ok(stage.innerHTML.includes(name));
    }
    assert.ok(!stage.innerHTML.includes('Waffle Sticks'));
  }
  for (const options of [{ path: '/screen2.html' }, { search: '?screen=2' }]) {
    const { stage } = render(options);
    assert.equal(stage.className, 'screen2');
    for (const name of ['Waffle Sticks', 'Ice Cream Bubble Waffle', 'Build-Your-Own Waffle Stick', 'Build-Your-Own Bubble Waffle']) {
      assert.ok(stage.innerHTML.includes(name));
    }
    assert.ok(!stage.innerHTML.includes('Strawberry Cup'));
  }
});

test('only confirmed prices appear; new prices can be added through menu data', () => {
  const first = render().stage.innerHTML;
  assert.equal((first.match(/\$6\.99/g) || []).length, 1, 'only the two-scoop serving uses $6.99');
  const cupPrices = Array.from(first.matchAll(/<article class="cup-row"[\s\S]*?<span class="item-price">([^<]+)<\/span>/g), match => match[1]);
  assert.deepEqual(cupPrices, ['$11', '$15', '$15']);
  assert.equal((first.match(/class="item-price"/g) || []).length, 9, 'two cup prices, one bowl price, and six drink prices');
  assert.ok(!first.includes('$4.99'), 'the Sahlab banner covers its price');
  assert.ok(first.includes('Lakeside Convenience'));
  assert.ok(!first.includes('brandsub'));
  assert.ok(!first.includes('CONVENIENCE / DESSERT BAR'));
  assert.ok(!first.includes('null'));
  const second = render({ path: '/screen2.html' }).stage.innerHTML;
  const wafflePrices = Array.from(second.matchAll(/<\/h3><span class="item-price">([^<]+)<\/span>/g), ([, amount]) => amount);
  assert.deepEqual(wafflePrices, ['$6', '$6', '$7', '$7.5', '$9', '$9', '$9', '$10']);
  assert.equal((second.match(/class="item-price"/g) || []).length, wafflePrices.length);
  assert.ok(!second.includes('null'));
  const confirmed = render({ edit: menu => {
    menu.screen1.cups[0].price = null;
    delete menu.screen1.drinks.items[0].status;
    menu.screen1.drinks.items[0].prices.large = '$5.75';
    menu.screen1.drinks.items[1].prices.regular = '';
    menu.screen1.drinks.items[1].prices.large = null;
  } }).stage.innerHTML;
  assert.ok(confirmed.includes('<td class="drink-price"></td><td class="drink-price"></td>'));
  assert.ok(confirmed.includes('<td class="drink-price"><span class="item-price">$5.75</span></td>'));
  assert.equal((confirmed.match(/class="item-price"/g) || []).length, 7);
});

test('menu text and image attributes are escaped', () => {
  const html = render({ edit: menu => {
    menu.brand = '<script>alert(1)</script>';
    menu.screen1.cups[0].name = 'Cookies & "cream"';
    menu.screen1.cups[0].image = 'art.jpg" onerror="alert(1)';
    menu.screen1.drinks.sizes[0].name = 'Regular <12oz>';
    menu.screen1.drinks.items[1].note = '(with "Whipping Cream" & Marshmallow)';
  } }).stage.innerHTML;
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Cookies &amp;<br>&quot;cream&quot;'));
  assert.ok(html.includes('src="art.jpg&quot; onerror=&quot;alert(1)"'));
  assert.ok(html.includes('Regular &lt;12oz&gt;'));
  assert.ok(html.includes('(with &quot;Whipping Cream&quot; &amp; Marshmallow)'));
  const waffles = render({ path: '/screen2.html', edit: menu => {
    menu.screen2.waffles[0].options[0].note = '<img src=x onerror=alert(1)>';
    menu.screen2.customization.sauces[0] = '<script>sauce</script>';
  } }).stage.innerHTML;
  assert.ok(waffles.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(waffles.includes('&lt;script&gt;sauce&lt;/script&gt;'));
});

test('screen 1 lists both cups beside scoops and the drink sizes and prices', () => {
  const html = render().stage.innerHTML;
  const sections = Array.from(html.matchAll(/<section class="([^"]+)"/g), ([, name]) => name);
  assert.deepEqual(sections, ['cups-section', 'scoops-section', 'drinks-section']);
  assert.equal((html.match(/<img /g) || []).length, 5, 'two cups, the bowl, the flag, and the Sahlab photo');
  assert.ok(html.includes('<p class="item-description">Strawberries, Milk Chocolate</p>'));
  assert.ok(html.includes('<p class="item-description">Strawberries, Milk\u00a0Chocolate,\nPistachio\u00a0Cream, Kataifi,\nCrushed\u00a0Pistachios</p>'));
  const cupRows = Array.from(html.matchAll(/<article class="cup-row"[\s\S]*?<\/article>/g), ([row]) => row);
  assert.ok(cupRows[0].includes('<span class="menu-sticker cup-style-banner">London Style!</span>'));
  assert.ok(cupRows[2].includes('Bubble Waffle<br>Fruit\u00a0Bowl'));
  assert.ok(cupRows[2].includes('Bubble Waffle Bites,\nStrawberries, Banana, Ice\u00a0Cream,\nMilk &amp; White\u00a0Chocolate'));
  assert.ok(cupRows[2].includes('<span class="item-price">$15</span>'));
  assert.ok(!cupRows[1].includes('London Style'));
  assert.ok(html.includes('Warm, Rich Mediterranean\nMilk Drink With Cinnamon,\nCoconut, Pistachio Topping'));
  assert.ok(html.includes('Perfect for Winter!'));
  const headings = Array.from(html.matchAll(/<th scope="col" class="drink-size-heading">([^<]+)<\/th>/g), ([, size]) => size);
  assert.deepEqual(headings, ['Regular', 'Large']);
  const drinks = Array.from(html.matchAll(/<tr class="drink-row">[\s\S]*?<\/tr>/g), ([row]) => row);
  const drinkPrices = drinks.map(row => Array.from(
    row.matchAll(/<td class="drink-price">(?:<span class="item-price">([^<]+)<\/span>)?<\/td>/g),
    ([, amount]) => amount ?? ''
  ));
  assert.deepEqual(drinkPrices, [
    [],
    ['$2.99', '$3.99'],
    ['$2.99', '$3.99'],
    ['$2.99', '$3.99']
  ]);
  assert.ok(drinks[0].includes('<td class="drink-status" colspan="2"><span class="menu-sticker drink-status-banner">Coming Soon!!!</span></td>'));
  assert.ok(drinks[1].includes('<p class="item-description">(with Whipping Cream or Marshmallow)</p>'));
});

test('screen 2 lists both sets of waffle recipes above one shared customization footer', () => {
  const html = render({ path: '/screen2.html' }).stage.innerHTML;
  const columns = Array.from(html.matchAll(/<ol class="waffle-options">([\s\S]*?)<\/ol>/g), ([, list]) =>
    Array.from(list.matchAll(/<h3 class="item-name">([^<]+)<\/h3>/g), ([, name]) => name));
  assert.deepEqual(columns, [
    ['Belgian', 'Biscoff', 'Dubai Chocolate', 'Build-Your-Own Waffle Stick'],
    ['Triple Chocolate Crunch', 'Oreo Avalanche', 'Biscoff Caramel Crunch', 'Build-Your-Own Bubble Waffle']
  ]);
  for (const note of [
    'Milk Chocolate, Oreo Crumb, White Drizzle',
    'Biscoff Sauce, Biscoff Crumb, White Drizzle',
    'Milk Chocolate, Pistachio Cream, Kataifi,\nCrushed\u00a0Pistachios',
    'Dutch Chocolate Ice Cream,\nMilk\u00a0Chocolate\u00a0Sauce, Oreo Crumb',
    'French Vanilla Ice Cream, Biscoff Sauce,\nCaramel Sauce, Biscoff Crumb',
  ]) {
    assert.ok(html.includes(`<p class="item-description">${note}</p>`), `Missing waffle description: ${note}`);
  }
  assert.ok(html.includes('<p class="item-description">Pick up to 2 Sauces and 3 Toppings</p>'));
  assert.ok(html.includes('<p class="item-description">Cookies &amp; Cream Ice Cream,\nWhite Chocolate, Oreo Crumb</p>'));
  assert.ok(html.includes('<p class="item-description">Pick an Ice Cream Flavor,\nSauce\u00a0to\u00a0Drizzle, and up to 3 Toppings</p>'));
  assert.equal((html.match(/<footer class="customization-lists"/g) || []).length, 1);
  assert.ok(html.indexOf('<footer class="customization-lists"') > html.lastIndexOf('</ol>'));
  const sauceList = html.match(/<ul class="sauce-list">([\s\S]*?)<\/ul>/)[1];
  const sauces = Array.from(sauceList.matchAll(/<li>([^<&]+)/g), ([, name]) => name);
  assert.deepEqual(sauces, [
    'Milk Chocolate', 'White Chocolate', 'Dark Chocolate',
    'Nutella', 'Biscoff', 'Caramel', 'Maple Syrup', 'Strawberry'
  ]);
  const toppings = ['Oreo Crumb', 'Biscoff Crumb', 'Marshmallow', 'M&amp;Ms', 'Sprinkles'];
  assert.ok(!html.includes('<li>Pistachio</li>'));
  assert.ok(html.includes(`<ul class="topping-list">${toppings.map(choice => `<li>${choice}</li>`).join('')}</ul>`));
  assert.ok(html.includes('<h2>Sauces</h2>'));
  assert.ok(html.includes('<h2>Toppings</h2>'));
  const photos = Array.from(html.matchAll(/<img class="product-photo waffle-photo" src="([^"]+)"/g), ([, src]) => src);
  assert.deepEqual(photos, ['assets/waffle-stick-crumb-tree.png', 'assets/caramel-bubble-waffle-photo.png']);
  const star = '<span class="recommendation-star" aria-hidden="true">★</span>';
  for (const sauce of ['Milk Chocolate', 'White Chocolate']) assert.ok(html.includes(`<li>${sauce}&nbsp;${star}`));
  assert.ok(html.includes(`<p class="recommendation-legend">${star} Recommended</p>`));
  assert.equal((html.match(/class="recommendation-star"/g) || []).length, 3);
});

test('scoops include all confirmed serving sizes, add-ons, and the requested caption', () => {
  const html = render().stage.innerHTML;
  const sizes = Array.from(html.matchAll(/<dt>([^<]+)<\/dt><dd><span class="scoop-price">([^<]+)<\/span><\/dd>/g),
    ([, label, amount]) => [label, amount]);
  assert.deepEqual(sizes, [
    ['Kids Scoop', '$2.99'],
    ['1 Scoop', '$3.99'],
    ['2 Scoops', '$6.99'],
    ['3 Scoops', '$8.99']
  ]);
  const addons = Array.from(html.matchAll(/<li><span>([^<]+)<\/span><span class="scoop-addon-price">([^<]+)<\/span><\/li>/g),
    ([, label, amount]) => [label, amount]);
  assert.deepEqual(addons, [['Waffle cone', '+$1.5'], ['Toppings (up to 3)', '+$1.5']]);
  assert.ok(html.includes('Best-Priced Scoops in Sylvan Lake!'));
  assert.equal((html.match(/class="cup-row"/g) || []).length, 3);
  assert.ok(!render({path:'/screen2.html'}).stage.innerHTML.includes('scoops-section'));
});

test('the 1080p canvas fits HD, 4K, and other aspect ratios and responds to resize', () => {
  assert.equal(render().stage.style.transform, 'translate(0px,0px) scale(1)');
  assert.equal(render({ width: 3840, height: 2160 }).stage.style.transform, 'translate(0px,0px) scale(2)');
  assert.equal(render({ width: 1280, height: 720 }).stage.style.transform, 'translate(0px,0px) scale(0.6666666666666666)');
  const smaller = render({ width: 1024, height: 768 });
  assert.equal(smaller.stage.style.transform, 'translate(0px,96px) scale(0.5333333333333333)');
  smaller.context.innerWidth = 1920;
  smaller.context.innerHeight = 1080;
  smaller.events.resize();
  assert.equal(smaller.stage.style.transform, 'translate(0px,0px) scale(1)');
});

test('both TV pages stay fullscreen with no automatic menu refresh', () => {
  for (const screen of ['screen1', 'screen2']) {
    const result = render({ path: `/${screen}.html`, editDocument: document => {
      document.documentElement.requestFullscreen = () => {};
    } });
    const { document } = result.context;
    document.fullscreenElement = document.documentElement;
    result.events.fullscreenchange();

    const previousMarkup = result.stage.innerHTML;
    assert.equal(result.timers.length, 0);
    for (const { callback } of result.timeouts.values()) callback();
    assert.equal(result.stage.innerHTML, previousMarkup);
    assert.equal(result.reloads, 0);
    assert.equal(document.fullscreenElement, document.documentElement);
    assert.equal(result.fullscreenButton.hidden, true);
  }
});

test('both TVs use the actual viewport and refit after fullscreen changes', async () => {
  for (const path of ['/screen1.html', '/screen2.html']) {
    let requests = 0;
    const result = render({ path, width: 1920, height: 1080, editDocument: document => {
      document.documentElement.clientWidth = 1536;
      document.documentElement.clientHeight = 864;
      document.documentElement.requestFullscreen = function () {
        assert.equal(this, document.documentElement);
        requests++;
      };
    } });
    assert.equal(result.stage.style.transform, 'translate(0px,0px) scale(0.8)');
    assert.equal(result.fullscreenButton.hidden, false);
    assert.equal(requests, 0, 'fullscreen must wait for a user gesture');
    await result.fullscreenButton.click();
    assert.equal(requests, 1);
    const document = result.context.document;
    document.fullscreenElement = document.documentElement;
    document.documentElement.clientWidth = 1920;
    document.documentElement.clientHeight = 1080;
    result.events.fullscreenchange();
    assert.equal(result.stage.style.transform, 'translate(0px,0px) scale(1)');
    assert.equal(result.fullscreenButton.hidden, true);
    document.fullscreenElement = null;
    document.documentElement.clientHeight = 900;
    result.events.fullscreenchange();
    assert.equal(result.stage.style.transform, 'translate(160px,0px) scale(0.8333333333333334)');
    assert.equal(result.fullscreenButton.hidden, false);
  }
});

test('fullscreen handles unsupported TVs, older WebKit TVs, and rejected requests', async () => {
  const unsupported = render();
  assert.equal(unsupported.fullscreenButton.hidden, true);
  assert.equal(unsupported.timeouts.size, 0);
  let requests = 0;
  const webkit = render({ editDocument: document => {
    document.documentElement.webkitRequestFullscreen = () => { requests++; };
  } });
  await webkit.fullscreenButton.click();
  assert.equal(requests, 1);
  webkit.context.document.webkitFullscreenElement = webkit.context.document.documentElement;
  webkit.events.webkitfullscreenchange();
  assert.equal(webkit.fullscreenButton.hidden, true);
  const rejected = render({ editDocument: document => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('Blocked by browser'));
  } });
  await rejected.fullscreenButton.click();
  assert.equal(rejected.fullscreenButton.textContent, 'Retry fullscreen');
  assert.equal(rejected.fullscreenButton.hidden, false);
  assert.ok(rejected.fullscreenButton.title.includes('F11'));
});

test('setup controls hide when idle and return on pointer activity', () => {
  const result = render({ editDocument: document => {
    document.documentElement.requestFullscreen = () => {};
  } });
  assert.ok(result.classes.has('is-visible'));
  const timeout = [...result.timeouts.values()][0];
  assert.equal(timeout.delay, 4000);
  timeout.callback();
  assert.ok(!result.classes.has('is-visible'));
  result.events.pointermove();
  assert.ok(result.classes.has('is-visible'));
  assert.equal(result.timeouts.size, 1, 'pointer activity resets the idle timer');
});

test('all product photos are local and entry points load local scripts and styles', () => {
  for (const screen of ['screen1', 'screen2']) {
    const { stage, context } = render({ path: `/${screen}.html` });
    const menu = context.window.LAKESIDE_MENU[screen];
    const photos = screen === 'screen1'
      ? [...menu.cups.map(item => item.image), menu.cups[0].styleLabel.image, menu.drinks.items[0].image]
      : menu.waffles.map(category => category.image);
    for (const photo of photos) {
      assert.ok(existsSync(join(directory, photo)), `Missing ${photo}`);
      assert.ok(readFileSync(join(directory, photo)).length > 0);
      assert.ok(stage.innerHTML.includes(`src="${photo}" alt=""`));
      if (photo.endsWith('.png')) {
        const webp = photo.replace(/\.png$/, '.webp');
        assert.ok(stage.innerHTML.includes(`srcset="${webp}"`));
        assert.equal(readFileSync(join(directory, webp)).toString('ascii', 8, 12), 'WEBP');
      }
    }
  }
  for (const file of ['screen1.html', 'screen2.html']) {
    const html = readFileSync(join(directory, file), 'utf8');
    assert.match(html, /href="style\.css\?v=[a-f0-9]+"/);
    assert.ok(html.includes(file.replace('.html', '-data.js')));
    assert.match(html, /src="app\.js\?v=[a-f0-9]+"/);
  }
});

test('missing styles trigger one fresh request and reveal the menu after recovery', () => {
  for (const recovered of [true, false]) {
    const link = {};
    let display = 'block';
    const { stage } = render({
      editDocument(document) {
        document.querySelector = () => link;
      },
      getComputedStyle: () => ({ display })
    });
    assert.match(link.href, /^style\.css\?retry=\d+$/);
    assert.equal(stage.style.visibility, 'hidden');
    if (recovered) {
      display = 'grid';
      link.onload();
      assert.match(stage.innerHTML, /cup-row/);
      assert.equal(stage.textContent, undefined);
    } else {
      link.onerror();
      assert.match(stage.textContent, /refresh/);
    }
    assert.equal(stage.style.visibility, '');
  }
});
