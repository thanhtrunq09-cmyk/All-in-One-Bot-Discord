const config = require('../config.json');
const { logViolation } = require('./logger');

// Lưu trữ tracking ảnh tạm thời
const imageSpamTracker = new Map();

class AntiSpam {
    static async handleMessage(message) {
        if (message.author.bot || !message.guild) return;

        // Bỏ qua nếu user nằm trong Whitelist (Admin/Support...)
        if (this.isWhitelisted(message.member)) return;

        // Phân loại account (Clone check)
        const accountAgeMs = Date.now() - message.author.createdTimestamp;
        const isClone = accountAgeMs < (config.punishments.cloneAgeDays * 24 * 60 * 60 * 1000);

        // 🚨 1. KIỂM TRA TAG @EVERYONE / @HERE TRÁI PHÉP 🚨
        // Bắt cả dạng ping thật (mentions.everyone) và dạng ping chữ mồm (Ghost ping)
        if (message.mentions.everyone || message.content.includes('@everyone') || message.content.includes('@here')) {
            await message.delete().catch(()=>null); // Xóa ngay lập tức
            
            // Khóa mõm (Timeout) ngay lập tức bọn cố tình phá này
            if (message.member.moderatable) {
                await message.member.timeout(config.punishments.timeoutDurationMs, "Cố tình spam @everyone hoặc @here").catch(()=>null);
            }
            
            logViolation(message, "Cố tình tag @everyone / @here -> Đã Xóa & Tạm Giam");
            return; // Trảm xong thì dừng, không cần xét các lỗi khác nữa
        }

        // 2. Kiểm tra Link Spam (Bao gồm cả Bypass)
        if (this.containsBlacklistedLink(message.content)) {
            await this.executeLinkPunishment(message, isClone);
            return; 
        }

        // 3. Kiểm tra Image Spam (Rate Limiting)
        await this.handleImageSpam(message);
    }

    static isWhitelisted(member) {
        if (!member) return false;
        if (member.permissions.has('Administrator')) return true;
        
        const hasRoleByName = member.roles.cache.some(r => config.whitelist.roles.includes(r.name.toLowerCase()));
        const hasRoleById = member.roles.cache.hasAny(...config.whitelist.roleIds);
        
        return hasRoleByName || hasRoleById;
    }

    static containsBlacklistedLink(content) {
        if (!content) return false;
        const normalizedContent = content.replace(/[\s\.\u200B-\u200D\uFEFF]/g, '').toLowerCase();

        for (const domain of config.blacklistedDomains) {
            const normalizedDomain = domain.replace(/[\.]/g, '').toLowerCase();
            if (normalizedContent.includes(normalizedDomain)) {
                return true;
            }
        }
        return false;
    }

    static async executeLinkPunishment(message, isClone) {
        try {
            await message.delete().catch(()=>null);

            if (isClone) {
                if (config.punishments.cloneAction === 'timeout' && message.member.moderatable) {
                    await message.member.timeout(config.punishments.timeoutDurationMs, "Clone account spamming links");
                    logViolation(message, "Gửi link độc hại (TÀI KHOẢN CLONE) -> Đã Timeout");
                }
            } else {
                await message.channel.send(`⚠️ ${message.author}, vui lòng không gửi link quảng cáo ở đây!`).then(m => setTimeout(() => m.delete().catch(()=>null), 5000));
                logViolation(message, "Gửi link độc hại/quảng cáo -> Đã Xóa");
            }
        } catch (error) {
            console.error(`Không thể xử lý vi phạm:`, error);
        }
    }

    static async handleImageSpam(message) {
        const imageCount = message.attachments.filter(a => a.contentType && a.contentType.startsWith('image/')).size;
        if (imageCount === 0) return;

        const userId = message.author.id;

        if (imageCount >= config.antiImage.maxAttachments) {
            await message.delete().catch(()=>null);
            logViolation(message, `Spam ${imageCount} ảnh trong 1 tin nhắn -> Đã Xóa`);
            return;
        }

        if (!imageSpamTracker.has(userId)) {
            const timer = setTimeout(() => {
                imageSpamTracker.delete(userId);
            }, config.antiImage.timeWindowMs);

            imageSpamTracker.set(userId, { count: imageCount, messages: [message], timer: timer });
        } else {
            const userData = imageSpamTracker.get(userId);
            userData.count += imageCount;
            userData.messages.push(message);

            if (userData.count >= config.antiImage.maxAttachments) {
                clearTimeout(userData.timer);
                imageSpamTracker.delete(userId);

                for (const msg of userData.messages) {
                    await msg.delete().catch(()=>null);
                }

                await message.channel.send(`🚨 ${message.author}, bạn gửi ảnh quá nhanh!`).then(m => setTimeout(() => m.delete().catch(()=>null), 5000));
                logViolation(message, `Spam ${userData.count} ảnh trong ${config.antiImage.timeWindowMs / 1000}s -> Đã Xóa Hàng Loạt`);
            }
        }
    }
}

module.exports = AntiSpam;