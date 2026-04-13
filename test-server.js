// Simple HTTP request test - no dependencies
const http = require('http');

const API_BASE = 'localhost';
const API_PORT = process.env.PORT || 8080;

function makeRequest(path, method = 'GET', data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: API_BASE,
            port: API_PORT,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (data) {
            const body = JSON.stringify(data);
            options.headers['Content-Length'] = Buffer.byteLength(body);
        }

        const req = http.request(options, (res) => {
            let responseData = '';

            res.on('data', (chunk) => {
                responseData += chunk;
            });

            res.on('end', () => {
                try {
                    const parsed = JSON.parse(responseData);
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, data: responseData });
                }
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        if (data) {
            req.write(JSON.stringify(data));
        }

        req.end();
    });
}

async function testAPI() {
    console.log('🔍 Testing Backend API...\n');
    console.log(`Server: http://${API_BASE}:${API_PORT}\n`);

    try {
        // Test 1: Health check
        console.log('1️⃣ Testing /api/health...');
        const health = await makeRequest('/api/health');
        console.log(`Status: ${health.status}`);
        console.log(`Response:`, health.data);

        if (health.status === 200) {
            console.log('✅ Server is running!\n');
        } else {
            console.log('⚠️  Server responded with non-200 status\n');
        }

        // Test 2: Get products
        console.log('2️⃣ Testing GET /api/products...');
        const products = await makeRequest('/api/products');
        console.log(`Status: ${products.status}`);
        console.log(`Products found: ${products.data.data?.length || 0}`);
        if (products.data.data?.length > 0) {
            console.log(`Sample product: ${products.data.data[0].name}\n`);
        } else {
            console.log('No products in database\n');
        }

        // Test 3: Try POST without auth
        console.log('3️⃣ Testing POST /api/products (no auth)...');
        const testProduct = {
            name: 'API Test Product',
            slug: 'api-test-product',
            description: 'Test',
            price: 100,
            stock: 10,
            category_id: 1,
            brand_id: 1,
            in_stock: true,
            visibility: 'both',
            buying_price: 80
        };

        const postResult = await makeRequest('/api/products', 'POST', testProduct);
        console.log(`Status: ${postResult.status}`);
        console.log(`Response:`, postResult.data);

        if (postResult.status === 401 || postResult.status === 403) {
            console.log('✅ Authentication is enforced correctly\n');
        } else {
            console.log('⚠️  Product creation may not require auth!\n');
        }

        console.log('✅ Backend server is running and responding!');
        console.log('\n📝 To test product creation:');
        console.log('   1. Open your frontend application');
        console.log('   2. Open Browser DevTools (F12)');
        console.log('   3. Go to Network tab');
        console.log('   4. Try to create a product');
        console.log('   5. Check the API request in Network tab');
        console.log('   6. Look for errors in Console tab');

    } catch (error) {
        console.error('\n❌ ERROR:', error.message);
        console.error('\n💡 Backend server is NOT running!');
        console.error('   To start the server:');
        console.error('   1. Open terminal in backend folder');
        console.error('   2. Run: npm start');
        console.error('   3. Or run: node server.js');
    }
}

testAPI();
