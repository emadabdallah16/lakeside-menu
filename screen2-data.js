/* Edit items and prices here. A null price is hidden, not invented.
   Images are decorative; edited photo provenance is recorded in assets/README.md. */
window.LAKESIDE_MENU = {
  brand: 'Lakeside Convenience',
  screen2: {
    title: 'Waffle sticks & ice cream bubble waffles',
    waffles: [
      {
        name: 'Waffle Sticks',
        image: 'assets/waffle-stick-crumb-tree.png',
        options: [
          { name: 'Belgian', note: 'Milk Chocolate, Oreo Crumb, White Drizzle', price: '$6' },
          { name: 'Biscoff', note: 'Biscoff Sauce, Biscoff Crumb, White Drizzle', price: '$6' },
          { name: 'Dubai Chocolate', note: 'Milk Chocolate, Pistachio Cream, Kataifi,\nCrushed\u00a0Pistachios', price: '$7' },
          { name: 'Build-Your-Own Waffle Stick', note: 'Pick up to 2 Sauces and 3 Toppings', price: '$7.5' }
        ]
      },
      {
        name: 'Ice Cream Bubble Waffle',
        image: 'assets/caramel-bubble-waffle-photo.png',
        options: [
          { name: 'Triple Chocolate Crunch', note: 'Dutch Chocolate Ice Cream,\nMilk\u00a0Chocolate\u00a0Sauce, Oreo Crumb', price: '$9' },
          { name: 'Oreo Avalanche', note: 'Cookies & Cream Ice Cream,\nWhite Chocolate, Oreo Crumb', price: '$9' },
          { name: 'Biscoff Caramel Crunch', note: 'French Vanilla Ice Cream, Biscoff Sauce,\nCaramel Sauce, Biscoff Crumb', price: '$9' },
          { name: 'Build-Your-Own Bubble Waffle', note: 'Pick an Ice Cream Flavor,\nSauce\u00a0to\u00a0Drizzle, and up to 3 Toppings', price: '$10' }
        ]
      }
    ],
    customization: {
      sauceHeading: 'Sauces',
      toppingHeading: 'Toppings',
      sauces: [
        'Milk Chocolate', 'White Chocolate', 'Dark Chocolate',
        'Nutella', 'Biscoff', 'Caramel',
        'Maple Syrup', 'Strawberry'
      ],
      recommendedSauces: ['Milk Chocolate', 'White Chocolate'],
      recommendationLabel: 'Recommended',
      toppings: ['Oreo Crumb', 'Biscoff Crumb', 'Marshmallow', 'M&Ms', 'Sprinkles']
    }
  }
};
