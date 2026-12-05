/* Edit items and prices here. A null price is hidden, not invented.
   Images are decorative; edited photo provenance is recorded in assets/README.md. */
window.LAKESIDE_MENU = {
  brand: 'Lakeside Convenience',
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
