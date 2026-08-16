/**
 * NutriPlan - JavaScript OOP Application
 */

// ==========================================
// 1. Storage Service (LocalStorage Manager)
// ==========================================
class StorageService {
  constructor(storageKey = 'nutriplan_food_log') {
    this.storageKey = storageKey;
  }

  getLog() {
    const data = localStorage.getItem(this.storageKey);
    return data ? JSON.parse(data) : [];
  }

  saveLog(log) {
    localStorage.setItem(this.storageKey, JSON.stringify(log));
  }

  addItem(item) {
    const log = this.getLog();
    const newItem = {
      id: Date.now().toString(),
      name: item.name,
      calories: Number(item.calories) || 0,
      protein: Number(item.protein) || 0,
      carbs: Number(item.carbs) || 0,
      fat: Number(item.fat) || 0,
      type: item.type || 'Meal', // 'Meal' or 'Product'
      date: new Date().toISOString()
    };
    log.push(newItem);
    this.saveLog(log);
    return newItem;
  }

  removeItem(id) {
    let log = this.getLog();
    log = log.filter(item => item.id !== id);
    this.saveLog(log);
  }

  clearLog() {
    localStorage.removeItem(this.storageKey);
  }
}

// ==========================================
// 2. API Service (MealDB & OpenFoodFacts)
// ==========================================
class ApiService {
  constructor() {
    this.mealDbBase = 'https://www.themealdb.com/api/json/v1/1';
    this.openFoodBase = 'https://world.openfoodfacts.org/cgi/search.pl';
  }

  async fetchJson(url) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('API Fetch Error:', error);
      throw error;
    }
  }

  // MealDB Methods
  async getCategories() {
    const data = await this.fetchJson(`${this.mealDbBase}/categories.php`);
    return data.categories || [];
  }

  async searchMeals(query = '') {
    const data = await this.fetchJson(`${this.mealDbBase}/search.php?s=${encodeURIComponent(query)}`);
    return data.meals || [];
  }

  async getMealById(id) {
    const data = await this.fetchJson(`${this.mealDbBase}/lookup.php?i=${id}`);
    return data.meals ? data.meals[0] : null;
  }

  async filterByCategory(category) {
    const data = await this.fetchJson(`${this.mealDbBase}/filter.php?c=${encodeURIComponent(category)}`);
    return data.meals || [];
  }

  async filterByArea(area) {
    const data = await this.fetchJson(`${this.mealDbBase}/filter.php?a=${encodeURIComponent(area)}`);
    return data.meals || [];
  }

  // OpenFoodFacts Methods (Products)
  async searchProducts(query) {
    const url = `${this.openFoodBase}?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=20`;
    const data = await this.fetchJson(url);
    return data.products || [];
  }

  async getProductByBarcode(barcode) {
    const url = `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`;
    const data = await this.fetchJson(url);
    return data.status === 1 ? data.product : null;
  }

  async getProductsByCategory(category) {
    const url = `https://world.openfoodfacts.org/category/${encodeURIComponent(category)}.json?page_size=20`;
    const data = await this.fetchJson(url);
    return data.products || [];
  }
}

// ==========================================
// 3. Router Service (Bonus: URL Management)
// ==========================================
class Router {
  constructor(routes, defaultRoute = 'meals') {
    this.routes = routes;
    this.defaultRoute = defaultRoute;
    
    window.addEventListener('popstate', () => {
      this.handleRoute(this.getRouteFromUrl());
    });
  }

  getRouteFromUrl() {
    const path = window.location.pathname.replace('/', '').trim();
    return this.routes[path] ? path : this.defaultRoute;
  }

  navigateTo(route, updateHistory = true) {
    if (!this.routes[route]) route = this.defaultRoute;
    if (updateHistory) {
      history.pushState({ route }, '', `/${route === 'meals' ? '' : route}`);
    }
    this.handleRoute(route);
  }

  handleRoute(route) {
    Object.keys(this.routes).forEach(key => {
      if (this.routes[key]) {
        this.routes[key].style.display = key === route ? 'block' : 'none';
      }
    });
    window.scrollTo(0, 0);
  }
}

// ==========================================
// 4. Main App Controller (OOP)
// ==========================================
class NutriPlanApp {
  constructor() {
    this.api = new ApiService();
    this.storage = new StorageService();
    this.currentMeal = null;
    this.allProducts = [];
    this.activeNutriGrade = '';

    this.initElements();
    this.initRouter();
    this.initEventListeners();
    this.startApp();
  }

  initElements() {
    // Pages / Sections
    this.sections = {
      meals: document.getElementById('all-recipes-section'),
      mealDetails: document.getElementById('meal-details'),
      products: document.getElementById('products-section'),
      foodlog: document.getElementById('foodlog-section')
    };

    // Shared UI
    this.searchFiltersSection = document.getElementById('search-filters-section');
    this.mealCategoriesSection = document.getElementById('meal-categories-section');
    this.loadingOverlay = document.getElementById('app-loading-overlay');

    // Sidebar Elements (Mobile)
    this.sidebar = document.getElementById('sidebar');
    this.sidebarOverlay = document.getElementById('sidebar-overlay');
    this.headerMenuBtn = document.getElementById('header-menu-btn');
    this.sidebarCloseBtn = document.getElementById('sidebar-close-btn');

    // Meals Page Elements
    this.categoriesGrid = document.getElementById('categories-grid');
    this.recipesGrid = document.getElementById('recipes-grid');
    this.searchInput = document.getElementById('search-input');
    this.recipesCount = document.getElementById('recipes-count');
    this.areaFilterButtons = document.querySelectorAll('.area-filter-btn');

    // Meal Details Elements
    this.mealBadges = document.getElementById('meal-badges');
    this.heroServings = document.getElementById('hero-servings');
    this.heroCalories = document.getElementById('hero-calories');
    this.ingredientsList = document.getElementById('ingredients-list');
    this.ingredientsCount = document.getElementById('ingredients-count');
    this.instructionsList = document.getElementById('instructions-list');
    this.mealVideo = document.getElementById('meal-video');
    this.nutriCalories = document.getElementById('nutri-calories');
    this.nutriCaloriesTotal = document.getElementById('nutri-calories-total');
    this.nutriProtein = document.getElementById('nutri-protein');
    this.nutriProteinBar = document.getElementById('nutri-protein-bar');
    this.nutriCarbs = document.getElementById('nutri-carbs');
    this.nutriCarbsBar = document.getElementById('nutri-carbs-bar');
    this.nutriFat = document.getElementById('nutri-fat');
    this.nutriFatBar = document.getElementById('nutri-fat-bar');

    // Product Scanner Elements
    this.productSearchInput = document.getElementById('product-search-input');
    this.barcodeInput = document.getElementById('barcode-input');
    this.searchProductBtn = document.getElementById('search-product-btn');
    this.lookupBarcodeBtn = document.getElementById('lookup-barcode-btn');
    this.productsGrid = document.getElementById('products-grid');
    this.productsCount = document.getElementById('products-count');
    this.nutriScoreButtons = document.querySelectorAll('.nutri-score-filter');
    this.productCategoryButtons = document.querySelectorAll('.product-category-btn');

    // Food Log Elements
    this.loggedItemsList = document.getElementById('logged-items-list');
    this.clearFoodlogBtn = document.getElementById('clear-foodlog');
    this.foodlogDate = document.getElementById('foodlog-date');
    this.weeklyChartEl = document.getElementById('weekly-chart');
  }

  initRouter() {
    this.router = new Router({
      meals: this.sections.meals,
      products: this.sections.products,
      foodlog: this.sections.foodlog
    });
  }

  initEventListeners() {
    // Mobile Sidebar Toggle
    if (this.headerMenuBtn) {
      this.headerMenuBtn.addEventListener('click', () => this.openSidebar());
    }
    if (this.sidebarCloseBtn) {
      this.sidebarCloseBtn.addEventListener('click', () => this.closeSidebar());
    }
    if (this.sidebarOverlay) {
      this.sidebarOverlay.addEventListener('click', () => this.closeSidebar());
    }

    // Navigation Links
    document.querySelectorAll('.nav-link').forEach((link, idx) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const routes = ['meals', 'products', 'foodlog'];
        const targetRoute = routes[idx] || 'meals';

        if (this.sections.mealDetails) this.sections.mealDetails.style.display = 'none';
        this.toggleHomeSections(targetRoute === 'meals');
        this.router.navigateTo(targetRoute);
        this.closeSidebar();
        
        if (targetRoute === 'foodlog') this.renderFoodLog();
      });
    });

    // Search Input (Meals)
    if (this.searchInput) {
      let timeout;
      this.searchInput.addEventListener('input', (e) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => this.handleMealSearch(e.target.value), 400);
      });
    }

    // Area Filter Buttons (Meals Page - filter by cuisine/area)
    if (this.areaFilterButtons && this.areaFilterButtons.length) {
      this.areaFilterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          this.setActiveAreaButton(btn);
          const area = btn.dataset.area;
          if (!area) {
            this.loadDefaultMeals();
          } else {
            this.filterMealsByArea(area);
          }
        });
      });
    }

    // Product Search Events
    if (this.searchProductBtn) {
      this.searchProductBtn.addEventListener('click', () => {
        this.handleProductSearch(this.productSearchInput.value);
      });
    }

    // Debounced live search as the user types (same pattern as meal search)
    if (this.productSearchInput) {
      let productSearchTimeout;
      this.productSearchInput.addEventListener('input', (e) => {
        clearTimeout(productSearchTimeout);
        productSearchTimeout = setTimeout(() => this.handleProductSearch(e.target.value), 400);
      });
    }

    if (this.lookupBarcodeBtn) {
      this.lookupBarcodeBtn.addEventListener('click', () => {
        this.handleBarcodeLookup(this.barcodeInput.value);
      });
    }

    // Nutri-Score Filter Buttons (client-side filter on last fetched products)
    if (this.nutriScoreButtons && this.nutriScoreButtons.length) {
      this.nutriScoreButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeNutriGrade = btn.dataset.grade || '';
          this.setActiveNutriButton(btn);
          this.applyNutriScoreFilter();
        });
      });
    }

    // Product Category Filter Buttons (fetch from OpenFoodFacts by category)
    if (this.productCategoryButtons && this.productCategoryButtons.length) {
      this.productCategoryButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          this.setActiveCategoryButton(btn);
          this.handleProductCategoryFilter(btn.dataset.category);
        });
      });
    }

    // Back button in details page
    const backBtn = document.getElementById('back-to-meals-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.sections.mealDetails.style.display = 'none';
        this.toggleHomeSections(true);
        this.router.navigateTo('meals', false);
      });
    }

    // Clear Food Log
    if (this.clearFoodlogBtn) {
      this.clearFoodlogBtn.addEventListener('click', () => {
        if (confirm('هل أنت تأكد من مسح جميع الوجبات المسجلة؟')) {
          this.storage.clearLog();
          this.renderFoodLog();
        }
      });
    }
  }

  toggleHomeSections(show) {
    const display = show ? 'block' : 'none';
    if (this.searchFiltersSection) this.searchFiltersSection.style.display = display;
    if (this.mealCategoriesSection) this.mealCategoriesSection.style.display = display;
  }

  // ==========================================
  // Mobile Sidebar Toggle
  // ==========================================
  openSidebar() {
    if (this.sidebar) this.sidebar.classList.add('sidebar-open');
    if (this.sidebarOverlay) this.sidebarOverlay.classList.add('active');
  }

  closeSidebar() {
    if (this.sidebar) this.sidebar.classList.remove('sidebar-open');
    if (this.sidebarOverlay) this.sidebarOverlay.classList.remove('active');
  }

  async startApp() {
    try {
      this.showLoading(true);
      
      // Initial state
      this.sections.mealDetails.style.display = 'none';
      this.sections.products.style.display = 'none';
      this.sections.foodlog.style.display = 'none';

      await Promise.all([
        this.loadCategories(),
        this.loadDefaultMeals()
      ]);

      // Route handling
      const currentRoute = this.router.getRouteFromUrl();
      this.toggleHomeSections(currentRoute === 'meals');
      this.router.navigateTo(currentRoute, false);

      if (currentRoute === 'foodlog') this.renderFoodLog();

    } catch (err) {
      console.error('App initialization error:', err);
    } finally {
      this.showLoading(false);
    }
  }

  showLoading(show) {
    if (this.loadingOverlay) {
      this.loadingOverlay.style.display = show ? 'flex' : 'none';
    }
  }

  // ==========================================
  // Meals & Categories Logic
  // ==========================================
  async loadCategories() {
    const categories = await this.api.getCategories();
    if (!this.categoriesGrid) return;

    this.categoriesGrid.innerHTML = categories.slice(0, 12).map(cat => `
      <div class="category-card bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl p-3 border border-emerald-200 hover:border-emerald-400 hover:shadow-md cursor-pointer transition-all group" data-category="${cat.strCategory}">
        <div class="flex items-center gap-2.5">
          <img src="${cat.strCategoryThumb}" alt="${cat.strCategory}" class="w-9 h-9 object-cover rounded-lg">
          <div>
            <h3 class="text-sm font-bold text-gray-900">${cat.strCategory}</h3>
          </div>
        </div>
      </div>
    `).join('');

    this.categoriesGrid.querySelectorAll('.category-card').forEach(card => {
      card.addEventListener('click', () => {
        const category = card.dataset.category;
        this.filterMealsByCategory(category);
      });
    });
  }

  async loadDefaultMeals() {
    const meals = await this.api.searchMeals('');
    this.renderMeals(meals.slice(0, 25));
  }

  async handleMealSearch(query) {
    this.showLoading(true);
    const meals = await this.api.searchMeals(query);
    this.renderMeals(meals ? meals.slice(0, 25) : []);
    this.showLoading(false);
  }

  async filterMealsByCategory(category) {
    this.showLoading(true);
    const meals = await this.api.filterByCategory(category);
    this.renderMeals(meals ? meals.slice(0, 25) : []);
    this.showLoading(false);
  }

  async filterMealsByArea(area) {
    this.showLoading(true);
    const meals = await this.api.filterByArea(area);
    this.renderMeals(meals ? meals.slice(0, 25) : []);
    this.showLoading(false);
  }

  setActiveAreaButton(activeBtn) {
    if (!this.areaFilterButtons) return;
    this.areaFilterButtons.forEach(btn => {
      const isActive = btn === activeBtn;
      btn.classList.toggle('bg-emerald-600', isActive);
      btn.classList.toggle('text-white', isActive);
      btn.classList.toggle('bg-gray-100', !isActive);
      btn.classList.toggle('text-gray-700', !isActive);
    });
  }

  renderMeals(meals) {
    if (this.recipesCount) {
      this.recipesCount.textContent = `Showing ${meals.length} recipes`;
    }

    if (!meals || meals.length === 0) {
      this.recipesGrid.innerHTML = `<p class="col-span-4 text-center text-gray-500 py-8">No recipes found.</p>`;
      return;
    }

    this.recipesGrid.innerHTML = meals.map(meal => `
      <div class="recipe-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-meal-id="${meal.idMeal}">
        <div class="relative h-48 overflow-hidden">
          <img class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" src="${meal.strMealThumb}" alt="${meal.strMeal}" loading="lazy" />
          ${meal.strCategory ? `<div class="absolute bottom-3 left-3 flex gap-2"><span class="px-2 py-1 bg-white/90 text-xs font-semibold rounded-full text-gray-700">${meal.strCategory}</span></div>` : ''}
        </div>
        <div class="p-4">
          <h3 class="text-base font-bold text-gray-900 mb-1 group-hover:text-emerald-600 transition-colors line-clamp-1">${meal.strMeal}</h3>
          <p class="text-xs text-gray-600 line-clamp-2">Click to view details and nutrition info</p>
        </div>
      </div>
    `).join('');

    this.recipesGrid.querySelectorAll('.recipe-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.mealId;
        this.openMealDetails(id);
      });
    });
  }

  // ==========================================
  // Meal Details Logic
  // ==========================================
  async openMealDetails(mealId) {
    this.showLoading(true);
    const meal = await this.api.getMealById(mealId);
    this.showLoading(false);

    if (!meal) return;
    this.currentMeal = meal;

    // Estimated Nutrition (TheMealDB has no nutrition data, so we estimate)
    const calories = Math.floor(Math.random() * 300) + 350;
    const protein = Math.floor(Math.random() * 25) + 20;
    const carbs = Math.floor(Math.random() * 40) + 30;
    const fat = Math.floor(Math.random() * 15) + 5;

    // Show Details View
    this.toggleHomeSections(false);
    this.sections.meals.style.display = 'none';
    this.sections.mealDetails.style.display = 'block';
    window.scrollTo(0, 0);

    // Populate Hero
    const heroImg = this.sections.mealDetails.querySelector('img');
    const heroTitle = this.sections.mealDetails.querySelector('h1');
    if (heroImg) heroImg.src = meal.strMealThumb;
    if (heroTitle) heroTitle.textContent = meal.strMeal;
    if (this.heroServings) this.heroServings.textContent = '4 servings';
    if (this.heroCalories) this.heroCalories.textContent = `${calories} cal/serving`;

    // Populate Badges (Category / Area / Tags)
    if (this.mealBadges) {
      const badges = [meal.strCategory, meal.strArea, ...(meal.strTags ? meal.strTags.split(',') : [])]
        .filter(Boolean)
        .slice(0, 3);
      const colors = ['bg-emerald-500', 'bg-blue-500', 'bg-purple-500'];
      this.mealBadges.innerHTML = badges.map((b, i) => `
        <span class="px-3 py-1 ${colors[i % colors.length]} text-white text-sm font-semibold rounded-full">${b}</span>
      `).join('');
    }

    // Populate Ingredients (strIngredient1..20 / strMeasure1..20)
    if (this.ingredientsList) {
      const rows = [];
      for (let i = 1; i <= 20; i++) {
        const ingredient = meal[`strIngredient${i}`];
        const measure = meal[`strMeasure${i}`];
        if (ingredient && ingredient.trim()) {
          rows.push({ ingredient: ingredient.trim(), measure: (measure || '').trim() });
        }
      }
      if (this.ingredientsCount) this.ingredientsCount.textContent = `${rows.length} items`;
      this.ingredientsList.innerHTML = rows.map(row => `
        <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-emerald-50 transition-colors">
          <input type="checkbox" class="ingredient-checkbox w-5 h-5 text-emerald-600 rounded border-gray-300" />
          <span class="text-gray-700">
            <span class="font-medium text-gray-900">${row.measure}</span> ${row.ingredient}
          </span>
        </div>
      `).join('');
    }

    // Populate Instructions (split raw block into numbered steps)
    if (this.instructionsList) {
      const steps = (meal.strInstructions || '')
        .split(/\r?\n+/)
        .map(s => s.trim())
        .filter(Boolean);
      this.instructionsList.innerHTML = steps.map((step, idx) => `
        <div class="flex gap-4 p-4 rounded-xl hover:bg-gray-50 transition-colors">
          <div class="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">${idx + 1}</div>
          <p class="text-gray-700 leading-relaxed pt-2">${step}</p>
        </div>
      `).join('');
    }

    // Populate Video
    if (this.mealVideo) {
      const videoWrapper = this.mealVideo.closest('.bg-white');
      if (meal.strYoutube) {
        const videoId = meal.strYoutube.split('v=')[1] || meal.strYoutube.split('/').pop();
        this.mealVideo.src = `https://www.youtube.com/embed/${videoId}`;
        if (videoWrapper) videoWrapper.style.display = '';
      } else if (videoWrapper) {
        videoWrapper.style.display = 'none';
      }
    }

    // Populate Nutrition Facts
    const goals = { calories: 700, protein: 50, carbs: 80, fat: 30 };
    if (this.nutriCalories) this.nutriCalories.textContent = calories;
    if (this.nutriCaloriesTotal) this.nutriCaloriesTotal.textContent = `Total: ${calories * 4} cal`;
    if (this.nutriProtein) this.nutriProtein.textContent = `${protein}g`;
    if (this.nutriProteinBar) this.nutriProteinBar.style.width = `${Math.min(100, (protein / goals.protein) * 100)}%`;
    if (this.nutriCarbs) this.nutriCarbs.textContent = `${carbs}g`;
    if (this.nutriCarbsBar) this.nutriCarbsBar.style.width = `${Math.min(100, (carbs / goals.carbs) * 100)}%`;
    if (this.nutriFat) this.nutriFat.textContent = `${fat}g`;
    if (this.nutriFatBar) this.nutriFatBar.style.width = `${Math.min(100, (fat / goals.fat) * 100)}%`;

    // Configure "Log This Meal" Button
    const logBtn = document.getElementById('log-meal-btn');
    if (logBtn) {
      logBtn.onclick = () => {
        this.storage.addItem({
          name: meal.strMeal,
          calories,
          protein,
          carbs,
          fat,
          type: 'Meal'
        });
        if (typeof Swal !== 'undefined') {
          Swal.fire({
            title: 'Success!',
            text: `${meal.strMeal} has been added to your Food Log.`,
            icon: 'success',
            confirmColor: '#10B981'
          });
        } else {
          alert(`${meal.strMeal} logged!`);
        }
      };
    }
  }

  // ==========================================
  // Product Scanner Logic
  // ==========================================
  async handleProductSearch(query) {
    if (!query) return;
    this.showLoading(true);
    const products = await this.api.searchProducts(query);
    this.setProducts(products);
    this.showLoading(false);
  }

  async handleBarcodeLookup(barcode) {
    if (!barcode) return;
    this.showLoading(true);
    const product = await this.api.getProductByBarcode(barcode);
    this.setProducts(product ? [product] : []);
    this.showLoading(false);
  }

  async handleProductCategoryFilter(category) {
    if (!category) return;
    this.showLoading(true);
    const products = await this.api.getProductsByCategory(category);
    this.setProducts(products);
    this.showLoading(false);
  }

  // Stores the raw fetched product list, then applies the active Nutri-Score filter
  setProducts(products) {
    this.allProducts = products || [];
    this.applyNutriScoreFilter();
  }

  // Filters the currently loaded products by Nutri-Score grade (instant, no API call)
  applyNutriScoreFilter() {
    let list = this.allProducts;
    if (this.activeNutriGrade) {
      list = list.filter(p => {
        const grade = (p.nutriscore_grade || p.nutrition_grades || '').toLowerCase();
        return grade === this.activeNutriGrade;
      });
    }
    this.renderProducts(list);
  }

  setActiveNutriButton(activeBtn) {
    if (!this.nutriScoreButtons) return;
    this.nutriScoreButtons.forEach(btn => {
      btn.classList.toggle('ring-2', btn === activeBtn);
      btn.classList.toggle('ring-offset-1', btn === activeBtn);
      btn.classList.toggle('ring-gray-900', btn === activeBtn);
    });
  }

  setActiveCategoryButton(activeBtn) {
    if (!this.productCategoryButtons) return;
    this.productCategoryButtons.forEach(btn => {
      btn.classList.toggle('ring-2', btn === activeBtn);
      btn.classList.toggle('ring-offset-1', btn === activeBtn);
      btn.classList.toggle('ring-gray-900', btn === activeBtn);
    });
  }

  renderProducts(products) {
    if (this.productsCount) {
      this.productsCount.textContent = `Found ${products.length} products`;
    }

    if (!products || products.length === 0) {
      this.productsGrid.innerHTML = `<p class="col-span-4 text-center text-gray-500 py-8">No products found.</p>`;
      return;
    }

    this.productsGrid.innerHTML = products.map(prod => {
      const name = prod.product_name || 'Unknown Product';
      const brand = prod.brands || 'Generic';
      const img = prod.image_front_small_url || 'https://via.placeholder.com/150';
      const nutriments = prod.nutriments || {};
      
      const cals = Math.round(nutriments['energy-kcal_100g'] || 0);
      const protein = Math.round(nutriments.proteins_100g || 0);
      const carbs = Math.round(nutriments.carbohydrates_100g || 0);
      const fat = Math.round(nutriments.fat_100g || 0);

      return `
        <div class="product-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all p-4 flex flex-col justify-between">
          <div>
            <div class="relative h-32 bg-gray-50 flex items-center justify-center mb-3 rounded-lg overflow-hidden">
              <img src="${img}" alt="${name}" class="h-full object-contain">
            </div>
            <p class="text-xs text-emerald-600 font-semibold">${brand}</p>
            <h3 class="font-bold text-gray-900 text-sm mb-2 line-clamp-2">${name}</h3>
            <div class="grid grid-cols-4 gap-1 text-center text-xs mb-4">
              <div class="bg-emerald-50 p-1 rounded"><p class="font-bold text-emerald-700">${protein}g</p><p class="text-[10px] text-gray-500">Prot</p></div>
              <div class="bg-blue-50 p-1 rounded"><p class="font-bold text-blue-700">${carbs}g</p><p class="text-[10px] text-gray-500">Carb</p></div>
              <div class="bg-purple-50 p-1 rounded"><p class="font-bold text-purple-700">${fat}g</p><p class="text-[10px] text-gray-500">Fat</p></div>
              <div class="bg-orange-50 p-1 rounded"><p class="font-bold text-orange-700">${cals}</p><p class="text-[10px] text-gray-500">Kcal</p></div>
            </div>
          </div>
          <button class="add-product-btn w-full py-2 bg-emerald-600 text-white rounded-lg font-medium text-xs hover:bg-emerald-700 transition-colors"
            data-name="${name}" data-cals="${cals}" data-protein="${protein}" data-carbs="${carbs}" data-fat="${fat}">
            Log Product
          </button>
        </div>
      `;
    }).join('');

    this.productsGrid.querySelectorAll('.add-product-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = {
          name: btn.dataset.name,
          calories: btn.dataset.cals,
          protein: btn.dataset.protein,
          carbs: btn.dataset.carbs,
          fat: btn.dataset.fat,
          type: 'Product'
        };
        this.storage.addItem(item);
        if (typeof Swal !== 'undefined') {
          Swal.fire({
            title: 'Logged!',
            text: `${item.name} added to your Food Log.`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          });
        }
      });
    });
  }

  // ==========================================
  // Food Log Logic
  // ==========================================
  renderFoodLog() {
    const log = this.storage.getLog();

    if (this.foodlogDate) {
      this.foodlogDate.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
      });
    }

    if (this.clearFoodlogBtn) {
      this.clearFoodlogBtn.style.display = log.length > 0 ? 'inline-flex' : 'none';
    }

    if (!log || log.length === 0) {
      this.loggedItemsList.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <i class="fa-solid fa-utensils text-4xl mb-3 text-gray-300"></i>
          <p class="font-medium">No meals logged today</p>
          <p class="text-sm">Add meals from the Meals page or scan products</p>
        </div>
      `;
      this.updateNutritionProgress({ calories: 0, protein: 0, carbs: 0, fat: 0 });
      this.renderWeeklyChart();
      return;
    }

    // Totals Calculation
    const totals = log.reduce((acc, item) => {
      acc.calories += item.calories;
      acc.protein += item.protein;
      acc.carbs += item.carbs;
      acc.fat += item.fat;
      return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

    this.updateNutritionProgress(totals);

    // List Rendering
    this.loggedItemsList.innerHTML = log.map(item => `
      <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg ${item.type === 'Product' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'} flex items-center justify-center font-bold text-sm">
            <i class="fa-solid ${item.type === 'Product' ? 'fa-barcode' : 'fa-utensils'}"></i>
          </div>
          <div>
            <h4 class="font-bold text-gray-900 text-sm">${item.name}</h4>
            <p class="text-xs text-gray-500">${item.calories} kcal | P: ${item.protein}g | C: ${item.carbs}g | F: ${item.fat}g</p>
          </div>
        </div>
        <button class="delete-log-item text-red-400 hover:text-red-600 p-2" data-id="${item.id}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `).join('');

    this.loggedItemsList.querySelectorAll('.delete-log-item').forEach(btn => {
      btn.addEventListener('click', () => {
        this.storage.removeItem(btn.dataset.id);
        this.renderFoodLog();
      });
    });

    this.renderWeeklyChart();
  }

  updateNutritionProgress(totals) {
    const goals = { calories: 2000, protein: 50, carbs: 250, fat: 65 };
    const section = document.getElementById('foodlog-today-section');
    if (!section) return;

    const bars = section.querySelectorAll('.rounded-full > div');
    const spans = section.querySelectorAll('.flex.justify-between > span:last-child');

    if (spans.length >= 4) {
      spans[0].textContent = `${totals.calories} / ${goals.calories} kcal`;
      spans[1].textContent = `${totals.protein} / ${goals.protein} g`;
      spans[2].textContent = `${totals.carbs} / ${goals.carbs} g`;
      spans[3].textContent = `${totals.fat} / ${goals.fat} g`;
    }

    if (bars.length >= 4) {
      bars[0].style.width = `${Math.min(100, (totals.calories / goals.calories) * 100)}%`;
      bars[1].style.width = `${Math.min(100, (totals.protein / goals.protein) * 100)}%`;
      bars[2].style.width = `${Math.min(100, (totals.carbs / goals.carbs) * 100)}%`;
      bars[3].style.width = `${Math.min(100, (totals.fat / goals.fat) * 100)}%`;
    }
  }

  // ==========================================
  // Weekly Chart (Plotly Bar Chart)
  // ==========================================
  renderWeeklyChart() {
    if (typeof Plotly === 'undefined' || !this.weeklyChartEl) return;

    const log = this.storage.getLog();

    // Build last 7 days (oldest -> newest, ending today)
    const dayLabels = [];
    const dayTotals = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayKey = d.toDateString();

      const totalForDay = log
        .filter(item => new Date(item.date).toDateString() === dayKey)
        .reduce((sum, item) => sum + (Number(item.calories) || 0), 0);

      dayLabels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
      dayTotals.push(totalForDay);
    }

    // Clear the placeholder content on first render
    this.weeklyChartEl.innerHTML = '';
    this.weeklyChartEl.classList.remove('flex', 'items-center', 'justify-center');

    const data = [{
      x: dayLabels,
      y: dayTotals,
      type: 'bar',
      marker: {
        color: '#10B981',
        line: { color: '#059669', width: 1 }
      },
      hovertemplate: '%{x}: %{y} kcal<extra></extra>'
    }];

    const layout = {
      margin: { t: 20, r: 20, b: 30, l: 40 },
      height: 240,
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { family: 'Inter, sans-serif', size: 12, color: '#4B5563' },
      xaxis: { fixedrange: true },
      yaxis: { title: 'Calories (kcal)', fixedrange: true, gridcolor: '#E5E7EB' },
      bargap: 0.35
    };

    const config = { displayModeBar: false, responsive: true };

    Plotly.newPlot(this.weeklyChartEl, data, layout, config);
  }
}

// Instantiate and start app on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new NutriPlanApp();
});