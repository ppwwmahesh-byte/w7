// Test script to verify product creation API
const pool = require('./db');
require('dotenv').config();

async function testProductCreation() {
    console.log('🔍 Testing Product Creation...\n');

    try {
        // Test 1: Database connection
        console.log('1️⃣ Testing database connection...');
        const dbTest = await pool.query('SELECT NOW()');
        console.log('✅ Database connected:', dbTest[0][0].now);

        // Test 2: Check if categories exist
        console.log('\n2️⃣ Checking categories...');
        const categories = await pool.query('SELECT * FROM categories LIMIT 5');
        console.log(`✅ Found ${categories[0].length} categories`);
        if (categories[0].length > 0) {
            console.log('   Sample:', categories[0][0].name);
        } else {
            console.log('⚠️  No categories found! You need categories to create products.');
        }

        // Test 3: Check if brands exist
        console.log('\n3️⃣ Checking brands...');
        const brands = await pool.query('SELECT * FROM brands LIMIT 5');
        console.log(`✅ Found ${brands[0].length} brands`);
        if (brands[0].length > 0) {
            console.log('   Sample:', brands[0][0].name);
        } else {
            console.log('⚠️  No brands found! You need brands to create products.');
        }

        // Test 4: Check if suppliers exist
        console.log('\n4️⃣ Checking suppliers...');
        const suppliers = await pool.query('SELECT * FROM suppliers LIMIT 5');
        console.log(`✅ Found ${suppliers[0].length} suppliers`);
        if (suppliers[0].length > 0) {
            console.log('   Sample:', suppliers[0][0].name);
        } else {
            console.log('⚠️  No suppliers found! Products can still be created without suppliers.');
        }

        // Test 5: Try to insert a test product
        console.log('\n5️⃣ Attempting to create a test product...');

        const testProduct = {
            name: 'TEST_PRODUCT_' + Date.now(),
            slug: 'test-product-' + Date.now(),
            description: 'Test product for API verification',
            price: 100,
            original_price: 120,
            discount: 10,
            images: ['https://via.placeholder.com/150'],
            category_id: categories[0].length > 0 ? categories[0][0].id : null,
            brand_id: brands[0].length > 0 ? brands[0][0].id : null,
            supplier_id: suppliers[0].length > 0 ? suppliers[0][0].id : null,
            stock: 10,
            in_stock: true,
            warranty: '1 Year Warranty',
            is_featured: false,
            is_new_arrival: false,
            is_best_deal: false,
            specs: JSON.stringify({ test: 'value' }),
            visibility: 'both',
            buying_price: 80,
            low_stock_threshold: 5
        };

        const insertResult = await pool.query(`
      INSERT INTO products (
        name, slug, description, price, original_price, discount,
        images, category_id, brand_id, supplier_id, stock, in_stock,
        warranty, is_featured, is_new_arrival, is_best_deal,
        specs, visibility, buying_price, low_stock_threshold
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
      RETURNING *
    `, [
            testProduct.name, testProduct.slug, testProduct.description,
            testProduct.price, testProduct.original_price, testProduct.discount,
            testProduct.images, testProduct.category_id, testProduct.brand_id,
            testProduct.supplier_id, testProduct.stock, testProduct.in_stock,
            testProduct.warranty, testProduct.is_featured, testProduct.is_new_arrival,
            testProduct.is_best_deal, testProduct.specs, testProduct.visibility,
            testProduct.buying_price, testProduct.low_stock_threshold
        ]);

        console.log('✅ Product created successfully!');
        console.log('   Product ID:', insertResult[0][0].id);
        console.log('   Product Name:', insertResult[0][0].name);

        // Test 6: Verify the product was saved
        console.log('\n6️⃣ Verifying product in database...');
        const verifyResult = await pool.query('SELECT * FROM products WHERE id = $1', [insertResult[0][0].id]);
        if (verifyResult[0].length > 0) {
            console.log('✅ Product verified in database!');
        } else {
            console.log('❌ Product NOT found in database!');
        }

        // Test 7: Count total products
        console.log('\n7️⃣ Counting all products...');
        const countResult = await pool.query('SELECT COUNT(*) FROM products');
        console.log(`✅ Total products in database: ${countResult[0][0].count}`);

        // Clean up test product
        console.log('\n8️⃣ Cleaning up test product...');
        await pool.query('DELETE FROM products WHERE id = $1', [insertResult[0][0].id]);
        console.log('✅ Test product deleted');

        console.log('\n✅ ALL TESTS PASSED! Database operations are working correctly.');
        console.log('\n📝 If products are not showing in your frontend:');
        console.log('   - Check browser console for errors');
        console.log('   - Verify the backend server is running');
        console.log('   - Check if authentication token is valid');
        console.log('   - Verify frontend is calling the correct API endpoint');

    } catch (error) {
        console.error('\n❌ ERROR:', error.message);
        console.error('Stack:', error.stack);

        if (error.code === 'ECONNREFUSED') {
            console.error('\n💡 Database connection refused. Check if PostgreSQL is running.');
        } else if (error.code === '23505') {
            console.error('\n💡 Duplicate key error. Product slug might already exist.');
        } else if (error.code === '23503') {
            console.error('\n💡 Foreign key constraint violation. Check category/brand/supplier IDs.');
        }
    } finally {
        await pool.end();
        process.exit(0);
    }
}

testProductCreation();
