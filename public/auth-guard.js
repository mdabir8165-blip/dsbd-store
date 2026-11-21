const originalFetch = window.fetch;
window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    if (response.status === 403) {
        try {
            const data = await response.clone().json();
            if (data.status === 'suspended' || data.status === 'banned') {
                localStorage.clear();
                sessionStorage.clear();
                const msg = encodeURIComponent(data.message);
                window.location.href = `login.html?error=${msg}`;
            }
        } catch (e) {}
    }
    return response;
};