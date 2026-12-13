import type { AllergenId, AnimalSource, IngredientInfo } from '../lib/types'

interface Opts {
  /** Aliases people type (plurals are handled automatically). */
  a?: string[]
  al?: AllergenId[]
  may?: AllergenId[]
  animal?: AnimalSource
  pantry?: boolean
}

const I = (id: string, name: string, o: Opts = {}): IngredientInfo => ({
  id,
  name,
  aliases: o.a ?? [],
  allergens: o.al ?? [],
  mayContain: o.may ?? [],
  animal: o.animal,
  pantry: o.pantry ?? false,
})

export const INGREDIENTS: IngredientInfo[] = [
  // Meat, fish and shellfish
  I('chicken', 'Chicken', { a: ['chicken breast', 'chicken breasts', 'chicken thigh', 'chicken thighs', 'chicken fillet'], animal: 'meat' }),
  I('beef', 'Beef', { a: ['steak', 'beef steak', 'flank steak', 'beef chuck', 'stewing beef'], animal: 'meat' }),
  I('minced-beef', 'Ground beef', { a: ['minced beef', 'beef mince', 'mince', 'ground meat'], animal: 'meat' }),
  I('ground-pork', 'Ground pork', { a: ['pork mince', 'minced pork', 'pork'], animal: 'meat' }),
  I('ground-lamb', 'Ground lamb', { a: ['lamb mince', 'minced lamb', 'lamb'], animal: 'meat' }),
  I('bacon', 'Bacon', { a: ['pancetta', 'guanciale', 'lardons'], animal: 'meat' }),
  I('chorizo', 'Chorizo', { animal: 'meat', may: ['milk', 'soy'] }),
  I('salmon', 'Salmon', { a: ['salmon fillet', 'salmon fillets'], al: ['fish'], animal: 'fish' }),
  I('white-fish', 'White fish', { a: ['fish', 'cod', 'haddock', 'tilapia', 'hake', 'pollock', 'sea bass'], al: ['fish'], animal: 'fish' }),
  I('prawns', 'Prawns', { a: ['prawn', 'shrimp', 'shrimps', 'king prawns'], al: ['shellfish'], animal: 'shellfish' }),

  // Eggs and dairy
  I('eggs', 'Eggs', { a: ['egg', 'egg yolk', 'egg yolks'], al: ['egg'], animal: 'egg' }),
  I('milk', 'Milk', { a: ['whole milk', 'cow milk', "cow's milk"], al: ['milk'], animal: 'dairy' }),
  I('butter', 'Butter', { al: ['milk'], animal: 'dairy' }),
  I('cream', 'Cream', { a: ['heavy cream', 'double cream', 'single cream', 'whipping cream'], al: ['milk'], animal: 'dairy' }),
  I('sour-cream', 'Sour cream', { a: ['creme fraiche'], al: ['milk'], animal: 'dairy' }),
  I('yogurt', 'Yogurt', { a: ['yoghurt', 'greek yogurt', 'natural yogurt'], al: ['milk'], animal: 'dairy' }),
  I('parmesan', 'Parmesan', { a: ['parmigiano', 'parmigiano reggiano', 'pecorino', 'hard cheese'], al: ['milk'], animal: 'dairy' }),
  I('mozzarella', 'Mozzarella', { al: ['milk'], animal: 'dairy' }),
  I('ricotta', 'Ricotta', { al: ['milk'], animal: 'dairy' }),
  I('feta', 'Feta', { al: ['milk'], animal: 'dairy' }),
  I('cheddar', 'Cheddar', { a: ['cheese', 'grated cheese', 'monterey jack', 'cheddar cheese'], al: ['milk'], animal: 'dairy' }),
  I('honey', 'Honey', { animal: 'honey' }),
  I('mayonnaise', 'Mayonnaise', { a: ['mayo'], al: ['egg'], animal: 'egg', may: ['mustard'] }),

  // Grains, pasta, bread
  I('rice', 'Rice', { a: ['white rice', 'jasmine rice', 'basmati rice', 'long grain rice', 'arborio rice', 'risotto rice', 'paella rice', 'cooked rice', 'brown rice'] }),
  I('pasta', 'Pasta', { a: ['spaghetti', 'penne', 'linguine', 'fettuccine', 'rigatoni', 'macaroni', 'fusilli', 'lasagne sheets', 'lasagna sheets', 'cannelloni', 'tagliatelle'], al: ['wheat'] }),
  I('udon', 'Udon noodles', { a: ['udon', 'udon noodle'], al: ['wheat'] }),
  I('rice-noodles', 'Rice noodles', { a: ['rice noodle', 'vermicelli', 'rice vermicelli', 'pad thai noodles'] }),
  I('flour', 'Flour', { a: ['plain flour', 'all-purpose flour', 'all purpose flour', 'bread flour', 'strong flour', 'wheat flour'], al: ['wheat'] }),
  I('bread', 'Bread', { a: ['sourdough', 'pitta', 'pita', 'pita bread', 'pitta bread', 'baguette', 'flatbread', 'crusty bread'], al: ['wheat'], may: ['milk', 'sesame'] }),
  I('tortillas', 'Tortillas', { a: ['tortilla', 'flour tortillas', 'corn tortillas', 'taco shells', 'wraps'], al: ['wheat'], may: ['milk'] }),
  I('couscous', 'Couscous', { al: ['wheat'] }),
  I('quinoa', 'Quinoa'),
  I('yeast', 'Yeast', { a: ['dried yeast', 'instant yeast'], pantry: true }),

  // Legumes, tofu, nuts, seeds
  I('chickpeas', 'Chickpeas', { a: ['chickpea', 'garbanzo', 'garbanzo beans'] }),
  I('black-beans', 'Black beans', { a: ['black bean'] }),
  I('kidney-beans', 'Kidney beans', { a: ['kidney bean', 'red kidney beans'] }),
  I('white-beans', 'Cannellini beans', { a: ['cannellini', 'white beans', 'haricot beans', 'navy beans'] }),
  I('butter-beans', 'Butter beans', { a: ['giant beans', 'gigantes', 'lima beans'] }),
  I('tofu', 'Tofu', { a: ['firm tofu', 'silken tofu', 'bean curd'], al: ['soy'] }),
  I('peanuts', 'Peanuts', { a: ['peanut', 'roasted peanuts'], al: ['peanut'] }),
  I('cashews', 'Cashews', { a: ['cashew', 'cashew nuts'], al: ['tree-nuts'] }),
  I('sesame-seeds', 'Sesame seeds', { a: ['sesame'], al: ['sesame'] }),
  I('tahini', 'Tahini', { a: ['sesame paste'], al: ['sesame'] }),

  // Vegetables and fruit
  I('tomato', 'Tomato', { a: ['tomatoes', 'cherry tomatoes', 'canned tomatoes', 'chopped tomatoes', 'tinned tomatoes', 'passata', 'plum tomatoes'] }),
  I('tomato-paste', 'Tomato paste', { a: ['tomato puree', 'tomato purée'], pantry: true }),
  I('spinach', 'Spinach', { a: ['baby spinach'] }),
  I('onion', 'Onion', { a: ['onions', 'red onion', 'yellow onion', 'white onion', 'brown onion', 'shallot', 'shallots'] }),
  I('spring-onion', 'Spring onion', { a: ['spring onions', 'scallion', 'scallions', 'green onion', 'green onions'] }),
  I('garlic', 'Garlic', { a: ['garlic clove', 'garlic cloves'] }),
  I('ginger', 'Ginger', { a: ['fresh ginger', 'ginger root'] }),
  I('carrot', 'Carrot', { a: ['carrots'] }),
  I('celery', 'Celery', { a: ['celery stalk', 'celery stick'], al: ['celery'] }),
  I('bell-pepper', 'Bell pepper', { a: ['bell peppers', 'peppers', 'red pepper', 'green pepper', 'yellow pepper', 'capsicum', 'sweet pepper'] }),
  I('chilli', 'Chilli', { a: ['chili', 'chile', 'chillies', 'chilies', 'red chilli', 'green chilli', 'jalapeno', 'jalapeño', 'dried chilli'] }),
  I('zucchini', 'Zucchini', { a: ['courgette', 'courgettes'] }),
  I('eggplant', 'Eggplant', { a: ['aubergine', 'aubergines'] }),
  I('mushrooms', 'Mushrooms', { a: ['mushroom', 'shiitake', 'chestnut mushrooms', 'button mushrooms'] }),
  I('broccoli', 'Broccoli', { a: ['tenderstem broccoli'] }),
  I('potato', 'Potato', { a: ['potatoes', 'waxy potatoes'] }),
  I('squash', 'Butternut squash', { a: ['butternut', 'pumpkin', 'squash'] }),
  I('cabbage', 'Cabbage', { a: ['red cabbage', 'white cabbage', 'napa cabbage', 'savoy cabbage'] }),
  I('kale', 'Kale', { a: ['cavolo nero', 'black kale'] }),
  I('bok-choy', 'Bok choy', { a: ['pak choi', 'pak choy', 'bok choi'] }),
  I('cucumber', 'Cucumber'),
  I('lettuce', 'Lettuce', { a: ['romaine', 'iceberg lettuce', 'salad leaves'] }),
  I('avocado', 'Avocado', { a: ['avocados'] }),
  I('corn', 'Sweetcorn', { a: ['corn', 'sweet corn', 'corn kernels'] }),
  I('peas', 'Peas', { a: ['pea', 'frozen peas', 'green peas'] }),
  I('green-beans', 'Green beans', { a: ['green bean', 'string beans', 'long beans'] }),
  I('bean-sprouts', 'Bean sprouts', { a: ['beansprouts'] }),
  I('olives', 'Olives', { a: ['olive', 'kalamata olives', 'black olives'] }),
  I('lemon', 'Lemon', { a: ['lemons', 'lemon juice'] }),
  I('lime', 'Lime', { a: ['limes', 'lime juice'] }),

  // Herbs
  I('basil', 'Basil', { a: ['thai basil', 'fresh basil'] }),
  I('parsley', 'Parsley', { a: ['flat-leaf parsley'] }),
  I('coriander', 'Coriander', { a: ['cilantro', 'fresh coriander'] }),
  I('dill', 'Dill'),
  I('sage', 'Sage'),

  // Sauces, stocks, condiments
  I('soy-sauce', 'Soy sauce', { a: ['soya sauce', 'light soy sauce', 'dark soy sauce'], al: ['soy', 'wheat'], pantry: true }),
  I('fish-sauce', 'Fish sauce', { al: ['fish'], animal: 'fish', pantry: true }),
  I('oyster-sauce', 'Oyster sauce', { al: ['shellfish'], animal: 'shellfish', may: ['wheat', 'soy'], pantry: true }),
  I('curry-paste', 'Thai curry paste', { a: ['curry paste', 'green curry paste', 'red curry paste'], may: ['shellfish', 'fish'] }),
  I('chilli-bean-paste', 'Chilli bean paste', { a: ['doubanjiang', 'broad bean paste'], al: ['soy'], may: ['wheat'] }),
  I('tamarind', 'Tamarind paste', { a: ['tamarind'] }),
  I('coconut-milk', 'Coconut milk', { a: ['coconut cream'] }),
  I('plant-milk', 'Plant milk', { a: ['oat milk', 'soy milk', 'almond milk', 'soya milk'], may: ['soy', 'tree-nuts', 'wheat'] }),
  I('vegetable-stock', 'Vegetable stock', { a: ['veg stock', 'vegetable broth', 'stock'], may: ['celery'], pantry: true }),
  I('chicken-stock', 'Chicken stock', { a: ['chicken broth'], animal: 'meat', may: ['celery'], pantry: true }),
  I('beef-stock', 'Beef stock', { a: ['beef broth'], animal: 'meat', may: ['celery'], pantry: true }),
  I('sesame-oil', 'Sesame oil', { a: ['toasted sesame oil'], al: ['sesame'], pantry: true }),
  I('rice-vinegar', 'Rice vinegar', { a: ['rice wine vinegar'], pantry: true }),
  I('mirin', 'Mirin', { pantry: true }),
  I('cornstarch', 'Cornstarch', { a: ['cornflour', 'corn starch'], pantry: true }),
  I('dark-chocolate', 'Dark chocolate', { a: ['chocolate'], may: ['milk', 'soy'] }),
  I('sugar', 'Sugar', { a: ['brown sugar', 'caster sugar', 'palm sugar'], pantry: true }),

  // Pantry staples: shown in recipes, not counted for matching.
  // (Sauces, stocks and thickeners above are also marked pantry.)
  I('salt', 'Salt', { pantry: true }),
  I('black-pepper', 'Black pepper', { a: ['pepper', 'ground pepper'], pantry: true }),
  I('olive-oil', 'Olive oil', { a: ['extra virgin olive oil'], pantry: true }),
  I('vegetable-oil', 'Vegetable oil', { a: ['oil', 'sunflower oil', 'canola oil', 'neutral oil'], pantry: true }),
  I('water', 'Water', { pantry: true }),
  I('cumin', 'Ground cumin', { a: ['cumin'], pantry: true }),
  I('paprika', 'Paprika', { a: ['smoked paprika'], pantry: true }),
  I('chilli-powder', 'Chilli powder', { a: ['chili powder', 'chilli flakes', 'chili flakes'], pantry: true }),
  I('oregano', 'Dried oregano', { a: ['oregano'], pantry: true }),
  I('thyme', 'Thyme', { a: ['dried thyme'], pantry: true }),
  I('cinnamon', 'Ground cinnamon', { a: ['cinnamon'], pantry: true }),
  I('nutmeg', 'Nutmeg', { pantry: true }),
  I('spice-mix', 'Spice mix', { a: ['ras el hanout', 'cajun seasoning', 'taco seasoning'], pantry: true, may: ['celery', 'mustard'] }),
]

export const INGREDIENT_BY_ID = new Map(INGREDIENTS.map((i) => [i.id, i]))

/** Quick picks on the "Your products" screen. */
export const SUGGESTED_INGREDIENTS = [
  'Tomato', 'Spinach', 'Rice', 'Chicken', 'Onion', 'Garlic', 'Pasta', 'Eggs',
  'Potato', 'Bell pepper', 'Chickpeas', 'Mushrooms', 'Tofu', 'Cheddar', 'Black beans', 'Lemon',
]
