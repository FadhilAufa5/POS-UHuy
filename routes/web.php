<?php

use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\BusinessController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InventoryController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\OutletController;
use App\Http\Controllers\PosController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\StockOpnameController;
use App\Http\Controllers\TeamMemberController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('onboarding', [OnboardingController::class, 'show'])->name('onboarding.show');
    Route::post('onboarding', [OnboardingController::class, 'store'])->name('onboarding.store');

    Route::post('businesses/switch', [BusinessController::class, 'switch'])->name('businesses.switch');
    Route::get('businesses/create', [BusinessController::class, 'create'])->name('businesses.create');
    Route::post('businesses', [BusinessController::class, 'store'])->name('businesses.store');

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::patch('notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.mark-read');
    Route::post('notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.mark-all-read');
});

Route::middleware(['auth', 'verified', 'onboarded'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    // Products & Categories
    Route::get('products', [ProductController::class, 'index'])->name('products.index');
    Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
    Route::post('products', [ProductController::class, 'store'])->name('products.store');
    Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');
    Route::patch('products/{product}', [ProductController::class, 'update'])->name('products.update');
    Route::patch('products/{product}/archive', [ProductController::class, 'archive'])->name('products.archive');
    Route::patch('products/{product}/restore', [ProductController::class, 'restore'])->name('products.restore');

    Route::get('categories', [CategoryController::class, 'index'])->name('categories.index');
    Route::post('categories', [CategoryController::class, 'store'])->name('categories.store');
    Route::patch('categories/{category}', [CategoryController::class, 'update'])->name('categories.update');
    Route::delete('categories/{category}', [CategoryController::class, 'destroy'])->name('categories.destroy');

    // Inventory & Stock Opname
    Route::get('inventory', [InventoryController::class, 'index'])->name('inventory.index');
    Route::post('inventory/stock-in', [InventoryController::class, 'stockIn'])->name('inventory.stock-in');
    Route::post('inventory/adjust', [InventoryController::class, 'adjust'])->name('inventory.adjust');
    Route::patch('inventory/min-stock', [InventoryController::class, 'updateMinStock'])->name('inventory.min-stock');
    Route::get('inventory/movements', [InventoryController::class, 'movements'])->name('inventory.movements');

    Route::get('inventory/opnames', [StockOpnameController::class, 'index'])->name('inventory.opnames.index');
    Route::get('inventory/opnames/create', [StockOpnameController::class, 'create'])->name('inventory.opnames.create');
    Route::post('inventory/opnames', [StockOpnameController::class, 'store'])->name('inventory.opnames.store');
    Route::get('inventory/opnames/{opname}', [StockOpnameController::class, 'show'])->name('inventory.opnames.show');
    Route::post('inventory/opnames/{opname}/complete', [StockOpnameController::class, 'complete'])->name('inventory.opnames.complete');
    Route::post('inventory/opnames/{opname}/cancel', [StockOpnameController::class, 'cancel'])->name('inventory.opnames.cancel');

    // POS, Sales & Customers
    Route::get('pos', [PosController::class, 'index'])->name('pos.index');
    Route::post('pos/checkout', [PosController::class, 'checkout'])->name('pos.checkout');

    Route::get('sales', [SaleController::class, 'index'])->name('sales.index');
    Route::get('sales/{sale}', [SaleController::class, 'show'])->name('sales.show');
    Route::get('sales/{sale}/receipt', [SaleController::class, 'receipt'])->name('sales.receipt');

    Route::get('customers', [CustomerController::class, 'index'])->name('customers.index');
    Route::post('customers', [CustomerController::class, 'store'])->name('customers.store');
    Route::patch('customers/{customer}', [CustomerController::class, 'update'])->name('customers.update');
    Route::delete('customers/{customer}', [CustomerController::class, 'destroy'])->name('customers.destroy');

    // Workspace & Access
    Route::get('outlets', [OutletController::class, 'index'])->name('outlets.index');
    Route::post('outlets', [OutletController::class, 'store'])->name('outlets.store');
    Route::patch('outlets/{outlet}', [OutletController::class, 'update'])->name('outlets.update');
    Route::patch('outlets/{outlet}/primary', [OutletController::class, 'setPrimary'])->name('outlets.primary');
    Route::delete('outlets/{outlet}', [OutletController::class, 'destroy'])->name('outlets.destroy');

    Route::get('team', [TeamMemberController::class, 'index'])->name('team.index');
    Route::post('team', [TeamMemberController::class, 'store'])->name('team.store');
    Route::patch('team/{membership}', [TeamMemberController::class, 'update'])->name('team.update');
    Route::delete('team/{membership}', [TeamMemberController::class, 'destroy'])->name('team.destroy');

    Route::get('roles', [RoleController::class, 'index'])->name('roles.index');
    Route::get('audit-logs', [AuditLogController::class, 'index'])->name('audit-logs.index');
});

require __DIR__.'/settings.php';
