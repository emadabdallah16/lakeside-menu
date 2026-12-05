const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const directory = join(__dirname, '..');
const app = readFileSync(join(directory, 'app.js'), 'utf8');


function render({ path = '/index.html', search = '', width = 1920, height = 1080, edit, editDocument } = {}) {
  const stage = { style: {} };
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
  vm.runInContext(readFileSync(join(directory, 'waffle-choices.js'), 'utf8'), context);
  vm.runInContext(readFileSync(join(directory, screen + '-data.js'), 'utf8'), context);
  if (edit) edit(context.window.LAKESIDE_MENU);
  vm.runInContext(app, context);
  return { stage, context, events, timers, timeouts, classes, fullscreenButton, get reloads() { return reloads; } };
}

test('all entry points select the intended TV and its complete menu', () => {
  for (const options of [{}, { path: '/screen1.html' }, { search: '?screen=1' }]) {
    const { stage } = render(options);
    assert.equal(stage.className, 'screen1');
    for (const name of ['Belgian Chocolate Strawberry Cup', 'Dubai Chocolate Strawberry Cup', 'Sahlab', 'Ice Cream', 'Waffle Sticks', 'Build-Your-Own Waffle Stick']) {
      assert.ok(stage.innerHTML.includes(name));
    }
  }
  for (const options of [{ path: '/screen2.html' }, { search: '?screen=2' }]) {
    const { stage } = render(options);
    assert.equal(stage.className, 'screen2');
    for (const name of ['Ice Cream Bubble Waffle', 'Triple Chocolate Crunch', 'Oreo Avalanche', 'Biscoff Caramel Crunch', 'Build-Your-Own Bubble Waffle']) {
      assert.ok(stage.innerHTML.includes(name));
    }
  }
});

test('only confirmed prices appear; new prices can be added through menu data', () => {
  const first = render().stage.innerHTML;
  assert.equal((first.match(/\$6\.99/g) || []).length, 1, 'only the two-scoop serving uses $6.99');
  for (const amount of ['$9', '$13']) assert.ok(first.includes(`<span class="cup-price">${amount}</span>`));
  for (const amount of ['$4', '$7', '$7.5']) assert.ok(first.includes(`<span class="item-price">${amount}</span>`));
  assert.equal((first.match(/<span class="item-price">\$6<\/span>/g) || []).length, 2);
  assert.equal((first.match(/class="item-price"/g) || []).length, 5);
  assert.ok(first.includes('Lakeside Convenience'));
  assert.ok(!first.includes('brandsub'));
  assert.ok(!first.includes('CONVENIENCE / DESSERT BAR'));
  assert.ok(!first.includes('null'));
  const second = render({ path: '/screen2.html' }).stage.innerHTML;
  const nineDollars = '<span class="item-price">$9</span>';
  assert.ok(second.includes(`Ice Cream Bubble Waffle ${nineDollars}</h1>`));
  assert.ok(second.includes(`Build-Your-Own Bubble Waffle ${nineDollars}</h2>`));
  assert.equal((second.match(/class="item-price"/g) || []).length, 2);
  assert.ok(!second.includes('null'));
  const pricedBubbleWaffles = render({ path: '/screen2.html', edit: menu => {
    menu.screen2.price = null;
    menu.screen2.options[0].price = '$10';
    menu.screen2.buildYourOwn.price = '$11';
  } }).stage.innerHTML;
  assert.ok(!pricedBubbleWaffles.includes(nineDollars));
  for (const amount of ['$10', '$11']) assert.ok(pricedBubbleWaffles.includes(`<span class="item-price">${amount}</span>`));
  const confirmed = render({ edit: menu => {
    menu.screen1.cups[0].price = null;
    menu.screen1.drink.price = '$4.50';
    menu.screen1.waffles.options[0].price = '$7.50';
    menu.screen1.waffles.options[1].price = '';
    menu.screen1.waffles.options[2].price = null;
    menu.screen1.buildYourOwn.price = '$8.50';
  } }).stage.innerHTML;
  for (const amount of ['$4.50', '$7.50', '$8.50']) assert.ok(confirmed.includes(`<span class="item-price">${amount}</span>`));
  assert.equal((confirmed.match(/class="cup-price"/g) || []).length, 1);
  assert.equal((confirmed.match(/class="item-price"/g) || []).length, 3);
});

test('menu text and image attributes are escaped', () => {
  const html = render({ edit: menu => {
    menu.brand = '<script>alert(1)</script>';
    menu.screen1.cups[0].name = 'Cookies & "cream"';
    menu.screen1.cups[0].image = 'art.jpg" onerror="alert(1)';
    menu.screen1.waffles.options[0].note = '<img src=x onerror=alert(1)>';
    menu.screen1.buildYourOwn.sauces[0] = '<script>sauce</script>';
  } }).stage.innerHTML;
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Cookies &amp; &quot;cream&quot;'));
  assert.ok(html.includes('src="art.jpg&quot; onerror=&quot;alert(1)"'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;script&gt;sauce&lt;/script&gt;'));
});

test('screen 1 renders four sections with the complete waffle and customization menu', () => {
  const { stage } = render();
  const html = stage.innerHTML;
  assert.equal((html.match(/<section /g) || []).length, 4);
  assert.equal((html.match(/<img /g) || []).length, 4, 'two cups, one drink, and one shared waffle photo');
  for (const name of ['Belgian', 'Biscoff', 'Dubai Chocolate']) assert.ok(html.includes(`<h3>${name}</h3>`));
  for (const note of ['Milk Chocolate, Oreo Crumb, White Drizzle', 'Biscoff Sauce, Biscoff Crumb, White Drizzle', 'Milk Chocolate, Pistachio Cream, Kataifi, Crushed\u00a0Pistachios']) {
    assert.ok(html.includes(`<p>${note}</p>`), `Missing waffle description: ${note}`);
  }
  assert.ok(html.includes('<p>Strawberries, Milk Chocolate</p>'));
  assert.ok(html.includes('<p data-compact-description>Strawberries, Milk Chocolate, Pistachio\u00a0Cream, Kataifi, Crushed\u00a0Pistachios</p>'));
  assert.ok(html.includes('<p class="drink-description">Warm, Rich Mediterranean Milk Drink With Cinnamon, Coconut, Pistachio Topping</p>'));
  const sauces = ['Nutella', 'Dark Chocolate', 'Biscoff', 'Caramel', 'Maple Syrup', 'Strawberry'];
  const toppings = ['Oreo Crumb', 'Biscoff Crumb', 'Marshmallow', 'M&amp;Ms', 'Sprinkles'];
  for (const choice of sauces) assert.ok(html.includes(`<li>${choice}</li>`), `Missing sauce: ${choice}`);
  assert.ok(!html.includes('<li>Pistachio</li>'));
  assert.ok(html.includes(`<ul>${toppings.map(choice => `<li>${choice}</li>`).join('')}</ul>`));
  assert.ok(html.includes('<h3><span class="customization-heading-label">Sauces</span> (Up to 2 + 1 Drizzle)</h3>'));
  assert.ok(html.includes('<h3><span class="customization-heading-label">Toppings</span> (Up to 3)</h3>'));
  assert.ok(html.includes('class="section-title">Ice Cream</h2>'));
  const star = '<span class="recommendation-star" aria-hidden="true">★</span>';
  for (const sauce of ['Milk Chocolate', 'White Chocolate']) assert.ok(html.includes(`<li>${sauce}&nbsp;${star}`));
  assert.ok(html.includes(`<p class="recommendation-legend">${star} Recommended</p>`));
  assert.equal((html.match(/class="recommendation-star"/g) || []).length, 3);
  assert.ok(!html.includes('Waffle cone upgrade'));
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
  assert.equal((html.match(/class="refreshment-row"/g) || []).length, 3);
  assert.ok(!render({path:'/screen2.html'}).stage.innerHTML.includes('scoops-section'));
});

test('screen 2 shows the three recipes and shares TV 1’s customization choices', () => {
  const { stage, context } = render({ path: '/screen2.html' });
  const html = stage.innerHTML;
  for (const description of [
    'Dutch Chocolate Ice Cream, Milk Chocolate Sauce, Oreo Crumb',
    'Cookies &amp; Cream Ice Cream, White Chocolate, Oreo Crumb',
    'French Vanilla Ice Cream, Biscoff Sauce, Caramel Sauce, Biscoff Crumb'
  ]) assert.ok(html.includes(`<p>${description}</p>`));
  assert.ok(html.includes('<h3 class="flavor-step">Step 1. Pick an Ice Cream Flavor</h3>'));
  assert.ok(html.includes('<h3>Step 2. Pick a Sauce</h3>'));
  assert.ok(html.includes('<h3>Step 3. Pick Toppings (up to 3)</h3>'));
  for (const choice of ['Dutch Chocolate', 'Cookies &amp; Cream', 'French Vanilla', 'Pistachio']) {
    assert.ok(!html.includes(`<li>${choice}</li>`));
  }
  const { screen2 } = context.window.LAKESIDE_MENU;
  const { screen1 } = render().context.window.LAKESIDE_MENU;
  for (const group of ['sauces', 'toppings']) assert.deepEqual(Array.from(screen2.buildYourOwn[group]), Array.from(screen1.buildYourOwn[group]));
  for (const choice of [...screen1.buildYourOwn.sauces, ...screen1.buildYourOwn.toppings]) {
    assert.ok(html.includes(`<li>${choice.replaceAll('&', '&amp;')}</li>`), `Missing choice: ${choice}`);
  }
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

test('hourly menu refresh is retained', () => {
  const result = render();
  assert.equal(result.timers.length, 1);
  assert.equal(result.timers[0].delay, 3600000);
  result.timers[0].callback();
  assert.equal(result.reloads, 1);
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

test('product photos and entry-point scripts and styles load from local paths', () => {
  const { stage, context } = render();
  const menu = context.window.LAKESIDE_MENU.screen1;
  for (const item of [...menu.cups, menu.drink, menu.waffles]) {
    assert.ok(item.image, `Missing artwork for ${item.name}`);
    assert.ok(existsSync(join(directory, item.image)), `Missing ${item.image}`);
    assert.ok(readFileSync(join(directory, item.image)).length > 0);
    assert.ok(stage.innerHTML.includes(`src="${item.image}"`));
  }
  const photos = ['assets/chocolate-cookie-bubble-waffle-photo.png', 'assets/caramel-bubble-waffle-photo.png'];
  for (const image of photos) assert.ok(readFileSync(join(directory, image)).length > 0);
  for (const count of [0, 1, 2]) {
    const edit = count < 2 ? menu => { menu.screen2.photos = menu.screen2.photos.slice(0, count); } : undefined;
    const { stage } = render({ path: '/screen2.html', edit });
    assert.equal((stage.innerHTML.match(/<img /g) || []).length, count);
    const positions = photos.slice(0, count).map(image => stage.innerHTML.indexOf(`src="${image}" alt=""`));
    assert.ok(positions.every(position => position >= 0));
    if (count === 2) assert.ok(positions[0] < positions[1]);
  }
  for (const file of ['screen1.html', 'screen2.html']) {
    const html = readFileSync(join(directory, file), 'utf8');
    assert.ok(html.includes('href="style.css"'));
    assert.ok(html.includes('src="waffle-choices.js"'));
    assert.ok(html.includes(file.replace('.html', '-data.js')));
    assert.ok(html.includes('src="app.js"'));
  }
});
