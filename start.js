const { fork } = require('child_process');

const configs = ['config.json', 'config2.json', 'config3.json', 'config4.json'];

console.log("🚀 BẮT ĐẦU KÍCH HOẠT BINH ĐOÀN BOT...");

configs.forEach((configFile, index) => {
    setTimeout(() => {
        const botProcess = fork('index.js', [], {
            env: { ...process.env, CONFIG_FILE: configFile }
        });

        botProcess.on('exit', (code) => {
            console.log(`⚠️ Bot số ${index + 1} (${configFile}) vừa bị sập rớt mạng!`);
        });

        console.log(`✅ Đã xuất kích Bot số ${index + 1} (dùng ${configFile})!`);
    }, index * 3000); 
});