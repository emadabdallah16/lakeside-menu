/* Edit items and prices here. A null price is hidden, not invented.
   Images are decorative; edited photo provenance is recorded in assets/README.md. */
window.LAKESIDE_MENU = {
  brand: 'Lakeside Convenience',
  screen1: {
    title: 'Strawberry cups, ice cream & drinks',
    cups: [
      {
        name: 'Belgian Chocolate Strawberry Cup', nameBreakAfter: 2, price: '$11',
        note: 'Strawberries, Milk Chocolate',
        image: 'assets/chocolate-strawberry-cup-photo.png',
        styleLabel: { text: 'London Style!', image: 'assets/london-flag.svg' }
      },
      {
        name: 'Dubai Chocolate Strawberry Cup', nameBreakAfter: 2, price: '$15',
        note: 'Strawberries, Milk\u00a0Chocolate,\nPistachio\u00a0Cream, Kataifi,\nCrushed\u00a0Pistachios',
        image: 'assets/dubai-chocolate-strawberry-cup.png'
      },
      {
        name: 'Bubble Waffle Fruit\u00a0Bowl', nameBreakAfter: 2, price: '$15',
        note: 'Bubble Waffle Bites,\nStrawberries, Banana, Ice\u00a0Cream,\nMilk & White\u00a0Chocolate',
        image: 'assets/bubble-waffle-fruit-bowl.png'
      }
    ],
    drinks: {
      name: 'Hot Drinks',
      sizes: [
        { key: 'regular', name: 'Regular' },
        { key: 'large', name: 'Large' }
      ],
      items: [
        {
          name: 'Sahlab',
          note: 'Warm, Rich Mediterranean\nMilk Drink With Cinnamon,\nCoconut, Pistachio Topping',
          sticker: 'Perfect for Winter!',
          status: 'Coming Soon!!!',
          image: 'assets/sahlab.png',
          prices: { large: '$4.99' }
        },
        {
          name: 'Hot Chocolate',
          note: '(with Whipping Cream or Marshmallow)',
          prices: { regular: '$2.99', large: '$3.99' }
        },
        { name: 'French Vanilla Cappuccino', prices: { regular: '$2.99', large: '$3.99' } },
        { name: 'Mocha Latte Cappuccino', prices: { regular: '$2.99', large: '$3.99' } }
      ]
    },
    scoops: {
      name: 'Ice Cream',
      caption: 'Best-Priced Scoops in Sylvan Lake!',
      sizes: [
        { name: 'Kids Scoop', price: '$2.99' },
        { name: '1 Scoop', price: '$3.99' },
        { name: '2 Scoops', price: '$6.99' },
        { name: '3 Scoops', price: '$8.99' }
      ],
      addons: [
        { name: 'Waffle cone', price: '+$1.5' },
        { name: 'Toppings (up to 3)', price: '+$1.5' }
      ]
    }
  }
};
