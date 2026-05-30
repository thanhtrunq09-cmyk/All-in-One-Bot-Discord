const config = require('../config.json');

async function generateKey(amount = 1, dur_val = 1, dur_unit = 'd', max_dev = 1, note = "DiscordBot") {
    try {
        const apiUrl = new URL(config.api.url);
        apiUrl.searchParams.append('secret', config.api.secret);
        apiUrl.searchParams.append('action', 'genkey');
        apiUrl.searchParams.append('amount', amount);
        apiUrl.searchParams.append('dur_val', dur_val);
        apiUrl.searchParams.append('dur_unit', dur_unit);
        apiUrl.searchParams.append('max_dev', max_dev);
        apiUrl.searchParams.append('note', note);

        const response = await fetch(apiUrl.toString());
        const data = await response.text(); 
        
        return data; 
    } catch (error) {
        console.error("Lỗi khi kết nối API:", error);
        return null;
    }
}

module.exports = { generateKey };