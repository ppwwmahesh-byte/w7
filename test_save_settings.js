const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

async function testSave() {
    const payload = {
        name: "MobileHub Test",
        phone: "123456789",
        email: "test@example.com",
        address: "Test Address",
        admin_private_email: "admin@test.com",
        tax_rate: 15,
        default_discount: 0,
        birthday_email_subject: "Happy Birthday!",
        birthday_email_template: "Have a great day!",
        birthday_email_enabled: false
    };

    try {
        const res = await fetch('http://localhost:8080/api/shop-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        console.log(JSON.stringify(data, null, 2));

        if (data.success) {
            console.log("✅ Settings saved successfully!");
        } else {
            console.error("❌ Save failed:", data.error);
        }
    } catch (err) {
        console.error("❌ Request failed:", err);
    }
}

testSave();
