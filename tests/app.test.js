const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const appFiles = ['app.js', 'www/app.js'];

function createApp(file) {
    const storedValues = new Map();
    const context = {
        document: { addEventListener() {} },
        Date,
        window: { dispatchEvent() {} },
        CustomEvent: function CustomEvent(type, options) {
            this.type = type;
            this.detail = options.detail;
        },
        alert() {},
        confirm() { return true; },
        localStorage: {
            getItem(key) {
                return storedValues.has(key) ? storedValues.get(key) : null;
            },
            setItem(key, value) {
                storedValues.set(key, String(value));
            }
        }
    };
    vm.createContext(context);
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(`${source}\nglobalThis.AppForTest = ShoppingListApp;`, context);

    return {
        app: Object.create(context.AppForTest.prototype),
        context,
        storedValues
    };
}

for (const file of appFiles) {
    test(`${file}: recherche tolérante aux fautes, à la casse et aux accents`, () => {
        const { app } = createApp(file);
        app.categories = app.getDefaultCategories();

        const results = query => Array.from(app.getFuzzyProductMatches(query), match => match.product.name);
        assert(results('tomatte').includes('Tomates'));
        assert.equal(results('pomme de terre')[0], 'Pommes de terre');
        assert.equal(results('chocolt')[0], 'Chocolat');
        assert(results('creme fraiche').includes(
            app.categories.flatMap(category => category.products)
                .find(product => app.normalizeProductName(product.name) === 'creme fraiche').name
        ));
        assert.deepEqual(results('   '), []);
    });

    test(`${file}: les notifications exposent un retour accessible non bloquant`, () => {
        const { app, context } = createApp(file);
        const attributes = new Map();
        const classes = new Set();
        let toast;
        context.document.createElement = () => ({
            classList: {
                add(name) { classes.add(name); },
                remove(name) { classes.delete(name); },
                contains(name) { return classes.has(name); }
            },
            setAttribute(name, value) { attributes.set(name, value); }
        });
        context.document.getElementById = id => id === 'appToast' ? toast : null;
        context.document.body = { appendChild(element) { toast = element; } };
        context.window.clearTimeout = () => {};
        context.window.requestAnimationFrame = callback => callback();
        context.window.setTimeout = () => 1;

        app.showToast('Produit ajouté', 'success');

        assert.equal(toast.textContent, 'Produit ajouté');
        assert.equal(toast.className, 'app-toast app-toast--success');
        assert.equal(attributes.get('role'), 'status');
        assert.equal(attributes.get('aria-live'), 'polite');
        assert.equal(attributes.get('aria-hidden'), 'false');
        assert(classes.has('is-visible'));

        app.showToast('Doublon détecté');
        assert.equal(toast.textContent, 'Doublon détecté');
        assert.equal(toast.className, 'app-toast app-toast--error');
        assert.equal(attributes.get('role'), 'alert');
        assert.equal(attributes.get('aria-live'), 'assertive');
    });

    test(`${file}: l’ordre déplacé est conservé au chargement`, () => {
        const { app } = createApp(file);
        app.categories = app.getDefaultCategories();
        const savedOrder = app.mergeSavedCategories([app.categories[2], app.categories[0], app.categories[1]]);
        app.categories = savedOrder;

        assert.equal(savedOrder[0].id, 'viandes-poissons');
        assert.equal(savedOrder[1].id, 'santé');
        assert.equal(savedOrder[2].id, 'fruits-legumes');
        app.shoppingList = Object.fromEntries(savedOrder.map((category, index) => [
            `item-${index}`,
            { quantity: 1, category: category.name }
        ]));
        assert.deepEqual(
            Array.from(app.getShoppingListGroups(), group => group.category),
            Array.from(savedOrder, category => category.name)
        );

        app.categories = app.getDefaultCategories();
        app.currentCategory = 2;
        app.saveData = () => {};
        app.renderCategories = () => {};
        app.renderProductsCategorySelect = () => {};
        app.renderProducts = () => {};
        app.renderShoppingList = () => {};
        app.moveCategory(1, -1);

        assert.equal(app.categories[0].id, 'fruits-legumes');
        assert.equal(app.currentCategory, 2);
    });

    test(`${file}: l’ordre des ingrédients est sauvegardé et les bornes sont respectées`, () => {
        const { app, context, storedValues } = createApp(file);
        app.categories = app.getDefaultCategories();
        const products = app.categories[0].products;
        const originalNames = Array.from(products, product => product.name);
        const productsTab = { scrollTop: 120 };
        context.document.getElementById = id => id === 'products-tab' ? productsTab : null;
        app.renderProducts = () => {};

        app.moveProduct(0, 1, -1);

        assert.deepEqual(Array.from(products, product => product.name), [
            originalNames[1],
            originalNames[0],
            ...originalNames.slice(2)
        ]);
        assert.deepEqual(
            JSON.parse(storedValues.get('shoppingListData')).categories[0].products.map(product => product.name),
            Array.from(products, product => product.name)
        );
        assert.equal(productsTab.scrollTop, 120);

        const savedData = storedValues.get('shoppingListData');
        app.moveProduct(0, 0, -1);
        assert.equal(storedValues.get('shoppingListData'), savedData);
    });

    test(`${file}: création choisit une catégorie et ajoute l’ingrédient à la liste`, () => {
        const { app, context } = createApp(file);
        app.categories = app.getDefaultCategories();
        app.pendingIngredientName = 'Mangues';
        let addedToList;
        app.addToShoppingList = (...args) => { addedToList = args; };
        app.renderProducts = () => {};
        app.closeModal = () => {};
        context.document.getElementById = id => id === 'createIngredientCategory'
            ? { value: 'epicerie' }
            : { classList: { add() {}, remove() {} } };

        app.createIngredient();

        assert(app.categories.find(category => category.id === 'epicerie').products
            .some(product => product.name === 'Mangues'));
        assert.deepEqual(addedToList, ['Mangues', 1, 'manual']);
    });

    test(`${file}: migration de catalogue sans doublon ni collision d’identifiants`, () => {
        const { app, storedValues } = createApp(file);
        app.categories = app.getDefaultCategories();
        app.categories.forEach(category => {
            category.products = category.products.filter(product =>
                product.name !== 'Pommes de terre' && product.name !== 'Chocolat'
            );
        });
        app.categories[0].products.push({ id: 41, name: 'Produit personnel' });
        let saved = false;
        app.saveData = () => { saved = true; };

        app.migrateDefaultIngredients();
        const products = app.categories.flatMap(category => category.products);
        assert(saved);
        assert(products.some(product => product.name === 'Pommes de terre' && product.id !== 41));
        assert(products.some(product => product.name === 'Chocolat'));
        assert.equal(new Set(products.map(product => product.id)).size, products.length);
        assert.equal(storedValues.get('shoppingListIngredientCatalogVersion'), '1');

        const count = products.length;
        app.migrateDefaultIngredients();
        assert.equal(app.categories.flatMap(category => category.products).length, count);
    });

    test(`${file}: les clés spéciales de produit sont sûres et les doublons normalisés sont détectés`, () => {
        const { app, context } = createApp(file);
        app.categories = app.getDefaultCategories();
        app.shoppingList = {};
        app.saveData = () => {};
        app.renderShoppingList = () => {};
        app.updateProductChecks = () => {};
        let alertMessage;
        app.showToast = message => { alertMessage = message; };

        app.toggleProduct('__proto__', true, 'Autres');
        app.toggleProduct('constructor', true, 'Autres');

        assert.equal(Object.prototype.hasOwnProperty.call(app.shoppingList, '__proto__'), true);
        assert.equal(Object.prototype.hasOwnProperty.call(app.shoppingList, 'constructor'), true);
        assert.equal(app.shoppingList.__proto__.quantity, 1);
        assert.equal(app.findProductByNormalizedName(' creme fraiche '), app.categories[3].products[4]);

        const productCount = app.categories.flatMap(category => category.products).length;
        app.currentCategory = 3;
        context.document.getElementById = () => ({ value: 'CREME FRAICHE' });
        app.addProduct();
        assert.equal(app.categories.flatMap(category => category.products).length, productCount);
        assert.match(alertMessage, /existe déjà/i);
    });

    test(`${file}: les doublons déjà enregistrés sont regroupés sans perdre les quantités`, () => {
        const { app } = createApp(file);
        app.categories = app.getDefaultCategories();
        app.categories[4].products.push({ id: 99, name: ' TOMATES ' });
        app.shoppingList = {
            Tomates: { quantity: 2, category: 'Fruits et légumes' },
            tomates: { quantity: 3, category: 'Épicerie' }
        };
        let saved = false;
        app.saveData = () => { saved = true; };

        app.normalizeDuplicateProducts();

        assert(saved);
        assert.equal(app.categories.flatMap(category => category.products)
            .filter(product => app.normalizeProductName(product.name) === 'tomates').length, 1);
        assert.deepEqual(Object.keys(app.shoppingList), ['Tomates']);
        assert.equal(app.shoppingList.Tomates.quantity, 5);
        assert.equal(app.shoppingList.Tomates.category, 'Fruits et légumes');
    });

    test(`${file}: une sauvegarde locale invalide est sauvegardée avant initialisation`, () => {
        const { app, context, storedValues } = createApp(file);
        storedValues.set('shoppingListData', '{"categories":');
        let alertMessage;
        app.showToast = message => { alertMessage = message; };

        app.loadOrInitializeData();

        assert.equal(storedValues.get('shoppingListDataCorruptBackup'), '{"categories":');
        assert.equal(JSON.parse(storedValues.get('shoppingListData')).categories.length, 8);
        assert.equal(app.categories.length, 8);
        assert.match(alertMessage, /données locales sont invalides/i);
    });

    test(`${file}: les modifications de catégorie gardent les entrées de liste cohérentes`, () => {
        const { app, context } = createApp(file);
        app.categories = app.getDefaultCategories();
        const source = app.categories[0];
        app.shoppingList = { 'Papier toilette': { quantity: 2, category: source.name } };
        app.currentEditingCategoryIndex = 0;
        app.saveData = () => {};
        app.renderCategories = () => {};
        app.renderProducts = () => {};
        app.renderProductsCategorySelect = () => {};
        app.renderShoppingList = () => {};
        app.closeModal = () => {};
        context.document.getElementById = id => id === 'editCategoryInput'
            ? { value: 'Maison' }
            : {};

        app.saveCategoryEdit();
        assert.equal(app.shoppingList['Papier toilette'].category, 'Maison');

        app.currentEditingCategoryIndex = app.categories.findIndex(category => category.id === 'santé');
        context.document.getElementById = () => ({ classList: { add() {}, remove() {} } });
        app.deleteCategoryConfirmed();
        assert(app.categories.find(category => category.id === 'autres').products
            .some(product => product.name === 'Papier toilette'));
        assert.equal(app.shoppingList['Papier toilette'].category, 'Autres');
    });

    test(`${file}: la sélection totale coche et désélectionne les ingrédients de recette`, () => {
        const { app, context } = createApp(file);
        const ingredients = [
            { name: 'Carottes', quantity: '2' },
            { name: 'Ail', quantity: '1' }
        ];
        const checkboxes = ingredients.map((ingredient, index) => ({
            checked: false,
            dataset: { ingredientIndex: String(index) }
        }));
        app.currentRecipeForDetails = { ingredients };
        app.recipeIngredientsToAdd = [];
        context.document.getElementById = id => id === 'recipeIngredientsList'
            ? { querySelectorAll: () => checkboxes }
            : null;

        app.toggleSelectAllIngredients();
        assert(checkboxes.every(checkbox => checkbox.checked));
        assert.equal(app.recipeIngredientsToAdd.length, 2);

        app.toggleSelectAllIngredients();
        assert(checkboxes.every(checkbox => !checkbox.checked));
        assert.equal(app.recipeIngredientsToAdd.length, 0);
    });

    test(`${file}: l’horodatage de sauvegarde locale augmente même dans la même milliseconde`, () => {
        const { app, storedValues } = createApp(file);
        storedValues.set('shoppingListLastUpdated', '5000');
        const realNow = Date.now;
        Date.now = () => 4000;
        try {
            app.saveData();
        } finally {
            Date.now = realNow;
        }

        assert.equal(storedValues.get('shoppingListLastUpdated'), '5001');
    });
}
