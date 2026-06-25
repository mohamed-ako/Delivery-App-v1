export interface MockMenuOption {
  name: string;
  type: "RADIO" | "CHECKBOX";
  values: { name: string; price: number }[];
}

export interface MockMenuItem {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  image: string;
  description: string;
  options?: MockMenuOption[];
}

export const MOCK_MENU_ITEMS: MockMenuItem[] = [
  // Mama Dumplings (restaurantId: "1")
  {
    id: "m_dum_1",
    restaurantId: "1",
    name: "Classic Steamed Pork Dumplings",
    price: 8.50,
    image: "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?auto=format&fit=crop&w=400&q=80",
    description: "Handmade steamed dumplings filled with juicy minced pork and chives (8pcs). Served with vinaigrette.",
    options: [
      {
        name: "Choose Portion Size",
        type: "RADIO",
        values: [
          { name: "Regular (8 pcs)", price: 0 },
          { name: "Large (12 pcs)", price: 3.50 }
        ]
      },
      {
        name: "Select Extras",
        type: "CHECKBOX",
        values: [
          { name: "Extra Ginger Paste", price: 0.50 },
          { name: "Spicy Chili Oil Cup", price: 0.80 },
          { name: "Double Soy Dipper", price: 0.30 }
        ]
      }
    ]
  },
  {
    id: "m_dum_2",
    restaurantId: "1",
    name: "Pan-Fried Gyoza (Veggie)",
    price: 7.90,
    image: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80",
    description: "Crispy pan-fried potstickers stuffed with crunchy cabbage, mushrooms, glass noodles, and green onions.",
    options: [
      {
        name: "Fried Style",
        type: "RADIO",
        values: [
          { name: "Crispy Seared", price: 0 },
          { name: "Lightly Soft Pan-Seared", price: 0 }
        ]
      }
    ]
  },
  {
    id: "m_dum_3",
    restaurantId: "1",
    name: "Shoyu Ramen Bowl",
    price: 11.50,
    image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=400&q=80",
    description: "Tasty soy sauce based broth topped with delicious sliced chashu pork, seasoned half-egg, bamboo shoots, and seaweed.",
    options: [
      {
        name: "Noodle Thickness",
        type: "RADIO",
        values: [
          { name: "Thin & Firm", price: 0 },
          { name: "Thick & Chewy", price: 0 }
        ]
      },
      {
        name: "Ramen Add-Ons",
        type: "CHECKBOX",
        values: [
          { name: "Extra Chashu Pork Slices", price: 2.00 },
          { name: "Ajitama Soy Egg (Full)", price: 1.20 },
          { name: "Spicy Red Paste Spoon", price: 0.60 }
        ]
      }
    ]
  },

  // Burger & Co (restaurantId: "2")
  {
    id: "m_burg_1",
    restaurantId: "2",
    name: "Bacon Cheese Smash",
    price: 10.90,
    image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80",
    description: "Double smashed premium Angus beef patties, double Colby cheese, crispy glazed bacon, and our signature burger sauce on a buttered brioche bun.",
    options: [
      {
        name: "Select Patty Done-ness",
        type: "RADIO",
        values: [
          { name: "Medium Juicy", price: 0 },
          { name: "Well Done Seared", price: 0 }
        ]
      },
      {
        name: "Add Custom Elements",
        type: "CHECKBOX",
        values: [
          { name: "Extra Crispy Smoked Bacon", price: 1.50 },
          { name: "Swap for Gluten-Free Bun", price: 1.00 },
          { name: "Spicy Jalapeno Slices", price: 0.50 }
        ]
      }
    ]
  },
  {
    id: "m_burg_2",
    restaurantId: "2",
    name: "Crispy Buttermilk Chicken Burger",
    price: 9.80,
    image: "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=400&q=80",
    description: "Golden buttermilk-crisp fried chicken breast, dill pickles, shredded iceberg lettuce, and zesty lemon mayo on soft bun.",
    options: [
      {
        name: "Spice Calibration",
        type: "RADIO",
        values: [
          { name: "Mild Herb Mayo", price: 0 },
          { name: "Nashville Hot Glaze Spicy", price: 0.80 }
        ]
      }
    ]
  },

  // Healthy Garden (restaurantId: "3")
  {
    id: "m_heal_1",
    restaurantId: "3",
    name: "Zesty Avocado Quinoa Bowl",
    price: 9.90,
    image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=400&q=80",
    description: "Warm organic red quinoa, fresh Hass avocado half, shredded kale, cucumber slices, chickpeas, and a punchy lemon herb tahini dressing.",
    options: [
      {
        name: "Add Organic Protein",
        type: "RADIO",
        values: [
          { name: "No added protein (Vegan)", price: 0 },
          { name: "Seared Lemon Chicken Breast", price: 2.50 },
          { name: "Crispy Smoked Organic Tofu", price: 1.80 }
        ]
      }
    ]
  },
  {
    id: "m_heal_2",
    restaurantId: "3",
    name: "Golden Detox Glow Juice",
    price: 4.80,
    image: "https://images.unsplash.com/photo-1610970881699-44a5587caaec?auto=format&fit=crop&w=400&q=80",
    description: "Cold-pressed organic fresh carrots, ginger root, whole lemon, and Honey Crisp sweet apples. High antioxidant immunity glow.",
    options: [
      {
        name: "Chilled Preference",
        type: "RADIO",
        values: [
          { name: "With crushed ice", price: 0 },
          { name: "Chilled with no ice", price: 0 }
        ]
      }
    ]
  },

  // Tajine Chez L-Haj (restaurantId: "4")
  {
    id: "m_taj_1",
    restaurantId: "4",
    name: "Organic Beef Tajine with Prunes",
    price: 13.50,
    image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=400&q=80",
    description: "Classic tender Moroccan beef caramelized under slow steam in clay, topped with sweet honeyed prunes, toasted raw sesame and golden almonds.",
    options: [
      {
        name: "Portion Dimensions",
        type: "RADIO",
        values: [
          { name: "Single Souk Size", price: 0 },
          { name: "Large Shared Family Size", price: 6.00 }
        ]
      },
      {
        name: "Authentic Toppings",
        type: "CHECKBOX",
        values: [
          { name: "Add Hardboiled Quail Eggs (3)", price: 1.00 },
          { name: "Double Toasted Sliced Almonds", price: 1.50 }
        ]
      }
    ]
  },
  {
    id: "m_taj_2",
    restaurantId: "4",
    name: "Steamed Royal Couscous (Friday Special)",
    price: 14.50,
    image: "https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=400&q=80",
    description: "Fluffy hand-rolled semolina grains, a thick sweet layer of Tfaya caramelized raisins and onions, assorted turnip, squash, carrot and cabbage.",
    options: [
      {
        name: "Meat Selection",
        type: "RADIO",
        values: [
          { name: "Tender Saffron Beef", price: 0 },
          { name: "Local Mountain Lamb Cuts", price: 3.00 },
          { name: "Organic Local Chicken Pasture", price: 1.50 }
        ]
      }
    ]
  }
];
