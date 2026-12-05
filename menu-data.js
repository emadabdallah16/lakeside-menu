/* Edit items and prices here. A null price is hidden, not invented.
   Images are decorative; edited photo provenance is recorded in assets/README.md. */
const waffleChoices = {
  sauces: [
    'Milk Chocolate', 'White Chocolate', 'Nutella',
    'Dark Chocolate', 'Biscoff', 'Caramel', 'Maple Syrup', 'Strawberry'
  ],
  toppings: ['Oreo Crumb', 'Biscoff Crumb', 'Marshmallow', 'M&Ms', 'Sprinkles']
};

window.LAKESIDE_MENU = {
  brand: 'Lakeside Convenience',
  screen1: {
    title: 'Strawberry cups, Sahlab, scoop ice cream & waffle sticks',
    cups: [
      {
        name: 'Belgian Chocolate Strawberry Cup', price: '$9',
        note: 'Strawberries & Belgian Milk Chocolate',
        image: 'assets/chocolate-strawberry-cup-photo.png'
      },
      {
        name: 'Dubai Chocolate Strawberry Cup', price: '$13',
        note: 'Strawberries, Belgian Milk Chocolate, Pistachio Cream, Kataifi',
        image: 'assets/pistachio-strawberry-cup-photo.png'
      }
    ],
    drink: {
      name: 'Sahlab', price: '$4',
      note: 'Mediterranean Creamy Milk Pudding Drink',
      image: 'assets/sahlab.png'
    },
    scoops: {
      name: 'Scoop Ice Cream',
      caption: 'Best-Priced Scoops in Sylvan!',
      sizes: [
        { name: '1 scoop', price: '$3.99' },
        { name: '2 scoops', price: '$6.99' },
        { name: '3 scoops', price: '$9.99' }
      ],
      addons: [
        { name: 'Waffle cone', price: '+$1.5' },
        { name: 'Fudge', price: '+$1' },
        { name: 'Toppings (up to 3)', price: '+$1.5' }
      ]
    },
    waffles: {
      name: 'Waffle Sticks', image: 'assets/waffle-stick.png',
      options: [
        { name: 'Belgian', note: 'Belgian Milk Chocolate, Oreo Crumb, White Drizzle', price: '$6' },
        { name: 'Biscoff', note: 'Biscoff Sauce, Biscoff Crumb, White Drizzle', price: '$6' },
        { name: 'Dubai Chocolate', note: 'Belgian Milk Chocolate, Pistachio sauce, Kataifi, Crushed Pistachios', price: '$7' }
      ]
    },
    buildYourOwn: {
      sauceHeading: 'Sauces',
      toppingHeading: 'Toppings',
      name: 'Build-Your-Own Waffle Stick', price: '$7.5',
      ...waffleChoices
    }
  },
  screen2: {
    title: 'Ice Cream Bubble Waffle',
    price: '$9',
    photos: [
      'assets/chocolate-cookie-bubble-waffle-photo.png',
      'assets/caramel-bubble-waffle-photo.png'
    ],
    options: [
      { name: 'Triple Chocolate Crunch', note: 'Dutch Chocolate Ice Cream, Milk Chocolate Sauce, Oreo Crumb', price: null },
      { name: 'Oreo Avalanche', note: 'Cookies & Cream Ice Cream, White Chocolate, Oreo Crumb', price: null },
      { name: 'Biscoff Caramel Crunch', note: 'French Vanilla Ice Cream, Biscoff Sauce, Caramel Sauce, Biscoff Crumb', price: null }
    ],
    buildYourOwn: {
      name: 'Build-Your-Own Bubble Waffle', price: '$9',
      flavorHeading: 'Step 1. Pick an Ice Cream Flavor',
      sauceHeading: 'Step 2. Pick a Sauce',
      toppingHeading: 'Step 3. Pick Toppings (up to 3)',
      ...waffleChoices
    }
  }
};
