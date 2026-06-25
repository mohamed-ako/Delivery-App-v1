export interface MockRestaurant {
  id: string;
  name: string;
  image: string;
  rating: string;
  reviewsCount?: string;
  deliveryTime: string;
  deliveryFee: string;
  tags: string[];
  imagePlaceholderColor?: string;
}

export const MOCK_RESTAURANTS: MockRestaurant[] = [
  {
    id: "1",
    name: "Mama Dumplings",
    image: "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=500&q=80",
    rating: "98%",
    reviewsCount: "500+",
    deliveryTime: "10-20 min",
    deliveryFee: "1,49 €",
    tags: ["Asian", "Japanese", "Healthy"],
    imagePlaceholderColor: "from-sky-500 to-indigo-600"
  },
  {
    id: "2",
    name: "Burger & Co",
    image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=80",
    rating: "95%",
    reviewsCount: "350+",
    deliveryTime: "15-25 min",
    deliveryFee: "1,99 €",
    tags: ["Burgers", "Fast Food"],
    imagePlaceholderColor: "from-red-500 to-amber-600"
  },
  {
    id: "3",
    name: "Healthy Garden",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=80",
    rating: "99%",
    reviewsCount: "120+",
    deliveryTime: "12-22 min",
    deliveryFee: "0,99 €",
    tags: ["Healthy", "Salads", "Promotions"],
    imagePlaceholderColor: "from-emerald-500 to-teal-600"
  },
  {
    id: "4",
    name: "Tajine Chez L-Haj",
    image: "https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=500&q=80",
    rating: "97%",
    reviewsCount: "480+",
    deliveryTime: "20-35 min",
    deliveryFee: "2,50 €",
    tags: ["Traditional", "Promotions", "Asian"],
    imagePlaceholderColor: "from-amber-600 to-orange-700"
  },
  {
    id: "5",
    name: "Golden Wok & Sushi",
    image: "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=500&q=80",
    rating: "94%",
    reviewsCount: "210+",
    deliveryTime: "20-30 min",
    deliveryFee: "2,00 €",
    tags: ["Asian", "Sushi"],
    imagePlaceholderColor: "from-pink-500 to-rose-600"
  },
  {
    id: "6",
    name: "Le Petit Paris Café",
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=500&q=80",
    rating: "96%",
    reviewsCount: "180+",
    deliveryTime: "8-15 min",
    deliveryFee: "1,20 €",
    tags: ["Bakery", "Healthy", "Promotions"],
    imagePlaceholderColor: "from-yellow-400 to-amber-500"
  }
];
