// ==================== STATE MANAGEMENT ====================

class ShoppingListApp {
    constructor() {
        this.currentCategory = -1;
        this.reorderingProductCategoryId = null;
        this.shoppingList = {};
        this.currentRecipeForDetails = null;
        this.recipeIngredientsToAdd = [];
        this.currentEditingProduct = null;
        this.currentEditingCategory = null;
        this.currentEditingRecipe = null;
        this.currentEditingCategoryIndex = null;

        // Load or initialize data
        this.loadOrInitializeData();
        this.init();
    }

    loadOrInitializeData() {
        const savedData = localStorage.getItem('shoppingListData');
        const defaultCategories = this.getDefaultCategories();
        if (savedData) {
            try {
                const data = JSON.parse(savedData);
                if (!data || typeof data !== 'object' || Array.isArray(data)) {
                    throw new Error('Données locales invalides');
                }
                const validCategories = data.categories === undefined || (Array.isArray(data.categories) && data.categories.every(category =>
                    category && typeof category.id === 'string' && typeof category.name === 'string' &&
                    Array.isArray(category.products) && category.products.every(product =>
                        product && typeof product.name === 'string'
                    )
                ));
                const validRecipes = data.recipes === undefined || (Array.isArray(data.recipes) && data.recipes.every(recipe =>
                    recipe && typeof recipe.name === 'string' && Array.isArray(recipe.ingredients) &&
                    recipe.ingredients.every(ingredient => ingredient && typeof ingredient.name === 'string')
                ));
                const validShoppingList = data.shoppingList === undefined ||
                    (data.shoppingList && typeof data.shoppingList === 'object' && !Array.isArray(data.shoppingList) &&
                    Object.values(data.shoppingList).every(item => item && typeof item === 'object' && !Array.isArray(item)));
                if (!validCategories || !validRecipes || !validShoppingList) {
                    throw new Error('Données locales invalides');
                }
                this.categories = Array.isArray(data.categories)
                    ? this.mergeSavedCategories(data.categories)
                    : defaultCategories;
                this.recipes = Array.isArray(data.recipes) ? data.recipes : this.getDefaultRecipes();
                this.shoppingList = Object.fromEntries(Object.entries(data.shoppingList || {}));
            } catch (error) {
                try {
                    localStorage.setItem('shoppingListDataCorruptBackup', savedData);
                } catch (backupError) {
                    console.error('Impossible de sauvegarder les données locales corrompues', backupError);
                }
                console.error('Données locales invalides; chargement des données par défaut', error);
                this.showToast('Les données locales sont invalides. Une copie de récupération a été conservée si possible.');
                this.categories = defaultCategories;
                this.recipes = this.getDefaultRecipes();
                this.shoppingList = {};
                this.saveData();
            }
        } else {
            this.categories = defaultCategories;
            this.recipes = this.getDefaultRecipes();
            this.shoppingList = {};
        }
        this.normalizeDuplicateProducts();
        this.migrateDefaultIngredients();
    }

    getDefaultCategories() {
        return [
            {
                id: 'santé',
                name: 'Santé et hygiène',
                products: [
                    { id: 1, name: 'Papier toilette' },
                    { id: 2, name: 'Sopalin' },
                    { id: 3, name: 'Dentifrice' },
                    { id: 4, name: 'Savon' },
                    { id: 5, name: 'Shampoing' }
                ]
            },
            {
                id: 'fruits-legumes',
                name: 'Fruits et légumes',
                products: [
                    { id: 6, name: 'Carottes' },
                    { id: 7, name: 'Courgettes' },
                    { id: 8, name: 'Pommes' },
                    { id: 9, name: 'Tomates' },
                    { id: 10, name: 'Oignons' },
                    { id: 11, name: 'Ail' },
                    { id: 12, name: 'Brocoli' },
                    { id: 41, name: 'Pommes de terre' }
                ]
            },
            {
                id: 'viandes-poissons',
                name: 'Viandes et poissons',
                products: [
                    { id: 13, name: 'Viande hachée' },
                    { id: 14, name: 'Poulet' },
                    { id: 15, name: 'Saumon' },
                    { id: 16, name: 'Morue' },
                    { id: 17, name: 'Steak' }
                ]
            },
            {
                id: 'produits-laitiers',
                name: 'Produits laitiers',
                products: [
                    { id: 18, name: 'Lait' },
                    { id: 19, name: 'Yaourt' },
                    { id: 20, name: 'Fromage' },
                    { id: 21, name: 'Beurre' },
                    { id: 22, name: 'Crème fraîche' }
                ]
            },
            {
                id: 'epicerie',
                name: 'Épicerie',
                products: [
                    { id: 23, name: 'Pâtes' },
                    { id: 24, name: 'Riz' },
                    { id: 25, name: 'Sauce tomate' },
                    { id: 26, name: 'Farine' },
                    { id: 27, name: 'Sucre' },
                    { id: 28, name: 'Sel' },
                    { id: 29, name: 'Huile d\'olive' },
                    { id: 42, name: 'Chocolat' }
                ]
            },
            {
                id: 'boissons',
                name: 'Boissons',
                products: [
                    { id: 30, name: 'Eau minérale' },
                    { id: 31, name: 'Jus d\'orange' },
                    { id: 32, name: 'Café' },
                    { id: 33, name: 'Thé' },
                    { id: 34, name: 'Vin' }
                ]
            },
            {
                id: 'surgeles',
                name: 'Surgelés',
                products: [
                    { id: 35, name: 'Glaçons' },
                    { id: 36, name: 'Frites' },
                    { id: 37, name: 'Petits pois' },
                    { id: 38, name: 'Pizza' }
                ]
            },
            {
                id: 'autres',
                name: 'Autres',
                products: [
                    { id: 39, name: 'Pain' },
                    { id: 40, name: 'Biscuits' }
                ]
            }
        ];
    }

    mergeSavedCategories(savedCategories) {
        const defaultCategories = this.getDefaultCategories();
        const merged = [];
        const seenIds = new Set();

        savedCategories.forEach(category => {
            if (!category || !category.id || seenIds.has(category.id)) return;
            merged.push(category);
            seenIds.add(category.id);
        });

        defaultCategories.forEach(category => {
            if (!seenIds.has(category.id)) merged.push(category);
        });

        return merged;
    }

    normalizeDuplicateProducts() {
        const canonicalProducts = new Map();
        let catalogChanged = false;

        this.categories.forEach(category => {
            const products = [];
            (category.products || []).forEach(product => {
                const normalizedName = this.normalizeProductName(product.name);
                if (!normalizedName || !canonicalProducts.has(normalizedName)) {
                    if (normalizedName) canonicalProducts.set(normalizedName, {
                        product,
                        categoryName: category.name
                    });
                    products.push(product);
                } else {
                    catalogChanged = true;
                }
            });
            category.products = products;
        });

        const normalizedShoppingList = {};
        let shoppingListChanged = false;
        Object.entries(this.shoppingList).forEach(([name, data]) => {
            const canonical = canonicalProducts.get(this.normalizeProductName(name));
            const normalizedName = canonical ? canonical.product.name : name;
            const entry = { ...data };
            if (canonical) entry.category = canonical.categoryName;

            if (Object.prototype.hasOwnProperty.call(normalizedShoppingList, normalizedName)) {
                const existing = normalizedShoppingList[normalizedName];
                existing.quantity = (Number(existing.quantity) || 0) + (Number(entry.quantity) || 0);
                shoppingListChanged = true;
            } else {
                Object.defineProperty(normalizedShoppingList, normalizedName, {
                    value: entry,
                    writable: true,
                    enumerable: true,
                    configurable: true
                });
            }
            if (normalizedName !== name || entry.category !== data.category) shoppingListChanged = true;
        });

        if (catalogChanged || shoppingListChanged) {
            this.shoppingList = normalizedShoppingList;
            this.saveData();
        }
    }

    migrateDefaultIngredients() {
        const migrationKey = 'shoppingListIngredientCatalogVersion';
        if (Number(localStorage.getItem(migrationKey)) >= 1) return;

        const defaultCategories = this.getDefaultCategories();
        const additions = [
            { categoryId: 'fruits-legumes', name: 'Pommes de terre' },
            { categoryId: 'epicerie', name: 'Chocolat' }
        ];
        let changed = false;

        additions.forEach(addition => {
            const defaultCategory = defaultCategories.find(category => category.id === addition.categoryId);
            const product = defaultCategory.products.find(item => item.name === addition.name);
            const alreadyExists = this.categories.some(category =>
                (category.products || []).some(item =>
                    this.normalizeProductName(item.name) === this.normalizeProductName(addition.name)
                )
            );
            const category = this.categories.find(item => item.id === addition.categoryId);

            if (!alreadyExists && category && product) {
                category.products = Array.isArray(category.products) ? category.products : [];
                category.products.push({ ...product, id: this.getNextProductId() });
                changed = true;
            }
        });

        if (changed) this.saveData();
        localStorage.setItem(migrationKey, '1');
    }

    getDefaultRecipes() {
        return [
            {
                id: 1,
                name: 'Pâtes Bolognaise',
                ingredients: [
                    { name: 'Pâtes', quantity: '1' },
                    { name: 'Viande hachée', quantity: '1' },
                    { name: 'Sauce tomate', quantity: '1 boîte' },
                    { name: 'Oignons', quantity: '1' },
                    { name: 'Ail', quantity: '1' }
                ]
            },
            {
                id: 2,
                name: 'Chili Con Carne',
                ingredients: [
                    { name: 'Viande hachée', quantity: '1' },
                    { name: 'Haricots rouges', quantity: '1 boîte' },
                    { name: 'Tomates', quantity: '1' },
                    { name: 'Oignons', quantity: '1' },
                    { name: 'Ail', quantity: '1' }
                ]
            },
            {
                id: 3,
                name: 'Curry Japonais',
                ingredients: [
                    { name: 'Curry', quantity: '1 boîte' },
                    { name: 'Carottes', quantity: '1' },
                    { name: 'Pommes de terre', quantity: '1' },
                    { name: 'Haut de cuisse de poulet', quantity: '1' }
                ]
            }
        ];
    }

    saveData() {
        const data = {
            categories: this.categories,
            recipes: this.recipes,
            shoppingList: this.shoppingList
        };
        const lastUpdated = Math.max(
            Date.now(),
            (Number(localStorage.getItem('shoppingListLastUpdated')) || 0) + 1
        );
        localStorage.setItem('shoppingListData', JSON.stringify(data));
        localStorage.setItem('shoppingListLastUpdated', lastUpdated.toString());
        // Dispatch event so sync bridge can push to cloud if authenticated
        try {
            window.dispatchEvent(new CustomEvent('app:save', {
                detail: {
                    payload: data,
                    lastUpdated
                }
            }));
        } catch (e) {
            console.warn('Could not dispatch app:save event', e);
        }
    }

    // ==================== INITIALIZATION ====================

    init() {
        this.setupEventListeners();
        document.body.classList.add('products-active');
        this.renderCategories();
        this.renderProductsCategorySelect();
        this.updateProductsToolbarVisibility();
        this.renderProducts();
        this.renderRecipes();
        this.renderShoppingList();
        // listen for remote updates applied by sync bridge
        window.addEventListener('app:remoteUpdate', () => {
            const selectedCategoryId = this.categories[this.currentCategory]?.id;
            this.loadOrInitializeData();
            this.currentCategory = selectedCategoryId
                ? this.categories.findIndex(category => category.id === selectedCategoryId)
                : -1;
            if (this.currentCategory < 0 && this.categories.length > 0) this.currentCategory = 0;
            this.renderCategories();
            this.renderProductsCategorySelect();
            this.renderProducts();
            this.renderRecipes();
            this.renderShoppingList();
        });
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleTabClick(e));
        });

        const categorySelect = document.getElementById('productsCategorySelect');
        if (categorySelect) {
            categorySelect.addEventListener('change', () => this.handleProductsCategorySelect(categorySelect));
        }

        // Category buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('category-btn')) {
                this.handleCategoryClick(e.target);
            }
        });

        // Modals
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.closeModal(btn.closest('.modal'));
            });
        });

        // Modal background click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal(modal);
                }
            });
        });

        // Close modals on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal.active').forEach(m => this.closeModal(m));
            }
        });

        // Add category
        document.getElementById('addCategoryBtn').addEventListener('click', () => {
            this.openModal('addCategoryModal');
        });

        document.getElementById('confirmCategoryBtn').addEventListener('click', () => {
            this.addCategory();
        });

        document.getElementById('categoryInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addCategory();
        });

        // Add product
        const addProductBtn = document.getElementById('addProductBtn');
        if (addProductBtn) {
            addProductBtn.addEventListener('click', () => {
                this.openModal('addProductModal');
            });
        }

        document.getElementById('confirmProductBtn').addEventListener('click', () => {
            this.addProduct();
        });

        document.getElementById('productInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addProduct();
        });

        // Add recipe
        document.getElementById('addRecipeBtn').addEventListener('click', () => {
            this.openModal('addRecipeModal');
            this.addIngredientInputRow();
        });

        document.getElementById('addIngredientBtn').addEventListener('click', () => {
            this.addIngredientInputRow();
        });

        const selectAllIngredientsBtn = document.getElementById('selectAllIngredientsBtn');
        if (selectAllIngredientsBtn) {
            selectAllIngredientsBtn.addEventListener('click', () => {
                this.toggleSelectAllIngredients();
            });
        }

        document.getElementById('confirmRecipeBtn').addEventListener('click', () => {
            this.addRecipe();
        });

        document.getElementById('recipeNameInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addRecipe();
        });

        // Edit product
        document.getElementById('confirmEditProductBtn').addEventListener('click', () => {
            this.saveProductEdit();
        });

        document.getElementById('editProductInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveProductEdit();
        });

        // Shopping list actions
        document.getElementById('clearListBtn').addEventListener('click', () => {
            if (confirm('Vider la liste de courses ?')) {
                this.shoppingList = {};
                this.saveData();
                this.renderShoppingList();
                this.updateProductChecks();
            }
        });

        // clear button in shopping tab (mobile)
        const clearTabBtn = document.getElementById('clearListBtnTab');
        if (clearTabBtn) {
            clearTabBtn.addEventListener('click', () => {
                if (confirm('Vider la liste de courses ?')) {
                    this.shoppingList = {};
                    this.saveData();
                    this.renderShoppingList();
                    this.updateProductChecks();
                }
            });
        }

        const searchInput = document.getElementById('productSearchInput');
        const searchBtn = document.getElementById('productSearchBtn');
        const clearSearchBtn = document.getElementById('productSearchClearBtn');
        const createIngredientBtn = document.getElementById('confirmCreateIngredientBtn');

        if (searchInput) {
            searchInput.addEventListener('input', () => this.renderProducts());
            searchInput.addEventListener('search', () => this.renderProducts());
        }

        if (searchBtn) {
            searchBtn.addEventListener('click', () => this.renderProducts());
        }

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                if (searchInput) {
                    searchInput.value = '';
                    searchInput.focus();
                }
                this.renderProducts();
            });
        }

        if (createIngredientBtn) {
            createIngredientBtn.addEventListener('click', () => this.createIngredient());
        }

        document.querySelectorAll('[data-shopping-action]').forEach(button => {
            button.addEventListener('click', () => {
                if (button.dataset.shoppingAction === 'copy') this.exportShoppingList();
                if (button.dataset.shoppingAction === 'share') this.shareShoppingList();
            });
        });



        // Edit category & recipe modal actions
        document.getElementById('confirmEditCategoryBtn').addEventListener('click', () => {
            this.saveCategoryEdit();
        });
        document.getElementById('deleteCategoryBtn').addEventListener('click', () => {
            this.deleteCategoryConfirmed();
        });

        document.getElementById('addIngredientToRecipeBtn').addEventListener('click', () => {
            this.addIngredientToRecipeRow();
        });

        document.getElementById('confirmEditRecipeBtn').addEventListener('click', () => {
            this.saveEditedRecipe();
        });

        // Recipe details modal confirmation
        document.getElementById('addRecipeIngredientsBtn').addEventListener('click', () => {
            this.confirmRecipeIngredients();
        });

    }

    // ==================== MODAL MANAGEMENT ====================

    openModal(modalId) {
        const modal = document.getElementById(modalId);
        modal.classList.add('active');
        
        // Clear inputs when opening
        if (modalId === 'addCategoryModal') {
            document.getElementById('categoryInput').value = '';
            document.getElementById('categoryInput').focus();
        } else if (modalId === 'addProductModal') {
            document.getElementById('productInput').value = '';
            document.getElementById('productInput').focus();
        } else if (modalId === 'addRecipeModal') {
            document.getElementById('recipeNameInput').value = '';
            document.getElementById('ingredientsList').innerHTML = '';
        }
    }

    closeModal(modal) {
        modal.classList.remove('active');
    }

    // ==================== CATEGORY MANAGEMENT ====================

    renderCategories() {
        const list = document.getElementById('categoriesList');
        list.innerHTML = '';

        this.categories.forEach((category, index) => {
            const row = document.createElement('div');
            row.className = 'category-row';

            const btn = document.createElement('button');
            btn.className = `category-btn ${index === this.currentCategory ? 'active' : ''}`;
            btn.dataset.index = index;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = category.name;
            nameSpan.style.pointerEvents = 'none';

            const actions = document.createElement('div');
            actions.className = 'category-actions';

            const moveUpBtn = document.createElement('button');
            moveUpBtn.type = 'button';
            moveUpBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
            moveUpBtn.title = 'Monter la catégorie';
            moveUpBtn.setAttribute('aria-label', `Monter ${category.name}`);
            moveUpBtn.disabled = index === 0;
            moveUpBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.moveCategory(index, -1);
            });

            const moveDownBtn = document.createElement('button');
            moveDownBtn.type = 'button';
            moveDownBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
            moveDownBtn.title = 'Descendre la catégorie';
            moveDownBtn.setAttribute('aria-label', `Descendre ${category.name}`);
            moveDownBtn.disabled = index === this.categories.length - 1;
            moveDownBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.moveCategory(index, 1);
            });

            const editBtn = document.createElement('button');
            editBtn.className = 'category-edit';
            editBtn.innerHTML = '<i class="fas fa-pen"></i>';
            editBtn.title = 'Renommer la catégorie';
            editBtn.setAttribute('aria-label', `Renommer ${category.name}`);
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.editCategory(index);
            });

            const addProductBtn = document.createElement('button');
            addProductBtn.className = 'category-add-product';
            addProductBtn.innerHTML = '<i class="fas fa-plus"></i>';
            addProductBtn.title = 'Ajouter un produit dans cette catégorie';
            addProductBtn.setAttribute('aria-label', `Ajouter un produit dans ${category.name}`);
            addProductBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleAddProductToCategory(index);
            });

            actions.appendChild(moveUpBtn);
            actions.appendChild(moveDownBtn);
            actions.appendChild(editBtn);
            actions.appendChild(addProductBtn);

            btn.appendChild(nameSpan);
            btn.addEventListener('click', () => this.handleCategoryClick(btn));

            row.appendChild(btn);
            row.appendChild(actions);
            list.appendChild(row);
        });
    }

    moveCategory(index, offset) {
        const targetIndex = index + offset;
        if (index < 0 || targetIndex < 0 || targetIndex >= this.categories.length) return;

        const selectedCategory = this.categories[this.currentCategory];
        [this.categories[index], this.categories[targetIndex]] = [this.categories[targetIndex], this.categories[index]];
        if (selectedCategory) this.currentCategory = this.categories.indexOf(selectedCategory);

        this.saveData();
        this.renderCategories();
        this.renderProductsCategorySelect();
        this.renderProducts();
        this.renderShoppingList();
    }

    moveProduct(categoryIndex, productIndex, offset) {
        const category = this.categories[categoryIndex];
        if (!category || !Array.isArray(category.products)) return;

        const targetIndex = productIndex + offset;
        if (productIndex < 0 || targetIndex < 0 || targetIndex >= category.products.length) return;

        const productsTab = document.getElementById('products-tab');
        const scrollTop = productsTab ? productsTab.scrollTop : 0;
        [category.products[productIndex], category.products[targetIndex]] = [
            category.products[targetIndex],
            category.products[productIndex]
        ];
        this.saveData();
        this.renderProducts();
        if (productsTab) productsTab.scrollTop = scrollTop;
    }

    handleCategoryClick(btn) {
        this.currentCategory = parseInt(btn.dataset.index);
        document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderProductsCategorySelect();
        this.renderProducts();
        this.scrollToCurrentCategory();
    }

    updateProductsToolbarVisibility(tabName = 'products') {
        const toolbar = document.getElementById('productsToolbar');
        if (toolbar) {
            toolbar.classList.toggle('active', tabName === 'products');
        }
    }

    renderProductsCategorySelect() {
        const select = document.getElementById('productsCategorySelect');
        if (!select) return;

        select.innerHTML = '<option value="all" selected>Toutes</option>';

        this.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }

    handleProductsCategorySelect(select) {
        const value = select.value;
        const categoryIndex = value === 'all' ? -1 : this.categories.findIndex(category => category.id === value);
        if (categoryIndex >= 0) {
            this.scrollToCategoryIndex(categoryIndex);
        }
        select.value = 'all';
    }

    scrollToCurrentCategory() {
        const category = this.categories[this.currentCategory];
        if (!category) return;

        const section = document.getElementById(`category-${category.id}`);
        if (section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    scrollToCategoryIndex(index) {
        const category = this.categories[index];
        if (!category) return;

        const section = document.getElementById(`category-${category.id}`);
        if (section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    addCategory() {
        const input = document.getElementById('categoryInput');
        const name = input.value.trim();

        if (!name) {
            this.showToast('Veuillez entrer un nom de catégorie');
            return;
        }
        if (this.categories.some(category =>
            this.normalizeProductName(category.name) === this.normalizeProductName(name))) {
            this.showToast('Une catégorie portant ce nom existe déjà.');
            return;
        }

        const newCategory = {
            id: 'custom-' + Date.now(),
            name: name,
            products: []
        };

        this.categories.push(newCategory);
        this.currentCategory = this.categories.length - 1;
        this.saveData();
        this.renderCategories();
        this.renderProductsCategorySelect();
        this.renderProducts();
        this.closeModal(document.getElementById('addCategoryModal'));
    }

    // ==================== PRODUCT MANAGEMENT ====================

    normalizeProductName(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim();
    }

    getEditDistance(first, second) {
        const previousRow = Array.from({ length: second.length + 1 }, (_, index) => index);

        for (let row = 1; row <= first.length; row++) {
            let diagonal = previousRow[0];
            previousRow[0] = row;
            for (let column = 1; column <= second.length; column++) {
                const above = previousRow[column];
                previousRow[column] = Math.min(
                    previousRow[column] + 1,
                    previousRow[column - 1] + 1,
                    diagonal + (first[row - 1] === second[column - 1] ? 0 : 1)
                );
                diagonal = above;
            }
        }

        return previousRow[second.length];
    }

    getFuzzyProductMatches(searchQuery) {
        const query = this.normalizeProductName(String(searchQuery).slice(0, 100));
        if (!query) return [];

        const maxDistance = query.length <= 2
            ? 0
            : query.length <= 4
                ? 1
                : query.length <= 10
                    ? 2
                    : Math.min(3, Math.ceil(query.length * 0.2));
        const matches = [];

        this.categories.forEach(category => {
            (category.products || []).forEach(product => {
                const name = this.normalizeProductName(product.name);
                let score;

                if (name === query) {
                    score = 0;
                } else if (name.startsWith(query)) {
                    score = 0.1 + (name.length - query.length) / 1000;
                } else if (name.includes(query)) {
                    score = 0.2 + name.indexOf(query) / 1000;
                } else {
                    const candidates = query.includes(' ') ? [name] : [name, ...name.split(' ')];
                    const distance = Math.min(...candidates.map(candidate => this.getEditDistance(query, candidate)));
                    if (distance > maxDistance) return;
                    score = 1 + distance + Math.abs(query.length - name.length) / 1000;
                }

                matches.push({ product, categoryName: category.name, score });
            });
        });

        return matches.sort((first, second) => first.score - second.score);
    }

    openCreateIngredientModal(name) {
        const normalizedName = this.normalizeProductName(name);
        if (!normalizedName || this.getFuzzyProductMatches(name).length > 0) return;

        this.pendingIngredientName = String(name).trim().slice(0, 100);
        document.getElementById('createIngredientName').textContent = this.pendingIngredientName;

        const categorySelect = document.getElementById('createIngredientCategory');
        categorySelect.innerHTML = '';
        categorySelect.hidden = this.categories.length === 0;
        this.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categorySelect.appendChild(option);
        });

        document.getElementById('createIngredientNoCategory').hidden = this.categories.length > 0;
        const createButton = document.getElementById('confirmCreateIngredientBtn');
        createButton.disabled = this.categories.length === 0;
        this.openModal('createIngredientModal');
    }

    createIngredient() {
        const name = String(this.pendingIngredientName || '').trim().slice(0, 100);
        const categorySelect = document.getElementById('createIngredientCategory');
        const category = this.categories.find(item => item.id === categorySelect.value);
        if (!name || !category) {
            this.showToast('Choisissez une catégorie pour créer cet ingrédient.');
            return;
        }

        const normalizedName = this.normalizeProductName(name);
        const existingProduct = this.categories
            .flatMap(item => (item.products || []).map(product => ({ product, categoryName: item.name })))
            .find(item => this.normalizeProductName(item.product.name) === normalizedName);
        if (existingProduct) {
            this.closeModal(document.getElementById('createIngredientModal'));
            this.addToShoppingList(existingProduct.product.name, 1, 'manual');
            this.renderProducts();
            return;
        }

        const closeMatch = this.getFuzzyProductMatches(name)[0];
        if (closeMatch) {
            this.showToast(`Un ingrédient proche existe déjà : ${closeMatch.product.name}.`, 'warning');
            this.closeModal(document.getElementById('createIngredientModal'));
            this.renderProducts();
            return;
        }

        const product = { id: this.getNextProductId(), name };
        category.products = Array.isArray(category.products) ? category.products : [];
        category.products.push(product);

        this.closeModal(document.getElementById('createIngredientModal'));
        this.addToShoppingList(name, 1, 'manual');
        this.renderProducts();
    }

    renderProducts() {
        const list = document.getElementById('productsList');
        const toc = document.getElementById('productsToc');
        list.innerHTML = '';
        if (toc) toc.innerHTML = '';

        const searchQuery = document.getElementById('productSearchInput')?.value.trim().slice(0, 100);
        const titleEl = document.getElementById('categoryTitle');

        if (searchQuery) {
            if (titleEl) titleEl.textContent = `Résultats pour « ${searchQuery} »`;

            const matches = this.getFuzzyProductMatches(searchQuery);

            if (matches.length === 0) {
                const noResult = document.createElement('div');
                noResult.className = 'empty-state';
                noResult.textContent = `Aucun ingrédient proche trouvé pour « ${searchQuery} »`;
                list.appendChild(noResult);

                const createButton = document.createElement('button');
                createButton.type = 'button';
                createButton.className = 'ingredient-create-btn';
                createButton.textContent = `Créer « ${searchQuery} »`;
                createButton.setAttribute('aria-label', `Créer l'ingrédient ${searchQuery}`);
                createButton.addEventListener('click', () => this.openCreateIngredientModal(searchQuery));
                list.appendChild(createButton);
                return;
            }

            matches.forEach(({ product, categoryName }) => {
                const item = document.createElement('div');
                item.className = 'product-item';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = `product-${product.id}`;
                checkbox.dataset.productName = product.name;
                checkbox.checked = this.hasShoppingListEntry(product.name);
                checkbox.addEventListener('change', () => {
                    this.toggleProduct(product.name, checkbox.checked, categoryName);
                });

                const label = document.createElement('label');
                label.htmlFor = `product-${product.id}`;
                label.textContent = product.name;
                label.style.cursor = 'text';
                label.title = 'Double-cliquez pour éditer';
                label.addEventListener('dblclick', () => {
                    this.editProduct(this.categories.find(cat => cat.name === categoryName), product);
                });

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'product-edit';
                editBtn.innerHTML = '<i class="fas fa-pen"></i>';
                editBtn.title = 'Renommer ce produit';
                editBtn.setAttribute('aria-label', `Renommer ${product.name}`);
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const category = this.categories.find(cat => cat.name === categoryName);
                    if (category) this.editProduct(category, product);
                });

                const categoryChip = document.createElement('span');
                categoryChip.className = 'product-category-chip';
                categoryChip.textContent = categoryName;

                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'product-delete';
                deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
                deleteBtn.title = 'Supprimer ce produit';
                deleteBtn.setAttribute('aria-label', `Supprimer ${product.name}`);
                deleteBtn.addEventListener('click', () => {
                    const category = this.categories.find(cat => cat.name === categoryName);
                    if (category) this.deleteProduct(category, product);
                });

                item.appendChild(checkbox);
                item.appendChild(label);
                item.appendChild(editBtn);
                item.appendChild(categoryChip);
                item.appendChild(deleteBtn);
                list.appendChild(item);
            });

            return;
        }

        if (titleEl) titleEl.textContent = 'Tous les produits';

        if (this.categories.length === 0) {
            const emptySection = document.createElement('div');
            emptySection.className = 'empty-state';
            emptySection.textContent = 'Aucun produit disponible';
            list.appendChild(emptySection);
            return;
        }

        this.categories.forEach((category, index) => {
            const section = document.createElement('section');
            section.className = 'category-section';
            section.id = `category-${category.id}`;

            const headingRow = document.createElement('div');
            headingRow.className = 'category-section-header';

            const heading = document.createElement('h3');
            heading.textContent = category.name;

            const headingActions = document.createElement('div');
            headingActions.className = 'category-section-actions';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'category-section-action-btn';
            editBtn.innerHTML = '<i class="fas fa-pen"></i>';
            editBtn.title = 'Renommer la catégorie';
            editBtn.setAttribute('aria-label', `Renommer ${category.name}`);
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.editCategory(index);
            });

            const addProductSectionBtn = document.createElement('button');
            addProductSectionBtn.type = 'button';
            addProductSectionBtn.className = 'category-section-action-btn';
            addProductSectionBtn.innerHTML = '<i class="fas fa-plus"></i>';
            addProductSectionBtn.title = 'Ajouter un produit dans cette catégorie';
            addProductSectionBtn.setAttribute('aria-label', `Ajouter un produit dans ${category.name}`);
            addProductSectionBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleAddProductToCategory(index);
            });

            const reorderProductsBtn = document.createElement('button');
            const isReorderingProducts = this.reorderingProductCategoryId === category.id;
            reorderProductsBtn.type = 'button';
            reorderProductsBtn.className = 'category-section-action-btn category-section-reorder-btn';
            reorderProductsBtn.innerHTML = `<i class="fas ${isReorderingProducts ? 'fa-check' : 'fa-up-down'}"></i>`;
            reorderProductsBtn.title = isReorderingProducts ? 'Terminer le réordonnancement' : 'Réordonner les ingrédients';
            reorderProductsBtn.setAttribute(
                'aria-label',
                isReorderingProducts ? `Terminer le réordonnancement de ${category.name}` : `Réordonner les ingrédients de ${category.name}`
            );
            reorderProductsBtn.setAttribute('aria-pressed', String(isReorderingProducts));
            reorderProductsBtn.disabled = category.products.length < 2;
            reorderProductsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.reorderingProductCategoryId = isReorderingProducts ? null : category.id;
                this.renderProducts();
            });

            headingActions.appendChild(editBtn);
            headingActions.appendChild(addProductSectionBtn);
            headingActions.appendChild(reorderProductsBtn);

            headingRow.appendChild(heading);
            headingRow.appendChild(headingActions);
            section.appendChild(headingRow);

            if (category.products.length === 0) {
                const emptySection = document.createElement('div');
                emptySection.className = 'category-empty-state';
                emptySection.textContent = 'Aucun produit dans cette catégorie';
                section.appendChild(emptySection);
            } else {
                const grid = document.createElement('div');
                grid.className = 'category-product-grid';

                category.products.forEach((product, productIndex) => {
                    const item = document.createElement('div');
                    item.className = 'product-item';

                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.id = `product-${product.id}`;
                    checkbox.dataset.productName = product.name;
                    checkbox.checked = this.hasShoppingListEntry(product.name);
                    checkbox.addEventListener('change', () => {
                        this.toggleProduct(product.name, checkbox.checked, category.name);
                    });

                    const label = document.createElement('label');
                    label.htmlFor = `product-${product.id}`;
                    label.textContent = product.name;
                    label.style.cursor = 'text';
                    label.title = 'Double-cliquez pour éditer';
                    label.addEventListener('dblclick', () => {
                        this.editProduct(category, product);
                    });

                    const editBtn = document.createElement('button');
                    editBtn.type = 'button';
                    editBtn.className = 'product-edit';
                    editBtn.innerHTML = '<i class="fas fa-pen"></i>';
                    editBtn.title = 'Renommer ce produit';
                    editBtn.setAttribute('aria-label', `Renommer ${product.name}`);
                    editBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.editProduct(category, product);
                    });

                    const deleteBtn = document.createElement('button');
                    deleteBtn.className = 'product-delete';
                    deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
                    deleteBtn.title = 'Supprimer ce produit';
                    deleteBtn.setAttribute('aria-label', `Supprimer ${product.name}`);
                    deleteBtn.addEventListener('click', () => {
                        this.deleteProduct(category, product);
                    });

                    item.appendChild(checkbox);
                    item.appendChild(label);
                    if (isReorderingProducts) {
                        item.classList.add('is-reordering');
                        const orderActions = document.createElement('div');
                        orderActions.className = 'product-order-actions';

                        const moveUpBtn = document.createElement('button');
                        moveUpBtn.type = 'button';
                        moveUpBtn.className = 'product-order-btn';
                        moveUpBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
                        moveUpBtn.disabled = productIndex === 0;
                        moveUpBtn.setAttribute('aria-label', `Monter ${product.name} dans ${category.name}`);
                        moveUpBtn.addEventListener('click', () => this.moveProduct(index, productIndex, -1));

                        const moveDownBtn = document.createElement('button');
                        moveDownBtn.type = 'button';
                        moveDownBtn.className = 'product-order-btn';
                        moveDownBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
                        moveDownBtn.disabled = productIndex === category.products.length - 1;
                        moveDownBtn.setAttribute('aria-label', `Descendre ${product.name} dans ${category.name}`);
                        moveDownBtn.addEventListener('click', () => this.moveProduct(index, productIndex, 1));

                        orderActions.appendChild(moveUpBtn);
                        orderActions.appendChild(moveDownBtn);
                        item.appendChild(orderActions);
                    } else {
                        item.appendChild(editBtn);
                        item.appendChild(deleteBtn);
                    }
                    grid.appendChild(item);
                });

                section.appendChild(grid);
            }

            list.appendChild(section);
        });

        const footer = document.createElement('div');
        footer.className = 'products-add-category-footer';
        const addCategoryButton = document.createElement('button');
        addCategoryButton.type = 'button';
        addCategoryButton.className = 'btn-secondary add-category-footer-btn';
        addCategoryButton.textContent = 'Ajouter une catégorie';
        addCategoryButton.addEventListener('click', () => {
            this.openModal('addCategoryModal');
        });
        footer.appendChild(addCategoryButton);
        list.appendChild(footer);
    }

    observeProductSections(listContainer) {
        if (this.productsTocObserver) {
            this.productsTocObserver.disconnect();
        }

        const navLinks = Array.from(document.querySelectorAll('.products-toc a'));
        const sections = navLinks
            .map(link => document.getElementById(link.dataset.target))
            .filter(Boolean);

        if (!sections.length) return;

        this.productsTocObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const link = navLinks.find(item => item.dataset.target === entry.target.id);
                if (!link) return;

                if (entry.isIntersecting && entry.intersectionRatio > 0.3) {
                    navLinks.forEach(item => item.classList.remove('active'));
                    link.classList.add('active');
                }
            });
        }, {
            root: listContainer,
            threshold: 0.35,
            rootMargin: '0px 0px -60% 0px'
        });

        sections.forEach(section => this.productsTocObserver.observe(section));
    }

    addProduct() {
        const input = document.getElementById('productInput');
        const name = input.value.trim();

        if (!name) {
            this.showToast('Veuillez entrer un nom de produit');
            return;
        }

        const category = this.categories[this.currentCategory];
        if (!category) {
            this.showToast('Choisissez une catégorie avant d’ajouter un produit.');
            return;
        }
        if (this.findProductByNormalizedName(name)) {
            this.showToast('Un produit portant ce nom existe déjà.');
            return;
        }
        const newProduct = {
            id: this.getNextProductId(),
            name: name
        };

        category.products.push(newProduct);
        this.saveData();
        this.renderProducts();
        this.closeModal(document.getElementById('addProductModal'));
    }

    deleteProduct(category, product) {
        if (confirm(`Supprimer "${product.name}" ?`)) {
            category.products = category.products.filter(p => p.id !== product.id);
            const remainingCategory = this.findCategoryName(product.name);
            if (this.hasShoppingListEntry(product.name)) {
                if (remainingCategory) {
                    this.shoppingList[product.name].category = remainingCategory;
                } else {
                    delete this.shoppingList[product.name];
                }
            }
            this.saveData();
            this.renderProducts();
            this.renderShoppingList();
            this.updateProductChecks();
        }
    }

    handleAddProductToCategory(index) {
        if (index < 0 || index >= this.categories.length) return;
        this.currentCategory = index;
        this.renderCategories();
        this.renderProductsCategorySelect();
        this.openModal('addProductModal');
        const input = document.getElementById('productInput');
        if (input) {
            input.value = '';
            input.focus();
        }
    }

    editProduct(category, product) {
        this.currentEditingProduct = product;
        this.currentEditingCategory = category;
        document.getElementById('editProductInput').value = product.name;
        this.openModal('editProductModal');
        document.getElementById('editProductInput').focus();
        document.getElementById('editProductInput').select();
    }

    saveProductEdit() {
        const newName = document.getElementById('editProductInput').value.trim();

        if (!newName) {
            this.showToast('Veuillez entrer un nom de produit');
            return;
        }

        if (!this.currentEditingProduct || !this.currentEditingCategory) {
            return;
        }

        const oldName = this.currentEditingProduct.name;
        if (this.findProductByNormalizedName(newName, this.currentEditingProduct)) {
            this.showToast('Un produit portant ce nom existe déjà.');
            return;
        }
        this.currentEditingProduct.name = newName;

        if (this.hasShoppingListEntry(oldName)) {
            const data = this.shoppingList[oldName];
            delete this.shoppingList[oldName];
            if (this.hasShoppingListEntry(newName)) {
                this.shoppingList[newName].quantity =
                    (Number(this.shoppingList[newName].quantity) || 0) + (Number(data.quantity) || 1);
            } else {
                this.setShoppingListEntry(newName, data);
            }
        }

        this.saveData();
        this.renderProducts();
        this.renderShoppingList();
        this.closeModal(document.getElementById('editProductModal'));
        this.currentEditingProduct = null;
        this.currentEditingCategory = null;
    }

    // ==================== SHOPPING LIST MANAGEMENT ====================

    hasShoppingListEntry(productName) {
        return Object.prototype.hasOwnProperty.call(this.shoppingList, productName);
    }

    setShoppingListEntry(productName, data) {
        Object.defineProperty(this.shoppingList, productName, {
            value: data,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }

    findProductByNormalizedName(name, excludedProduct = null) {
        const normalizedName = this.normalizeProductName(name);
        return this.categories.flatMap(category => category.products || [])
            .find(product => product !== excludedProduct &&
                this.normalizeProductName(product.name) === normalizedName);
    }

    toggleProduct(productName, checked, categoryName) {
        if (checked) {
            if (!this.hasShoppingListEntry(productName)) {
                this.setShoppingListEntry(productName, {
                    quantity: 1,
                    source: 'manual',
                    category: categoryName || this.findCategoryName(productName) || 'Autres'
                });
            } else {
                this.shoppingList[productName].quantity =
                    (Number(this.shoppingList[productName].quantity) || 0) + 1;
            }
        } else {
            delete this.shoppingList[productName];
        }
        this.saveData();
        this.renderShoppingList();
        this.updateProductChecks();
    }

    addToShoppingList(productName, quantity = 1, source = 'recipe') {
        const categoryName = this.findCategoryName(productName) || 'Autres';
        if (this.hasShoppingListEntry(productName)) {
            this.shoppingList[productName].quantity =
                (Number(this.shoppingList[productName].quantity) || 0) + quantity;
        } else {
            this.setShoppingListEntry(productName, {
                quantity: quantity,
                source: source,
                category: categoryName
            });
        }
        this.saveData();
        this.renderShoppingList();
        this.updateProductChecks();
    }

    findCategoryName(productName) {
        const category = this.categories.find(cat => cat.products.some(product => product.name === productName));
        return category ? category.name : null;
    }

    getNextProductId() {
        const allIds = this.categories.flatMap(category => category.products.map(product => product.id));
        return Math.max(...allIds, 0) + 1;
    }

    parseIngredientQuantity(quantity) {
        if (typeof quantity === 'number') return quantity;
        const match = String(quantity).trim().match(/^(\d+)\b/);
        return match ? parseInt(match[1], 10) : 1;
    }

    getShoppingListGroups() {
        const grouped = new Map();
        Object.entries(this.shoppingList).forEach(([productName, data]) => {
            const categoryName = data.category || this.findCategoryName(productName) || 'Autres';
            if (!grouped.has(categoryName)) grouped.set(categoryName, []);
            grouped.get(categoryName).push({ productName, data });
        });

        const groups = [];
        this.categories.forEach(category => {
            if (grouped.has(category.name)) {
                groups.push({ category: category.name, items: grouped.get(category.name) });
                grouped.delete(category.name);
            }
        });
        Array.from(grouped.keys()).sort().forEach(name => {
            groups.push({ category: name, items: grouped.get(name) });
        });
        return groups;
    }

    renderShoppingList() {
        const targets = [
            { list: document.getElementById('shoppingList'), empty: document.getElementById('emptyState') },
            { list: document.getElementById('shoppingListTab'), empty: document.getElementById('emptyStateTab') }
        ];

        targets.forEach(target => {
            if (!target.list) return;
            const listEl = target.list;
            const emptyEl = target.empty;

            listEl.innerHTML = '';

            if (Object.keys(this.shoppingList).length === 0) {
                if (emptyEl) emptyEl.style.display = 'block';
                return;
            } else {
                if (emptyEl) emptyEl.style.display = 'none';
            }

            const groups = this.getShoppingListGroups();
            groups.forEach(group => {
                const groupHeader = document.createElement('li');
                groupHeader.className = 'shopping-category-header';
                groupHeader.textContent = group.category;
                listEl.appendChild(groupHeader);

                group.items.forEach(({ productName, data }) => {
                    const item = document.createElement('li');
                    item.className = 'shopping-item';

                    const nameSpan = document.createElement('span');
                    nameSpan.className = 'shopping-item-name';
                    nameSpan.textContent = productName;

                    const qtyContainer = document.createElement('div');
                    qtyContainer.className = 'quantity-control';

                    const decreaseBtn = document.createElement('button');
                    decreaseBtn.className = 'qty-control-btn';
                    decreaseBtn.type = 'button';
                    decreaseBtn.textContent = '−';
                    decreaseBtn.title = 'Réduire';
                    decreaseBtn.setAttribute('aria-label', `Réduire la quantité de ${productName}`);
                    decreaseBtn.addEventListener('click', () => {
                        const currentQty = Number(this.shoppingList[productName].quantity) || 1;
                        if (currentQty > 1) {
                            this.shoppingList[productName].quantity = currentQty - 1;
                        } else {
                            delete this.shoppingList[productName];
                        }
                        this.saveData();
                        this.renderShoppingList();
                        this.updateProductChecks();
                    });

                    const qtyValue = document.createElement('span');
                    qtyValue.className = 'qty-value';
                    qtyValue.textContent = String(data.quantity);

                    const increaseBtn = document.createElement('button');
                    increaseBtn.className = 'qty-control-btn';
                    increaseBtn.type = 'button';
                    increaseBtn.textContent = '+';
                    increaseBtn.title = 'Ajouter';
                    increaseBtn.setAttribute('aria-label', `Augmenter la quantité de ${productName}`);
                    increaseBtn.addEventListener('click', () => {
                        const currentQty = Number(this.shoppingList[productName].quantity) || 1;
                        this.shoppingList[productName].quantity = currentQty + 1;
                        this.saveData();
                        this.renderShoppingList();
                        this.updateProductChecks();
                    });

                    qtyContainer.appendChild(decreaseBtn);
                    qtyContainer.appendChild(qtyValue);
                    qtyContainer.appendChild(increaseBtn);

                    const removeBtn = document.createElement('button');
                    removeBtn.className = 'item-remove';
                    removeBtn.innerHTML = '<i class="fas fa-times"></i>';
                    removeBtn.title = 'Supprimer';
                    removeBtn.setAttribute('aria-label', `Supprimer ${productName} de la liste`);
                    removeBtn.addEventListener('click', () => {
                        this.removeFromShoppingList(productName);
                    });

                    item.appendChild(nameSpan);
                    item.appendChild(qtyContainer);
                    item.appendChild(removeBtn);
                    listEl.appendChild(item);
                });
            });
        });
    }

    removeFromShoppingList(productName) {
        if (this.hasShoppingListEntry(productName)) {
            delete this.shoppingList[productName];
            this.saveData();
            this.renderShoppingList();
            this.updateProductChecks();
        }
    }

    updateProductChecks() {
        document.querySelectorAll('.product-item input[type="checkbox"]').forEach(checkbox => {
            const productName = checkbox.dataset.productName || checkbox.nextElementSibling?.textContent;
            checkbox.checked = this.hasShoppingListEntry(productName);
        });
    }

    // ==================== RECIPE MANAGEMENT ====================

    renderRecipes() {
        const list = document.getElementById('recipesList');
        list.innerHTML = '';

        this.recipes.forEach(recipe => {
            const item = document.createElement('div');
            item.className = 'recipe-item';

            const title = document.createElement('h3');
            title.textContent = recipe.name;

            const ingredientsText = document.createElement('p');
            ingredientsText.className = 'recipe-meta';
            ingredientsText.textContent = `${recipe.ingredients.length} ingrédients`;

            const actions = document.createElement('div');
            actions.className = 'recipe-actions';

            const viewBtn = document.createElement('button');
            viewBtn.className = 'btn-primary btn-small';
            viewBtn.textContent = 'Voir';
            viewBtn.style.flex = '1';
            viewBtn.addEventListener('click', () => {
                this.showRecipeDetails(recipe);
            });

            const editBtn = document.createElement('button');
            editBtn.className = 'recipe-edit btn-small';
            editBtn.innerHTML = '<i class="fas fa-pen"></i> Modifier';
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.editRecipe(recipe);
            });

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'recipe-delete';
            deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
            deleteBtn.title = 'Supprimer cette recette';
            deleteBtn.setAttribute('aria-label', `Supprimer la recette ${recipe.name}`);
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteRecipe(recipe);
            });

            actions.appendChild(viewBtn);
            actions.appendChild(editBtn);
            actions.appendChild(deleteBtn);

            item.appendChild(title);
            item.appendChild(ingredientsText);
            item.appendChild(actions);
            list.appendChild(item);
        });
    }

    addRecipe() {
        const nameInput = document.getElementById('recipeNameInput');
        const name = nameInput.value.trim();

        if (!name) {
            this.showToast('Veuillez entrer un nom de recette');
            return;
        }

        const ingredients = [];
        document.querySelectorAll('.ingredient-input-row').forEach(row => {
            const nameInput = row.querySelector('input:first-child');
            const qtyInput = row.querySelector('.input-qty');
            if (nameInput.value.trim()) {
                ingredients.push({
                    name: nameInput.value.trim(),
                    quantity: qtyInput.value.trim() || '1'
                });
            }
        });

        if (ingredients.length === 0) {
            this.showToast('Veuillez ajouter au moins un ingrédient');
            return;
        }

        const newRecipe = {
            id: Math.max(...this.recipes.map(r => r.id), 0) + 1,
            name: name,
            ingredients: ingredients
        };

        this.recipes.push(newRecipe);
        this.saveData();
        this.renderRecipes();
        this.closeModal(document.getElementById('addRecipeModal'));
    }

    deleteRecipe(recipe) {
        if (confirm(`Supprimer la recette "${recipe.name}" ?`)) {
            this.recipes = this.recipes.filter(r => r.id !== recipe.id);
            this.saveData();
            this.renderRecipes();
        }
    }

    showRecipeDetails(recipe) {
        this.currentRecipeForDetails = recipe;
        this.recipeIngredientsToAdd = [];

        document.getElementById('recipeDetailsTitle').textContent = recipe.name;
        
        const container = document.getElementById('recipeIngredientsList');
        container.innerHTML = '';

        recipe.ingredients.forEach((ingredient, i) => {
            const item = document.createElement('div');
            item.className = 'ingredient-check-item';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `ingredient-${recipe.id}-${i}`;
            checkbox.dataset.ingredientIndex = i;
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    if (!this.recipeIngredientsToAdd.some(i => i.name === ingredient.name)) {
                        this.recipeIngredientsToAdd.push(ingredient);
                    }
                } else {
                    this.recipeIngredientsToAdd = this.recipeIngredientsToAdd.filter(i => i.name !== ingredient.name);
                }
            });

            const label = document.createElement('label');
            label.htmlFor = `ingredient-${recipe.id}-${i}`;
            label.textContent = ingredient.name;

            const qtyBadge = document.createElement('span');
            qtyBadge.className = 'ingredient-qty-badge';
            qtyBadge.textContent = ingredient.quantity;

            item.appendChild(checkbox);
            item.appendChild(label);
            item.appendChild(qtyBadge);
            container.appendChild(item);
        });

        const selectAllButton = document.getElementById('selectAllIngredientsBtn');
        if (selectAllButton) {
            selectAllButton.textContent = 'Tout sélectionner';
        }

        this.openModal('recipeDetailsModal');
    }

    confirmRecipeIngredients() {
        this.recipeIngredientsToAdd.forEach(ingredient => {
            const quantity = this.parseIngredientQuantity(ingredient.quantity);
            this.addToShoppingList(ingredient.name, quantity, 'recipe');
        });
        this.closeModal(document.getElementById('recipeDetailsModal'));
    }

    toggleSelectAllIngredients() {
        const container = document.getElementById('recipeIngredientsList');
        if (!container) return;

        const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]'));
        const allSelected = checkboxes.length > 0 && checkboxes.every(cb => cb.checked);

        checkboxes.forEach(cb => {
            const index = Number(cb.dataset.ingredientIndex);
            const ingredient = this.currentRecipeForDetails?.ingredients[index];
            if (!ingredient) return;

            cb.checked = !allSelected;
            if (cb.checked) {
                if (!this.recipeIngredientsToAdd.some(i => i.name === ingredient.name)) {
                    this.recipeIngredientsToAdd.push(ingredient);
                }
            } else {
                this.recipeIngredientsToAdd = this.recipeIngredientsToAdd.filter(i => i.name !== ingredient.name);
            }
        });

        const selectAllButton = document.getElementById('selectAllIngredientsBtn');
        if (selectAllButton) {
            selectAllButton.textContent = allSelected ? 'Tout sélectionner' : 'Tout désélectionner';
        }
    }

    // ================ CATEGORY EDIT / DELETE ================
    editCategory(index) {
        this.currentEditingCategoryIndex = index;
        const category = this.categories[index];
        document.getElementById('editCategoryInput').value = category.name;
        this.openModal('editCategoryModal');
        document.getElementById('editCategoryInput').focus();
        document.getElementById('editCategoryInput').select();
    }

    saveCategoryEdit() {
        const newName = document.getElementById('editCategoryInput').value.trim();
        if (!newName) { this.showToast('Veuillez entrer un nom de catégorie'); return; }
        if (this.currentEditingCategoryIndex === null) return;
        const category = this.categories[this.currentEditingCategoryIndex];
        const oldName = category.name;
        if (this.categories.some(item => item !== category &&
            this.normalizeProductName(item.name) === this.normalizeProductName(newName))) {
            this.showToast('Une catégorie portant ce nom existe déjà.');
            return;
        }
        category.name = newName;
        Object.values(this.shoppingList).forEach(item => {
            if (item.category === oldName) item.category = newName;
        });
        this.saveData();
        this.renderCategories();
        this.renderProducts();
        this.renderProductsCategorySelect();
        this.renderShoppingList();
        this.closeModal(document.getElementById('editCategoryModal'));
        this.currentEditingCategoryIndex = null;
    }

    deleteCategoryConfirmed() {
        if (this.currentEditingCategoryIndex === null) return;
        const idx = this.currentEditingCategoryIndex;
        if (this.categories.length <= 1) {
            this.showToast('Conservez au moins une catégorie.');
            this.closeModal(document.getElementById('editCategoryModal'));
            this.currentEditingCategoryIndex = null;
            return;
        }
        if (confirm(`Supprimer la catégorie "${this.categories[idx].name}" ?`)) {
            const selectedCategoryId = this.categories[this.currentCategory]?.id;
            const [removedCategory] = this.categories.splice(idx, 1);
            const fallbackCategory = this.categories.find(category => category.id === 'autres') || this.categories[0];
            const existingNames = new Set(fallbackCategory.products.map(product =>
                this.normalizeProductName(product.name)
            ));
            removedCategory.products.forEach(product => {
                if (!existingNames.has(this.normalizeProductName(product.name))) {
                    fallbackCategory.products.push(product);
                    existingNames.add(this.normalizeProductName(product.name));
                }
            });
            Object.values(this.shoppingList).forEach(item => {
                if (item.category === removedCategory.name) item.category = fallbackCategory.name;
            });
            this.currentCategory = selectedCategoryId
                ? this.categories.findIndex(category => category.id === selectedCategoryId)
                : -1;
            if (this.currentCategory < 0 && this.categories.length > 0) this.currentCategory = 0;
            this.saveData();
            this.renderCategories();
            this.renderProducts();
            this.renderProductsCategorySelect();
            this.renderShoppingList();
        }
        this.closeModal(document.getElementById('editCategoryModal'));
        this.currentEditingCategoryIndex = null;
    }

    // ================ RECIPE EDITING (add ingredients) ================
    editRecipe(recipe) {
        this.currentEditingRecipe = recipe;
        const container = document.getElementById('recipeIngredientsEditList');
        container.innerHTML = '';
        recipe.ingredients.forEach(ing => {
            const row = document.createElement('div');
            row.className = 'ingredient-input-row';

            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.className = 'input-field';
            nameInput.value = ing.name;

            const qtyInput = document.createElement('input');
            qtyInput.type = 'text';
            qtyInput.className = 'input-field input-qty';
            qtyInput.value = ing.quantity;

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.innerHTML = '<i class="fas fa-times"></i>';
            removeBtn.setAttribute('aria-label', 'Supprimer cet ingrédient');
            removeBtn.addEventListener('click', () => row.remove());

            row.appendChild(nameInput);
            row.appendChild(qtyInput);
            row.appendChild(removeBtn);
            container.appendChild(row);
        });

        this.openModal('editRecipeModal');
    }

    addIngredientToRecipeRow() {
        const container = document.getElementById('recipeIngredientsEditList');
        const row = document.createElement('div');
        row.className = 'ingredient-input-row';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.placeholder = 'Nom de l\'ingrédient';
        nameInput.className = 'input-field';

        const qtyInput = document.createElement('input');
        qtyInput.type = 'text';
        qtyInput.placeholder = 'Quantité';
        qtyInput.className = 'input-field input-qty';

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.innerHTML = '<i class="fas fa-times"></i>';
        removeBtn.setAttribute('aria-label', 'Supprimer cet ingrédient');
        removeBtn.addEventListener('click', () => row.remove());

        row.appendChild(nameInput);
        row.appendChild(qtyInput);
        row.appendChild(removeBtn);
        container.appendChild(row);

        // Ensure the newly added row is visible and friendly for touch devices
        try {
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (e) {
            // fallback for older browsers
            container.scrollTop = container.scrollHeight;
        }

        nameInput.focus();
    }

    saveEditedRecipe() {
        if (!this.currentEditingRecipe) return;
        const container = document.getElementById('recipeIngredientsEditList');
        const ingredients = [];
        container.querySelectorAll('.ingredient-input-row').forEach(row => {
            const name = row.querySelector('input:first-child').value.trim();
            const qty = row.querySelector('.input-qty').value.trim() || '1';
            if (name) ingredients.push({ name, quantity: qty });
        });
        this.currentEditingRecipe.ingredients = ingredients;
        this.saveData();
        this.renderRecipes();
        this.closeModal(document.getElementById('editRecipeModal'));
        this.currentEditingRecipe = null;
    }

    addIngredientInputRow() {
        const container = document.getElementById('ingredientsList');
        
        const row = document.createElement('div');
        row.className = 'ingredient-input-row';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.placeholder = 'Nom de l\'ingrédient';
        nameInput.className = 'input-field';

        const qtyInput = document.createElement('input');
        qtyInput.type = 'text';
        qtyInput.placeholder = 'Quantité';
        qtyInput.className = 'input-field input-qty';

        const removeBtn = document.createElement('button');
        removeBtn.innerHTML = '<i class="fas fa-times"></i>';
        removeBtn.type = 'button';
        removeBtn.setAttribute('aria-label', 'Supprimer cet ingrédient');
        removeBtn.addEventListener('click', () => {
            row.remove();
        });

        row.appendChild(nameInput);
        row.appendChild(qtyInput);
        row.appendChild(removeBtn);
        container.appendChild(row);

        nameInput.focus();
    }

    // ==================== UTILITY FUNCTIONS ====================

    showToast(message, type = 'error') {
        let toast = document.getElementById('appToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'appToast';
            document.body.appendChild(toast);
        }

        window.clearTimeout(this.toastTimeout);
        toast.className = `app-toast app-toast--${type}`;
        toast.setAttribute('role', type === 'success' ? 'status' : 'alert');
        toast.setAttribute('aria-live', type === 'success' ? 'polite' : 'assertive');
        toast.setAttribute('aria-atomic', 'true');
        toast.setAttribute('aria-hidden', 'false');
        toast.textContent = message;
        window.requestAnimationFrame(() => toast.classList.add('is-visible'));

        this.toastTimeout = window.setTimeout(() => {
            toast.classList.remove('is-visible');
            toast.setAttribute('aria-hidden', 'true');
            this.toastTimeout = window.setTimeout(() => {
                if (!toast.classList.contains('is-visible')) toast.textContent = '';
            }, 200);
        }, 4000);
    }

    handleTabClick(e) {
        const tabBtn = e.target.closest('.tab-btn');
        if (!tabBtn) return;

        const tabName = tabBtn.dataset.tab;

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

        tabBtn.classList.add('active');
        tabBtn.setAttribute('aria-selected', 'true');

        const content = document.getElementById(`${tabName}-tab`);
        if (content) content.classList.add('active');

        this.updateProductsToolbarVisibility(tabName);
        document.body.classList.toggle('products-active', tabName === 'products');

        if (tabName === 'shopping') this.renderShoppingList();
    }

    getShoppingListText() {
        const items = Object.entries(this.shoppingList)
            .map(([name, data]) => `${name} (${data.quantity})`)
            .join('\n');

        return `Auchon — Liste de courses:\n\n${items || 'Aucun produit'}`;
    }

    copyTextFallback(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        try {
            textarea.select();
            return document.execCommand('copy');
        } finally {
            textarea.remove();
        }
    }

    async exportShoppingList() {
        const text = this.getShoppingListText();
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                try {
                    await navigator.clipboard.writeText(text);
                } catch (error) {
                    if (!this.copyTextFallback(text)) throw error;
                }
            } else if (!this.copyTextFallback(text)) {
                throw new Error('Copie indisponible dans ce navigateur');
            }
            this.showToast('Liste copiée dans le presse-papiers.', 'success');
        } catch (error) {
            console.error('Échec de la copie de la liste', error);
            this.showToast('Impossible de copier la liste. Vérifiez les autorisations du navigateur.');
        }
    }

    async shareShoppingList() {
        const text = this.getShoppingListText();
        if (navigator.share) {
            try {
                await navigator.share({ title: 'Auchon', text });
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Échec du partage de la liste', error);
                    this.showToast('Impossible de partager la liste.');
                }
            }
        } else {
            await this.exportShoppingList();
        }
    }
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
    new ShoppingListApp();
});
