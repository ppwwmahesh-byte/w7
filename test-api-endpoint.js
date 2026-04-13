// Test API endpoint with authentication
const fetch = require('node-fetch');
require('dotenv').config();

const API_BASE = process.env.API_BASE || 'http://localhost:8080';

async function testProductAPI() {
    console.log('🔍 Testing Product API Endpoint...\n');
    console.log(`API Base URL: ${API_BASE}\n`);

    try {
        // Test 1: Health check
        console.log('1️⃣ Testing health endpoint...');
        const healthRes = await fetch(`${API_BASE}/api/health`);
        const healthData = await healthRes.json();
        console.log('✅ Health check:', healthData.ok ? 'PASS' : 'FAIL');
        console.log('   Server message:', healthData.message);

        // Test 2: Get products without auth
        console.log('\n2️⃣ Testing GET /api/products (no auth)...');
        const getRes = await fetch(`${API_BASE}/api/products`);
        const getData = await getRes.json();
        console.log(`✅ Status: ${getRes.status}`);
        console.log(`   Products found: ${getData.data?.length || 0}`);

        // Test 3: Try to create product without auth
        console.log('\n3️⃣ Testing POST /api/products (no auth) - should fail...');
        const noAuthRes = await fetch(`${API_BASE}/api/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Test Product',
                slug: 'test-product',
                description: 'Test',
                price: 100,
                stock: 10,
                category_id: 1,
                brand_id: 1,
                in_stock: true,
                visibility: 'both',
                buying_price: 80
            })
        });
        const noAuthData = await noAuthRes.json();
        console.log(`Status: ${noAuthRes.status}`);
        console.log(`Message: ${noAuthData.message || noAuthData.error}`);

        if (noAuthRes.status === 401 || noAuthRes.status === 403) {
            console.log('✅ Correctly requires authentication');
        } else {
            console.log('⚠️  Authentication may not be enforced!');
        }

        // Instructions for manual testing
        console.log('\n📝 Next Steps:');
        console.log('   1. Get your authentication token from the frontend');
        console.log('      - Open browser DevTools -> Application -> Local Storage');
        console.log('      - Look for "auth_token"');
        console.log('   2. Try creating a product from the frontend');
        console.log('   3. Check the Network tab for the API request');
        console.log('   4. Look for any error messages in the console');
        console.log('\n   Common issues:');
        console.log('   - Token expired or invalid');
        console.log('   - CORS issues');
        console.log('   - Missing required fields');
        console.log('   - Frontend not connected to backend');

    } catch (error) {
        console.error('\n❌ ERROR:', error.message);

        if (error.code === 'ECONNREFUSED') {
            console.error('\n💡 Backend server is not running!');
            console.error('   Run: npm start (or node server.js) in the backend folder');
        } else if (error.message.includes('fetch')) {
            console.error('\n💡 Install node-fetch: npm install node-fetch@2');
        }
    }
}

testProductAPI();
