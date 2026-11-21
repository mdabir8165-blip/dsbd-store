const originalFetch = window.fetch;
window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    // 🆕 401 (Token missing) অথবা 403 (Suspended)两种情况
    if (response.status === 401 || response.status === 403) {
        try {
            const data = await response.clone().json();
            
            // যদি সাসপেন্ড বা ব্যান হয়
            if (data.status === 'suspended' || data.status === 'banned') {
                localStorage.clear();
                sessionStorage.clear();
                const msg = encodeURIComponent(data.message);
                window.location.href = `login.html?error=${msg}`;
                return response;
            }
            
            // যদি টোকেন এক্সপায়ার হয়ে যায় (সাধারণ ইউজারের ক্ষেত্রে)
            if (response.status === 401) {
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = `login.html?error=Session expired. Please login again.`;
            }
        } catch (e) {
            // এরর হলে ইগনোর করো
        }
    }
    return response;
};