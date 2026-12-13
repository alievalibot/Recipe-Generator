import type { AllergenId, Cuisine, Difficulty, Recipe, RecipeDiet, RecipeIngredient } from '../lib/types'

const img = (slug: string) => `${import.meta.env.BASE_URL}images/${slug}.jpg`

/** Recipe ingredient: catalog id, quantity, optional display label. */
const i = (id: string, qty: string, label?: string): RecipeIngredient => (label ? { id, qty, label } : { id, qty })
/** Optional ingredient (serving suggestion, garnish): not counted for matching. */
const o = (id: string, qty: string, label?: string): RecipeIngredient => ({ ...i(id, qty, label), optional: true })

interface Def {
  id: string
  name: string
  cuisine: Cuisine
  diet: RecipeDiet
  description: string
  time: [prep: number, cook: number]
  difficulty: Difficulty
  servings: number
  allergens: AllergenId[]
  mayContain?: AllergenId[]
  note?: string
  ingredients: RecipeIngredient[]
  steps: string[]
}

const make = (d: Def): Recipe => ({
  id: d.id,
  name: d.name,
  image: img(d.id),
  cuisine: d.cuisine,
  diet: d.diet,
  description: d.description,
  ingredients: d.ingredients,
  allergens: d.allergens,
  mayContain: d.mayContain ?? [],
  allergenInfoComplete: !d.note,
  allergenNote: d.note,
  prepTime: d.time[0],
  cookTime: d.time[1],
  difficulty: d.difficulty,
  servings: d.servings,
  steps: d.steps,
})

const DEFS: Def[] = [
  // ───────────── Italian ─────────────
  {
    id: 'penne-arrabbiata', name: 'Penne Arrabbiata', cuisine: 'italian', diet: 'vegan',
    description: 'Penne in a garlicky tomato sauce with a kick of dried chilli.',
    time: [5, 20], difficulty: 'Easy', servings: 4, allergens: ['wheat'],
    ingredients: [i('pasta', '400 g', 'Penne'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('garlic', '3 cloves'), i('chilli', '1–2', 'Dried red chilli'), i('basil', '1 handful'), i('olive-oil', '3 tbsp'), i('salt', 'to taste')],
    steps: [
      'Bring a large pot of salted water to the boil.',
      'Warm the olive oil in a pan over medium heat. Add the sliced garlic and crumbled chilli and cook for 1 minute without browning.',
      'Add the tomatoes and a pinch of salt. Simmer for 15 minutes until thickened.',
      'Meanwhile, cook the penne until al dente. Reserve a cup of the cooking water, then drain.',
      'Toss the pasta with the sauce, loosening with a little pasta water. Finish with torn basil.',
    ],
  },
  {
    id: 'spaghetti-bolognese', name: 'Spaghetti Bolognese', cuisine: 'italian', diet: 'meat',
    description: 'A slow-simmered beef and tomato ragù over spaghetti.',
    time: [15, 60], difficulty: 'Medium', servings: 4, allergens: ['wheat', 'celery', 'milk'],
    ingredients: [i('minced-beef', '500 g'), i('pasta', '400 g', 'Spaghetti'), i('onion', '1'), i('carrot', '1'), i('celery', '1 stalk'), i('garlic', '2 cloves'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('tomato-paste', '2 tbsp'), i('parmesan', '40 g'), i('olive-oil', '2 tbsp'), i('salt', 'to taste'), i('black-pepper', 'to taste')],
    steps: [
      'Finely chop the onion, carrot and celery. Soften in olive oil over medium heat for 8 minutes.',
      'Add the garlic and beef. Brown the meat, breaking it up, for 6–8 minutes.',
      'Stir in the tomato paste, then the tomatoes. Season and simmer gently for 45 minutes, stirring occasionally.',
      'Cook the spaghetti in salted water until al dente and drain.',
      'Toss the spaghetti with the sauce and serve with grated Parmesan.',
    ],
  },
  {
    id: 'spaghetti-carbonara', name: 'Spaghetti Carbonara', cuisine: 'italian', diet: 'meat',
    description: 'Silky egg and Parmesan sauce with crisp pancetta and black pepper.',
    time: [10, 15], difficulty: 'Medium', servings: 4, allergens: ['wheat', 'egg', 'milk'],
    ingredients: [i('pasta', '400 g', 'Spaghetti'), i('bacon', '150 g', 'Pancetta'), i('eggs', '3 + 1 yolk'), i('parmesan', '60 g'), i('black-pepper', '1 tsp'), i('salt', 'to taste')],
    steps: [
      'Cook the spaghetti in well-salted boiling water.',
      'Fry the diced pancetta in a dry pan until crisp. Take off the heat.',
      'Whisk the eggs, yolk, grated Parmesan and plenty of black pepper.',
      'Drain the pasta, keeping a cup of water. Add the pasta to the pancetta pan off the heat.',
      'Pour in the egg mixture and toss quickly, adding splashes of pasta water until creamy. Serve at once.',
    ],
  },
  {
    id: 'chicken-alfredo-primavera', name: 'Chicken Alfredo Primavera', cuisine: 'italian', diet: 'meat',
    description: 'Fettuccine with chicken, broccoli and peppers in a light Parmesan cream.',
    time: [15, 25], difficulty: 'Medium', servings: 4, allergens: ['wheat', 'milk'],
    ingredients: [i('chicken', '2 breasts'), i('pasta', '350 g', 'Fettuccine'), i('broccoli', '1 head'), i('bell-pepper', '1'), i('garlic', '2 cloves'), i('butter', '30 g'), i('cream', '300 ml'), i('parmesan', '60 g'), i('olive-oil', '1 tbsp'), i('salt', 'to taste')],
    steps: [
      'Season the chicken and cook in olive oil for 6 minutes per side. Rest, then slice.',
      'Cook the fettuccine, adding the broccoli florets for the last 3 minutes. Drain.',
      'Melt the butter, add the garlic and sliced pepper, and cook for 3 minutes.',
      'Pour in the cream, simmer for 2 minutes, then stir in the Parmesan.',
      'Toss the pasta, broccoli and chicken through the sauce and serve.',
    ],
  },
  {
    id: 'spinach-ricotta-cannelloni', name: 'Spinach & Ricotta Cannelloni', cuisine: 'italian', diet: 'vegetarian',
    description: 'Pasta tubes filled with spinach and ricotta, baked in tomato sauce.',
    time: [25, 35], difficulty: 'Medium', servings: 4, allergens: ['wheat', 'milk'], mayContain: ['egg'],
    note: 'Some dried cannelloni tubes are made with egg, and traditional Parmesan uses animal rennet. Check the packet.',
    ingredients: [i('pasta', '250 g', 'Cannelloni tubes'), i('spinach', '500 g'), i('ricotta', '250 g'), i('parmesan', '50 g', 'Vegetarian hard cheese'), i('tomato', '500 g', 'Passata'), i('garlic', '2 cloves'), i('mozzarella', '125 g'), i('nutmeg', 'a pinch'), i('olive-oil', '1 tbsp')],
    steps: [
      'Heat the oven to 200 °C. Wilt the spinach in a pan, squeeze out the water and chop.',
      'Mix the spinach with ricotta, half the hard cheese, nutmeg and seasoning.',
      'Warm the passata with the garlic and olive oil for 5 minutes. Spread half in a baking dish.',
      'Pipe or spoon the filling into the tubes and lay them in the dish.',
      'Cover with the remaining sauce, torn mozzarella and cheese. Bake for 30–35 minutes until bubbling.',
    ],
  },
  {
    id: 'ribollita', name: 'Ribollita', cuisine: 'italian', diet: 'vegan',
    description: 'Hearty Tuscan bean and cavolo nero soup thickened with bread.',
    time: [15, 50], difficulty: 'Easy', servings: 6, allergens: ['wheat', 'celery'],
    ingredients: [i('white-beans', '400 g', 'Cannellini beans'), i('kale', '200 g', 'Cavolo nero'), i('onion', '1'), i('carrot', '2'), i('celery', '2 stalks'), i('garlic', '3 cloves'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('bread', '150 g', 'Stale sourdough'), i('vegetable-stock', '1 l'), i('olive-oil', '4 tbsp'), i('salt', 'to taste')],
    steps: [
      'Chop the onion, carrot and celery and soften in olive oil for 10 minutes.',
      'Add the garlic, tomatoes and stock. Simmer for 15 minutes.',
      'Add the beans and shredded cavolo nero. Simmer for 20 minutes more.',
      'Tear in the bread and cook for 5 minutes until the soup thickens.',
      'Serve with a generous drizzle of olive oil.',
    ],
  },
  {
    id: 'vegan-lasagna', name: 'Vegetable Lasagna', cuisine: 'italian', diet: 'vegan',
    description: 'Layers of roasted vegetables, tomato sauce and a dairy-free béchamel.',
    time: [30, 45], difficulty: 'Hard', servings: 6, allergens: ['wheat'], mayContain: ['soy'],
    note: 'Plant milks vary: soy milk contains soy, and oat milk may contain gluten. Use egg-free lasagne sheets.',
    ingredients: [i('pasta', '250 g', 'Egg-free lasagne sheets'), i('zucchini', '2'), i('eggplant', '1'), i('mushrooms', '250 g'), i('spinach', '200 g'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('onion', '1'), i('garlic', '3 cloves'), i('plant-milk', '600 ml'), i('flour', '4 tbsp'), i('olive-oil', '5 tbsp'), i('nutmeg', 'a pinch')],
    steps: [
      'Heat the oven to 200 °C. Slice the zucchini and eggplant, toss in oil and roast for 20 minutes.',
      'Soften the onion and garlic, add the mushrooms, then the tomatoes. Simmer for 15 minutes and stir in the spinach.',
      'For the béchamel, cook 3 tbsp oil with the flour for 1 minute, then whisk in the plant milk until thick. Add nutmeg.',
      'Layer sauce, vegetables, lasagne sheets and béchamel, finishing with béchamel.',
      'Bake for 40–45 minutes until golden. Rest 10 minutes before slicing.',
    ],
  },
  {
    id: 'squash-linguine', name: 'Butternut Squash Linguine', cuisine: 'italian', diet: 'vegetarian',
    description: 'Roasted squash blended into a silky sauce with sage and chilli.',
    time: [15, 35], difficulty: 'Easy', servings: 4, allergens: ['wheat', 'milk'],
    ingredients: [i('pasta', '350 g', 'Linguine'), i('squash', '1 small'), i('garlic', '2 cloves'), i('sage', '8 leaves'), i('chilli', '1'), i('parmesan', '40 g', 'Vegetarian hard cheese'), i('butter', '20 g'), i('olive-oil', '2 tbsp'), i('salt', 'to taste')],
    steps: [
      'Heat the oven to 200 °C. Roast the cubed squash with oil and garlic for 30 minutes.',
      'Cook the linguine and reserve a mug of pasta water.',
      'Blend the squash with the garlic and a splash of pasta water until smooth.',
      'Fry the sage and chilli in butter until crisp.',
      'Toss the pasta with the sauce, top with the sage butter and grated cheese.',
    ],
  },
  {
    id: 'margherita-pizza', name: 'Margherita Pizza', cuisine: 'italian', diet: 'vegetarian',
    description: 'Homemade dough topped with tomato, mozzarella and fresh basil.',
    time: [20, 12], difficulty: 'Medium', servings: 2, allergens: ['wheat', 'milk'],
    ingredients: [i('flour', '300 g', 'Strong bread flour'), i('yeast', '7 g'), i('tomato', '200 g', 'Passata'), i('mozzarella', '250 g'), i('basil', '1 handful'), i('water', '190 ml'), i('olive-oil', '1 tbsp'), i('salt', '1 tsp'), i('sugar', '1 tsp')],
    steps: [
      'Mix the flour, yeast, salt, sugar, water and oil. Knead for 8 minutes and leave to rise for 1 hour.',
      'Heat the oven to its highest setting with a tray or stone inside.',
      'Divide the dough in two and stretch each into a thin round.',
      'Spread with seasoned passata and top with torn mozzarella.',
      'Bake for 8–12 minutes until blistered. Finish with basil.',
    ],
  },
  {
    id: 'salmon-prawn-risotto', name: 'Salmon & Prawn Risotto', cuisine: 'italian', diet: 'pescatarian',
    description: 'Creamy lemon risotto folded with flaked salmon and prawns.',
    time: [10, 30], difficulty: 'Medium', servings: 4, allergens: ['fish', 'shellfish', 'milk'], mayContain: ['celery'],
    ingredients: [i('rice', '300 g', 'Arborio rice'), i('salmon', '2 fillets'), i('prawns', '200 g'), i('onion', '1'), i('garlic', '2 cloves'), i('vegetable-stock', '1 l'), i('butter', '30 g'), i('lemon', '1'), i('parsley', '1 small bunch'), i('olive-oil', '1 tbsp')],
    steps: [
      'Keep the stock hot. Soften the onion and garlic in oil and half the butter.',
      'Add the rice and stir for 1 minute until glossy.',
      'Add the stock a ladle at a time, stirring, for 18–20 minutes.',
      'Lay the salmon on top for the last 6 minutes, covered, then add the prawns for 3 minutes.',
      'Flake the salmon through, add the remaining butter, lemon zest and juice, and parsley.',
    ],
  },

  // ───────────── Asian ─────────────
  {
    id: 'chicken-fried-rice', name: 'Chicken Fried Rice', cuisine: 'asian', diet: 'meat',
    description: 'Day-old rice stir-fried with chicken, egg, peas and soy.',
    time: [10, 15], difficulty: 'Easy', servings: 3, allergens: ['egg', 'soy', 'wheat', 'sesame'],
    ingredients: [i('rice', '500 g', 'Cooked rice (day-old)'), i('chicken', '2 breasts'), i('eggs', '2'), i('peas', '100 g'), i('carrot', '1'), i('spring-onion', '3'), i('garlic', '2 cloves'), i('soy-sauce', '3 tbsp'), i('sesame-oil', '1 tsp'), i('vegetable-oil', '2 tbsp')],
    steps: [
      'Dice the chicken and stir-fry in hot oil for 5 minutes until cooked. Set aside.',
      'Scramble the eggs in the same pan, then set aside.',
      'Stir-fry the diced carrot, peas and garlic for 2 minutes.',
      'Add the rice and fry for 3–4 minutes, pressing it against the pan.',
      'Return the chicken and egg, add soy sauce, sesame oil and spring onion. Toss and serve.',
    ],
  },
  {
    id: 'tomato-egg-stir-fry', name: 'Tomato & Egg Stir-Fry', cuisine: 'asian', diet: 'vegetarian',
    description: 'A classic Chinese home dish of soft eggs and saucy tomatoes.',
    time: [5, 10], difficulty: 'Easy', servings: 2, allergens: ['egg'],
    ingredients: [i('eggs', '4'), i('tomato', '3 medium'), i('spring-onion', '2'), i('garlic', '1 clove'), i('sugar', '1 tsp'), i('vegetable-oil', '2 tbsp'), i('salt', 'to taste'), o('rice', '250 g', 'Steamed rice, to serve')],
    steps: [
      'Beat the eggs with a pinch of salt. Cut the tomatoes into wedges.',
      'Softly scramble the eggs in hot oil and take them out while still wet.',
      'Fry the garlic and tomatoes for 3 minutes until they release their juice.',
      'Add the sugar and a splash of water, then fold the eggs back in.',
      'Scatter with spring onion and serve over rice.',
    ],
  },
  {
    id: 'kung-pao-chicken', name: 'Kung Pao Chicken', cuisine: 'asian', diet: 'meat',
    description: 'Sichuan-style chicken with peanuts, chilli and a glossy sweet-sour sauce.',
    time: [15, 10], difficulty: 'Medium', servings: 4, allergens: ['peanut', 'soy', 'wheat'],
    ingredients: [i('chicken', '500 g', 'Chicken thighs'), i('peanuts', '60 g'), i('bell-pepper', '1'), i('spring-onion', '4'), i('garlic', '3 cloves'), i('ginger', '1 tbsp'), i('chilli', '6', 'Dried red chillies'), i('soy-sauce', '3 tbsp'), i('rice-vinegar', '1 tbsp'), i('cornstarch', '1 tbsp'), i('sugar', '1 tbsp'), i('vegetable-oil', '2 tbsp'), o('rice', '300 g', 'Steamed rice, to serve')],
    steps: [
      'Dice the chicken and toss with 1 tbsp soy sauce and the cornstarch.',
      'Mix the remaining soy sauce, vinegar, sugar and 2 tbsp water.',
      'Stir-fry the chillies for 30 seconds, add the chicken and cook for 4 minutes.',
      'Add the garlic, ginger and pepper for 2 minutes, then the sauce.',
      'Toss in the peanuts and spring onion and serve with rice.',
    ],
  },
  {
    id: 'mapo-tofu', name: 'Mapo Tofu', cuisine: 'asian', diet: 'meat',
    description: 'Silky tofu in a spicy, savoury pork and chilli bean sauce.',
    time: [10, 15], difficulty: 'Medium', servings: 3, allergens: ['soy'], mayContain: ['wheat'],
    note: 'Chilli bean paste recipes vary by brand and may contain wheat. Check the label.',
    ingredients: [i('tofu', '400 g', 'Silken tofu'), i('ground-pork', '150 g'), i('chilli-bean-paste', '2 tbsp'), i('garlic', '3 cloves'), i('ginger', '1 tbsp'), i('spring-onion', '2'), i('cornstarch', '1 tbsp'), i('vegetable-oil', '1 tbsp'), o('rice', '300 g', 'Steamed rice, to serve')],
    steps: [
      'Cut the tofu into cubes and blanch in salted water for 2 minutes. Drain gently.',
      'Brown the pork in oil until crisp.',
      'Add the chilli bean paste, garlic and ginger and fry for 1 minute.',
      'Add 200 ml water and the tofu and simmer for 5 minutes.',
      'Thicken with the cornstarch mixed with water. Top with spring onion.',
    ],
  },
  {
    id: 'teriyaki-chicken-bowl', name: 'Teriyaki Chicken Rice Bowl', cuisine: 'asian', diet: 'meat',
    description: 'Sticky homemade teriyaki chicken with rice and greens.',
    time: [10, 25], difficulty: 'Easy', servings: 4, allergens: ['soy', 'wheat', 'sesame'],
    ingredients: [i('chicken', '4 thighs'), i('rice', '300 g'), i('soy-sauce', '4 tbsp'), i('honey', '2 tbsp'), i('garlic', '2 cloves'), i('ginger', '1 tsp'), i('broccoli', '1 head'), i('carrot', '1'), i('sesame-seeds', '1 tbsp'), i('cornstarch', '1 tsp')],
    steps: [
      'Cook the rice according to the packet.',
      'Pan-fry the chicken thighs skin-side down for 8 minutes, then turn and cook 5 more.',
      'Mix the soy sauce, honey, garlic, ginger and cornstarch with 3 tbsp water.',
      'Pour the sauce over the chicken and bubble until sticky. Steam the broccoli and carrot.',
      'Slice the chicken and serve over rice with the vegetables and sesame seeds.',
    ],
  },
  {
    id: 'pad-thai', name: 'Pad Thai', cuisine: 'asian', diet: 'pescatarian',
    description: 'Rice noodles with prawns, egg, tofu and peanuts in a tamarind sauce.',
    time: [20, 10], difficulty: 'Medium', servings: 2, allergens: ['shellfish', 'egg', 'soy', 'peanut', 'fish'],
    ingredients: [i('rice-noodles', '200 g'), i('prawns', '200 g'), i('eggs', '2'), i('tofu', '100 g', 'Firm tofu'), i('bean-sprouts', '100 g'), i('spring-onion', '3'), i('garlic', '2 cloves'), i('peanuts', '40 g'), i('lime', '1'), i('fish-sauce', '3 tbsp'), i('tamarind', '2 tbsp'), i('sugar', '1 tbsp'), i('vegetable-oil', '2 tbsp')],
    steps: [
      'Soak the noodles in warm water for 20 minutes and drain.',
      'Mix the tamarind, fish sauce and sugar.',
      'Fry the tofu and garlic until golden, add the prawns and cook until pink.',
      'Push to one side, scramble the eggs, then add the noodles and sauce and toss for 2 minutes.',
      'Add the bean sprouts and spring onion. Serve with crushed peanuts and lime.',
    ],
  },
  {
    id: 'thai-green-curry', name: 'Thai Green Chicken Curry', cuisine: 'asian', diet: 'meat',
    description: 'Fragrant coconut curry with chicken, green beans and Thai basil.',
    time: [10, 20], difficulty: 'Easy', servings: 4, allergens: ['fish'], mayContain: ['shellfish'],
    note: 'Green curry paste often contains shrimp paste, and ingredients vary by brand. Check the label.',
    ingredients: [i('chicken', '500 g'), i('curry-paste', '3 tbsp', 'Green curry paste'), i('coconut-milk', '400 ml'), i('green-beans', '150 g'), i('eggplant', '1 small'), i('basil', '1 handful', 'Thai basil'), i('fish-sauce', '1 tbsp'), i('lime', '1'), i('sugar', '1 tsp'), i('vegetable-oil', '1 tbsp'), o('rice', '300 g', 'Jasmine rice, to serve')],
    steps: [
      'Fry the curry paste in oil for 1 minute until fragrant.',
      'Add half the coconut milk and cook until the oil separates.',
      'Add the sliced chicken and cook for 5 minutes.',
      'Add the remaining coconut milk, eggplant and beans. Simmer for 10 minutes.',
      'Season with fish sauce, sugar and lime. Stir in the basil and serve with rice.',
    ],
  },
  {
    id: 'yaki-udon', name: 'Yaki Udon', cuisine: 'asian', diet: 'vegan',
    description: 'Thick udon noodles stir-fried with mushrooms and cabbage.',
    time: [10, 10], difficulty: 'Easy', servings: 2, allergens: ['wheat', 'soy', 'sesame'],
    ingredients: [i('udon', '400 g'), i('mushrooms', '150 g', 'Shiitake mushrooms'), i('cabbage', '¼ head'), i('carrot', '1'), i('onion', '1'), i('spring-onion', '2'), i('soy-sauce', '3 tbsp'), i('mirin', '1 tbsp'), i('sesame-oil', '1 tsp'), i('vegetable-oil', '1 tbsp')],
    steps: [
      'Loosen the udon in hot water and drain.',
      'Stir-fry the sliced onion and carrot for 2 minutes.',
      'Add the mushrooms and cabbage and cook for 3 minutes.',
      'Add the noodles, soy sauce and mirin and toss for 2 minutes.',
      'Finish with sesame oil and spring onion.',
    ],
  },
  {
    id: 'tofu-cashew-stir-fry', name: 'Tofu, Greens & Cashew Stir-Fry', cuisine: 'asian', diet: 'vegan',
    description: 'Crisp tofu with bok choy, broccoli and toasted cashews.',
    time: [10, 15], difficulty: 'Easy', servings: 2, allergens: ['soy', 'wheat', 'tree-nuts'],
    ingredients: [i('tofu', '300 g', 'Firm tofu'), i('cashews', '50 g'), i('bok-choy', '2 heads'), i('broccoli', '1 small head'), i('garlic', '2 cloves'), i('ginger', '1 tbsp'), i('chilli', '1'), i('soy-sauce', '3 tbsp'), i('cornstarch', '1 tbsp'), i('vegetable-oil', '2 tbsp'), o('rice', '200 g', 'Steamed rice, to serve')],
    steps: [
      'Press the tofu, cube it and toss in cornstarch. Fry until crisp on all sides.',
      'Toast the cashews in a dry pan.',
      'Stir-fry the garlic, ginger and chilli for 30 seconds, then the broccoli for 3 minutes.',
      'Add the bok choy and soy sauce with a splash of water and cook for 2 minutes.',
      'Toss through the tofu and cashews and serve with rice.',
    ],
  },
  {
    id: 'thai-pumpkin-soup', name: 'Thai Pumpkin Soup', cuisine: 'asian', diet: 'vegan',
    description: 'Velvety squash soup with red curry paste and coconut.',
    time: [10, 30], difficulty: 'Easy', servings: 4, allergens: [], mayContain: ['shellfish', 'fish', 'celery'],
    note: 'Many red curry pastes contain shrimp paste. Choose a vegan paste and check the stock label.',
    ingredients: [i('squash', '1 kg', 'Pumpkin or butternut squash'), i('onion', '1'), i('garlic', '2 cloves'), i('ginger', '2 cm'), i('curry-paste', '2 tbsp', 'Vegan red curry paste'), i('coconut-milk', '400 ml'), i('vegetable-stock', '750 ml'), i('lime', '1'), i('coriander', '1 small bunch'), i('vegetable-oil', '1 tbsp')],
    steps: [
      'Soften the onion, garlic and ginger in oil for 5 minutes.',
      'Add the curry paste and cook for 1 minute.',
      'Add the cubed squash and stock and simmer for 20 minutes until tender.',
      'Add most of the coconut milk and blend until smooth.',
      'Season with lime and serve with a swirl of coconut milk and coriander.',
    ],
  },
  {
    id: 'chicken-congee', name: 'Chicken & Ginger Congee', cuisine: 'asian', diet: 'meat',
    description: 'Comforting rice porridge with poached chicken, ginger and garlic.',
    time: [10, 75], difficulty: 'Easy', servings: 4, allergens: ['soy', 'wheat', 'sesame'], mayContain: ['celery'],
    ingredients: [i('rice', '150 g', 'Jasmine rice'), i('chicken', '2 thighs'), i('ginger', '3 cm'), i('garlic', '3 cloves'), i('spring-onion', '3'), i('chicken-stock', '1.5 l'), i('soy-sauce', '1 tbsp'), i('sesame-oil', '1 tsp'), o('chilli', '1', 'Chilli, to serve')],
    steps: [
      'Rinse the rice and put in a pot with the stock, sliced ginger and garlic.',
      'Bring to the boil, add the chicken and simmer gently, partly covered, for 25 minutes.',
      'Remove the chicken, shred it and keep warm.',
      'Keep simmering the rice for 45 minutes more, stirring often, until thick and creamy.',
      'Serve topped with chicken, spring onion, soy sauce, sesame oil and chilli.',
    ],
  },
  {
    id: 'egg-drop-soup', name: 'Egg Drop Soup', cuisine: 'asian', diet: 'vegetarian',
    description: 'A light, silky broth with ribbons of egg and sweetcorn.',
    time: [5, 15], difficulty: 'Easy', servings: 4, allergens: ['egg', 'soy', 'wheat', 'sesame'], mayContain: ['celery'],
    ingredients: [i('eggs', '3'), i('vegetable-stock', '1 l'), i('cornstarch', '2 tbsp'), i('spring-onion', '2'), i('ginger', '1 tsp'), i('soy-sauce', '1 tbsp'), i('sesame-oil', '1 tsp'), o('corn', '100 g')],
    steps: [
      'Bring the stock, ginger, soy sauce and corn to a simmer.',
      'Stir in the cornstarch mixed with 3 tbsp water and simmer until slightly thickened.',
      'Beat the eggs. Stir the soup in one direction and slowly pour in the egg.',
      'Leave for 30 seconds so the ribbons set.',
      'Finish with sesame oil and spring onion.',
    ],
  },
  {
    id: 'beef-broccoli', name: 'Beef & Broccoli Stir-Fry', cuisine: 'asian', diet: 'meat',
    description: 'Tender sliced beef and broccoli in a savoury oyster sauce.',
    time: [15, 10], difficulty: 'Easy', servings: 3, allergens: ['soy', 'wheat', 'shellfish'],
    ingredients: [i('beef', '400 g', 'Flank steak'), i('broccoli', '1 head'), i('garlic', '3 cloves'), i('ginger', '1 tsp'), i('soy-sauce', '3 tbsp'), i('oyster-sauce', '2 tbsp'), i('cornstarch', '1 tbsp'), i('sugar', '1 tsp'), i('vegetable-oil', '2 tbsp'), o('rice', '300 g', 'Steamed rice, to serve')],
    steps: [
      'Slice the beef thinly against the grain and toss with 1 tbsp soy sauce and the cornstarch.',
      'Blanch the broccoli for 1 minute and drain.',
      'Sear the beef in very hot oil in batches. Set aside.',
      'Fry the garlic and ginger, add the broccoli, sauces, sugar and 3 tbsp water.',
      'Return the beef, toss until glossy and serve with rice.',
    ],
  },
  {
    id: 'thai-coconut-broth', name: 'Thai Coconut & Vegetable Broth', cuisine: 'asian', diet: 'vegan',
    description: 'A fragrant coconut broth with noodles, mushrooms and greens.',
    time: [10, 15], difficulty: 'Easy', servings: 2, allergens: ['soy', 'wheat'], mayContain: ['celery'],
    ingredients: [i('coconut-milk', '400 ml'), i('vegetable-stock', '500 ml'), i('rice-noodles', '100 g'), i('bok-choy', '2 heads'), i('mushrooms', '150 g'), i('carrot', '1'), i('spring-onion', '2'), i('ginger', '2 cm'), i('garlic', '2 cloves'), i('lime', '1'), i('chilli', '1'), i('soy-sauce', '2 tbsp'), o('coriander', 'to serve')],
    steps: [
      'Simmer the stock with sliced ginger, garlic and chilli for 5 minutes.',
      'Add the coconut milk, mushrooms and carrot and cook for 5 minutes.',
      'Add the noodles and bok choy and cook for 3 minutes.',
      'Season with soy sauce and lime.',
      'Serve topped with spring onion and coriander.',
    ],
  },

  // ───────────── Mediterranean ─────────────
  {
    id: 'shakshuka', name: 'Shakshuka', cuisine: 'mediterranean', diet: 'vegetarian',
    description: 'Eggs gently poached in a spiced tomato and pepper sauce.',
    time: [10, 25], difficulty: 'Easy', servings: 3, allergens: ['egg', 'milk'],
    ingredients: [i('eggs', '4'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('bell-pepper', '1 red'), i('onion', '1'), i('garlic', '3 cloves'), i('cumin', '1 tsp'), i('paprika', '1 tsp'), i('olive-oil', '2 tbsp'), o('feta', '50 g'), o('parsley', 'to serve'), o('bread', 'to serve', 'Crusty bread')],
    steps: [
      'Soften the sliced onion and pepper in olive oil for 8 minutes.',
      'Add the garlic and spices and cook for 1 minute.',
      'Add the tomatoes, season and simmer for 10 minutes until thick.',
      'Make 4 wells, crack in the eggs, cover and cook for 6–8 minutes.',
      'Top with feta and parsley and serve with bread.',
    ],
  },
  {
    id: 'falafel', name: 'Falafel with Tahini Sauce', cuisine: 'mediterranean', diet: 'vegan',
    description: 'Crisp herby chickpea fritters with a lemony tahini dip.',
    time: [20, 15], difficulty: 'Medium', servings: 4, allergens: ['sesame', 'wheat'],
    ingredients: [i('chickpeas', '250 g', 'Dried chickpeas, soaked overnight'), i('onion', '1 small'), i('garlic', '3 cloves'), i('parsley', '1 bunch'), i('coriander', '1 bunch'), i('flour', '2 tbsp'), i('tahini', '4 tbsp'), i('lemon', '1'), i('cumin', '2 tsp'), i('vegetable-oil', 'for frying'), o('bread', '4', 'Pitta bread')],
    steps: [
      'Drain the soaked chickpeas well. Do not use canned chickpeas.',
      'Pulse with the onion, garlic, herbs, cumin and salt until finely chopped. Stir in the flour.',
      'Shape into 16 small patties and chill for 15 minutes.',
      'Shallow-fry for 3–4 minutes per side until deep golden.',
      'Whisk the tahini with lemon juice and water until smooth. Serve with pitta.',
    ],
  },
  {
    id: 'chicken-couscous', name: 'Moroccan Chicken Couscous', cuisine: 'mediterranean', diet: 'meat',
    description: 'Spiced chicken and vegetables with fluffy couscous.',
    time: [15, 35], difficulty: 'Easy', servings: 4, allergens: ['wheat'], mayContain: ['celery'],
    ingredients: [i('chicken', '4 thighs'), i('couscous', '250 g'), i('onion', '1'), i('carrot', '2'), i('zucchini', '1'), i('chickpeas', '400 g'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('garlic', '2 cloves'), i('chicken-stock', '500 ml'), i('lemon', '1'), i('parsley', 'to serve'), i('spice-mix', '2 tsp', 'Ras el hanout'), i('olive-oil', '2 tbsp')],
    steps: [
      'Brown the seasoned chicken thighs in oil and set aside.',
      'Soften the onion, carrot and garlic, add the spice mix and cook for 1 minute.',
      'Add the tomatoes, chickpeas, zucchini, half the stock and the chicken. Simmer for 25 minutes.',
      'Pour the remaining hot stock over the couscous, cover for 5 minutes and fluff.',
      'Serve the stew over couscous with lemon and parsley.',
    ],
  },
  {
    id: 'gigantes-plaki', name: 'Gigantes Plaki', cuisine: 'mediterranean', diet: 'vegan',
    description: 'Greek baked butter beans in a rich tomato and dill sauce.',
    time: [15, 60], difficulty: 'Easy', servings: 4, allergens: ['celery'],
    ingredients: [i('butter-beans', '800 g'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('onion', '1'), i('garlic', '3 cloves'), i('carrot', '1'), i('celery', '1 stalk'), i('dill', '1 small bunch'), i('oregano', '1 tsp'), i('olive-oil', '5 tbsp')],
    steps: [
      'Heat the oven to 180 °C.',
      'Soften the onion, carrot and celery in olive oil for 10 minutes. Add the garlic.',
      'Add the tomatoes, oregano and 150 ml water. Simmer for 10 minutes.',
      'Stir in the beans and most of the dill and transfer to a baking dish.',
      'Bake for 40 minutes until thick. Finish with dill and olive oil.',
    ],
  },
  {
    id: 'moussaka', name: 'Moussaka', cuisine: 'mediterranean', diet: 'meat',
    description: 'Layers of eggplant, potato and spiced lamb under a golden béchamel.',
    time: [40, 75], difficulty: 'Hard', servings: 6, allergens: ['milk', 'egg', 'wheat'],
    ingredients: [i('ground-lamb', '500 g'), i('eggplant', '3'), i('potato', '2'), i('onion', '1'), i('garlic', '2 cloves'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('milk', '500 ml'), i('butter', '50 g'), i('flour', '50 g'), i('eggs', '1'), i('parmesan', '50 g'), i('cinnamon', '1 tsp'), i('olive-oil', '4 tbsp')],
    steps: [
      'Slice the eggplant and potato, brush with oil and roast at 200 °C for 25 minutes.',
      'Brown the lamb with the onion and garlic, add the tomatoes and cinnamon and simmer for 20 minutes.',
      'Make a béchamel with the butter, flour and milk. Off the heat, beat in the egg and half the cheese.',
      'Layer potato, eggplant and lamb in a dish, then spread over the béchamel and remaining cheese.',
      'Bake at 180 °C for 45 minutes. Rest for 15 minutes before cutting.',
    ],
  },
  {
    id: 'chicken-chorizo-rice', name: 'Chicken & Chorizo Rice Pot', cuisine: 'mediterranean', diet: 'meat',
    description: 'A one-pot Spanish rice with chicken, smoky chorizo and tomato.',
    time: [10, 40], difficulty: 'Easy', servings: 4, allergens: [], mayContain: ['celery', 'milk', 'soy'],
    note: 'Chorizo ingredients vary by brand; some contain milk or soy. Check the label.',
    ingredients: [i('chicken', '4 thighs'), i('chorizo', '100 g'), i('rice', '250 g', 'Paella or long-grain rice'), i('onion', '1'), i('garlic', '3 cloves'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('chicken-stock', '750 ml'), i('paprika', '1 tsp'), i('olive-oil', '1 tbsp'), o('lemon', '1', 'Lemon wedges')],
    steps: [
      'Brown the chicken thighs in oil and set aside.',
      'Fry the sliced chorizo until it releases its oil. Add the onion and garlic and soften.',
      'Stir in the rice and paprika, then the tomatoes and stock.',
      'Return the chicken, cover and simmer gently for 25 minutes until the rice is tender.',
      'Rest for 5 minutes and serve with lemon.',
    ],
  },
  {
    id: 'hummus', name: 'Classic Hummus', cuisine: 'mediterranean', diet: 'vegan',
    description: 'Smooth chickpea and tahini dip with lemon and garlic.',
    time: [10, 0], difficulty: 'Easy', servings: 6, allergens: ['sesame'],
    ingredients: [i('chickpeas', '400 g'), i('tahini', '4 tbsp'), i('lemon', '1'), i('garlic', '1 clove'), i('olive-oil', '3 tbsp'), i('cumin', '½ tsp'), i('paprika', 'to serve'), o('bread', 'to serve', 'Warm pitta')],
    steps: [
      'Drain the chickpeas, keeping the liquid.',
      'Blend the tahini and lemon juice for 1 minute until pale.',
      'Add the chickpeas, garlic, cumin and salt and blend, adding liquid until very smooth.',
      'Spread in a bowl, drizzle with olive oil and dust with paprika.',
    ],
  },
  {
    id: 'spanish-tortilla', name: 'Spanish Tortilla', cuisine: 'mediterranean', diet: 'vegetarian',
    description: 'A thick potato and onion omelette, golden outside and soft within.',
    time: [10, 35], difficulty: 'Medium', servings: 4, allergens: ['egg'],
    ingredients: [i('potato', '600 g'), i('eggs', '6'), i('onion', '1'), i('olive-oil', '200 ml'), i('salt', 'to taste')],
    steps: [
      'Slice the potatoes and onion thinly and cook gently in the olive oil for 20 minutes until soft.',
      'Drain, keeping the oil. Mix the potatoes with the beaten eggs and salt and rest for 5 minutes.',
      'Heat 2 tbsp of the oil in a small pan and pour in the mixture.',
      'Cook over low heat for 6 minutes, then flip using a plate and cook 3 minutes more.',
      'Serve warm or at room temperature.',
    ],
  },
  {
    id: 'greek-chicken-quinoa-salad', name: 'Greek Chicken & Quinoa Salad', cuisine: 'mediterranean', diet: 'meat',
    description: 'Grilled lemon chicken with quinoa, cucumber, olives and feta.',
    time: [15, 20], difficulty: 'Easy', servings: 4, allergens: ['milk'],
    ingredients: [i('chicken', '2 breasts'), i('quinoa', '150 g'), i('cucumber', '1'), i('tomato', '200 g', 'Cherry tomatoes'), i('onion', '½', 'Red onion'), i('olives', '60 g'), i('feta', '100 g'), i('lemon', '1'), i('garlic', '1 clove'), i('oregano', '1 tsp'), i('olive-oil', '4 tbsp')],
    steps: [
      'Cook the quinoa and leave to cool.',
      'Rub the chicken with oil, garlic, oregano and lemon zest. Grill for 6 minutes per side.',
      'Chop the cucumber, tomatoes and onion.',
      'Whisk the lemon juice with olive oil and season.',
      'Toss everything with the olives, top with sliced chicken and crumbled feta.',
    ],
  },
  {
    id: 'ratatouille', name: 'Ratatouille', cuisine: 'mediterranean', diet: 'vegan',
    description: 'Provençal stew of eggplant, zucchini, peppers and tomato.',
    time: [20, 45], difficulty: 'Easy', servings: 4, allergens: [],
    ingredients: [i('eggplant', '1'), i('zucchini', '2'), i('bell-pepper', '2'), i('onion', '1'), i('tomato', '4'), i('garlic', '3 cloves'), i('basil', '1 handful'), i('thyme', '1 tsp'), i('olive-oil', '4 tbsp')],
    steps: [
      'Cut all the vegetables into 2 cm pieces.',
      'Fry the eggplant in oil until golden and set aside. Repeat with the zucchini.',
      'Soften the onion and peppers, add the garlic and thyme.',
      'Add the tomatoes and return the eggplant and zucchini. Simmer gently for 30 minutes.',
      'Season and finish with torn basil.',
    ],
  },

  // ───────────── Mexican ─────────────
  {
    id: 'chicken-enchilada-casserole', name: 'Chicken Enchilada Bake', cuisine: 'mexican', diet: 'meat',
    description: 'Layered tortillas, chicken, black beans and cheese in a spiced tomato sauce.',
    time: [20, 30], difficulty: 'Medium', servings: 6, allergens: ['wheat', 'milk'],
    ingredients: [i('chicken', '500 g', 'Cooked shredded chicken'), i('tortillas', '6'), i('cheddar', '150 g', 'Cheddar or Monterey Jack'), i('tomato', '400 g', 'Canned chopped tomatoes'), i('black-beans', '400 g'), i('onion', '1'), i('garlic', '2 cloves'), i('chilli', '1', 'Jalapeño'), i('cumin', '1 tsp'), i('chilli-powder', '1 tsp'), o('sour-cream', 'to serve'), o('coriander', 'to serve')],
    steps: [
      'Heat the oven to 190 °C. Soften the onion, garlic and jalapeño, add the spices and tomatoes, and simmer for 10 minutes.',
      'Mix half the sauce with the chicken and beans.',
      'Layer tortillas, chicken mixture and cheese in a dish, three layers deep.',
      'Pour over the remaining sauce and top with cheese.',
      'Bake for 25–30 minutes. Serve with sour cream and coriander.',
    ],
  },
  {
    id: 'chickpea-fajitas', name: 'Chickpea Fajitas', cuisine: 'mexican', diet: 'vegan',
    description: 'Smoky roasted chickpeas and peppers in warm tortillas with avocado.',
    time: [10, 15], difficulty: 'Easy', servings: 4, allergens: ['wheat'], mayContain: ['milk'],
    note: 'Some flour tortillas contain milk or lard. Check the label for vegan and allergen information.',
    ingredients: [i('chickpeas', '400 g'), i('bell-pepper', '2'), i('onion', '1', 'Red onion'), i('tortillas', '8'), i('lime', '1'), i('avocado', '1'), i('garlic', '1 clove'), i('coriander', '1 small bunch'), i('paprika', '1 tsp'), i('cumin', '1 tsp'), i('olive-oil', '2 tbsp')],
    steps: [
      'Fry the sliced peppers and onion in oil over high heat for 6 minutes.',
      'Add the drained chickpeas, garlic and spices and cook for 5 minutes until crisp at the edges.',
      'Mash the avocado with lime juice and salt.',
      'Warm the tortillas.',
      'Fill with the chickpea mixture, avocado and coriander.',
    ],
  },
  {
    id: 'stuffed-peppers', name: 'Quinoa & Black Bean Stuffed Peppers', cuisine: 'mexican', diet: 'vegetarian',
    description: 'Roasted peppers filled with spiced quinoa, beans, corn and cheese.',
    time: [15, 35], difficulty: 'Easy', servings: 4, allergens: ['milk'],
    ingredients: [i('bell-pepper', '4'), i('quinoa', '100 g'), i('black-beans', '400 g'), i('corn', '150 g'), i('tomato', '200 g', 'Canned chopped tomatoes'), i('onion', '1'), i('garlic', '2 cloves'), i('cheddar', '80 g'), i('cumin', '1 tsp'), o('coriander', 'to serve')],
    steps: [
      'Heat the oven to 190 °C. Halve the peppers and remove the seeds.',
      'Cook the quinoa. Soften the onion and garlic with the cumin.',
      'Mix the quinoa, onion, beans, corn and tomatoes and season.',
      'Fill the peppers, top with cheese and cover with foil.',
      'Bake for 25 minutes, uncover and bake 10 minutes more.',
    ],
  },
  {
    id: 'fish-tacos', name: 'Cajun Fish Tacos', cuisine: 'mexican', diet: 'pescatarian',
    description: 'Spiced white fish with crunchy slaw and lime mayo in soft tortillas.',
    time: [15, 10], difficulty: 'Easy', servings: 4, allergens: ['fish', 'egg', 'wheat'], mayContain: ['mustard', 'celery'],
    ingredients: [i('white-fish', '400 g'), i('tortillas', '8', 'Small tortillas'), i('cabbage', '¼', 'Red cabbage'), i('lime', '2'), i('mayonnaise', '3 tbsp'), i('avocado', '1'), i('coriander', '1 small bunch'), i('chilli', '1'), i('spice-mix', '2 tsp', 'Cajun seasoning'), i('vegetable-oil', '1 tbsp')],
    steps: [
      'Rub the fish with the Cajun seasoning and oil.',
      'Shred the cabbage and toss with half the lime juice and salt.',
      'Mix the mayonnaise with the remaining lime juice.',
      'Pan-fry the fish for 3 minutes per side and flake.',
      'Fill warm tortillas with slaw, fish, avocado, lime mayo, chilli and coriander.',
    ],
  },
  {
    id: 'vegetarian-chilli', name: 'Three-Bean Vegetable Chilli', cuisine: 'mexican', diet: 'vegan',
    description: 'A smoky, hearty bean chilli that is even better the next day.',
    time: [15, 40], difficulty: 'Easy', servings: 4, allergens: [],
    ingredients: [i('kidney-beans', '400 g'), i('black-beans', '400 g'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('onion', '1'), i('bell-pepper', '1'), i('carrot', '1'), i('garlic', '3 cloves'), i('chilli', '1'), i('cumin', '2 tsp'), i('chilli-powder', '1 tsp'), i('olive-oil', '2 tbsp'), o('rice', '300 g', 'Rice, to serve')],
    steps: [
      'Soften the chopped onion, carrot and pepper in oil for 10 minutes.',
      'Add the garlic, chilli and spices and cook for 1 minute.',
      'Add the tomatoes and beans and simmer for 30 minutes.',
      'Season and adjust the heat.',
      'Serve with rice.',
    ],
  },
  {
    id: 'beef-chilli', name: 'Slow-Braised Beef Chilli', cuisine: 'mexican', diet: 'meat',
    description: 'Chunks of beef braised until tender with beans, chilli and a little chocolate.',
    time: [20, 180], difficulty: 'Medium', servings: 6, allergens: [], mayContain: ['milk', 'soy', 'celery'],
    note: 'Dark chocolate and stock may contain milk, soy or celery depending on the brand.',
    ingredients: [i('beef', '1 kg', 'Beef chuck'), i('kidney-beans', '400 g'), i('tomato', '800 g', 'Canned chopped tomatoes'), i('onion', '2'), i('garlic', '4 cloves'), i('chilli', '2'), i('beef-stock', '500 ml'), i('tomato-paste', '2 tbsp'), i('cumin', '2 tsp'), i('vegetable-oil', '2 tbsp'), o('dark-chocolate', '20 g'), o('rice', '400 g', 'Rice, to serve')],
    steps: [
      'Heat the oven to 160 °C. Brown the cubed beef in batches and set aside.',
      'Soften the onions, garlic and chilli, add the cumin and tomato paste.',
      'Add the tomatoes, stock and beef, bring to a simmer, cover and braise for 2½ hours.',
      'Stir in the beans and chocolate and cook uncovered for 20 minutes.',
      'Serve with rice.',
    ],
  },
  {
    id: 'rice-and-beans', name: 'Mexican Rice & Black Beans', cuisine: 'mexican', diet: 'vegan',
    description: 'Tomato-simmered rice with black beans, jalapeño and lime.',
    time: [10, 30], difficulty: 'Easy', servings: 4, allergens: [], mayContain: ['celery'],
    ingredients: [i('rice', '250 g', 'Long-grain rice'), i('black-beans', '400 g'), i('tomato', '2'), i('onion', '1'), i('garlic', '2 cloves'), i('vegetable-stock', '500 ml'), i('chilli', '1', 'Jalapeño'), i('lime', '1'), i('coriander', '1 small bunch'), i('cumin', '1 tsp'), i('vegetable-oil', '2 tbsp')],
    steps: [
      'Blend the tomatoes, half the onion and the garlic until smooth.',
      'Fry the rice in oil until lightly golden.',
      'Add the tomato mixture, stock, cumin and jalapeño. Cover and simmer for 18 minutes.',
      'Stir in the beans and rest for 5 minutes.',
      'Finish with lime juice and coriander.',
    ],
  },
  {
    id: 'chicken-tacos', name: 'Baked Chicken Tacos', cuisine: 'mexican', diet: 'meat',
    description: 'Crisp baked taco shells filled with seasoned chicken and melted cheese.',
    time: [15, 25], difficulty: 'Easy', servings: 4, allergens: ['wheat', 'milk'], mayContain: ['celery'],
    ingredients: [i('chicken', '500 g'), i('tortillas', '8', 'Taco shells'), i('tomato', '2'), i('onion', '1'), i('cheddar', '100 g'), i('lettuce', '½'), i('lime', '1'), i('garlic', '1 clove'), i('spice-mix', '2 tbsp', 'Taco seasoning'), i('vegetable-oil', '1 tbsp'), o('sour-cream', 'to serve')],
    steps: [
      'Heat the oven to 200 °C.',
      'Cook the diced chicken with the onion, garlic and taco seasoning for 8 minutes.',
      'Stand the taco shells in a dish, fill with chicken and top with cheese.',
      'Bake for 10 minutes until the cheese melts.',
      'Top with lettuce, tomato, lime and sour cream.',
    ],
  },
]

export const RECIPES: Recipe[] = DEFS.map(make)
export const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]))

export const CUISINES: { id: Exclude<Recipe['cuisine'], never> | 'any'; label: string; image?: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'italian', label: 'Italian', image: img('margherita-pizza') },
  { id: 'asian', label: 'Asian', image: img('pad-thai') },
  { id: 'mediterranean', label: 'Mediterranean', image: img('shakshuka') },
  { id: 'mexican', label: 'Mexican', image: img('fish-tacos') },
]
