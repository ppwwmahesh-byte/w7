// utils/shopSettings.ts

/**
 * Trigger a reload of shop settings across all components
 * Call this after saving shop settings in admin panel
 */
export const triggerShopSettingsReload = () => {
  window.dispatchEvent(new Event('shopSettingsUpdated'));
};

/**
 * Example usage in your admin settings save handler:
 * 
 * const handleSaveSettings = async () => {
 *   const formData = new FormData();
 *   formData.append('name', shopName);
 *   formData.append('phone', phoneNumber);
 *   // ... other fields
 *   
 *   const response = await fetch('http://localhost:8080/api/shop-settings', {
 *     method: 'POST',
 *     body: formData
 *   });
 *   
 *   if (response.ok) {
 *     // ✅ Trigger reload across all components
 *     triggerShopSettingsReload();
 *     alert('Settings saved successfully!');
 *   }
 * };
 */
