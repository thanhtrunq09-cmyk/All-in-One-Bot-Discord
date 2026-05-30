process.on('unhandledRejection', error => { console.error('🚨 LỖI NGẦM:', error); });
process.on('uncaughtException', error => { console.error('🚨 LỖI TRẦM TRỌNG:', error); });

const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');


const EMAIL_CUA_SEP = "YOUR_EMAIL_HERE@gmail.com"; 
const MAT_KHAU_UNG_DUNG = "YOUR_APP_PASSWORD_HERE";

const nodemailer = require('nodemailer');


const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,      
    secure: false,   
    requireTLS: true,
    auth: { user: EMAIL_CUA_SEP, pass: MAT_KHAU_UNG_DUNG },
    connectionTimeout: 10000, 
    greetingTimeout: 10000,
    socketTimeout: 10000
});
const pendingRegisters = new Map();


const PayOS = require('@payos/node');

// ==========================================
// 💳 KHAI BÁO HỆ THỐNG THANH TOÁN PAYOS
// ==========================================
const PayOS = require('@payos/node');

const payosTrung = new PayOS("PAYOS_CLIENT_ID_1", "PAYOS_API_KEY_TRUNG", "PAYOS_CHECKSUM_TRUNG");
const payosHieu = new PayOS("PAYOS_CLIENT_ID_2", "PAYOS_API_KEY_HIEU", "PAYOS_CHECKSUM_HIEU");

try {
    const ffmpegPath = require('ffmpeg-static');
    if (ffmpegPath) {
        process.env.FFMPEG_PATH = ffmpegPath;
        process.env.PATH = path.dirname(ffmpegPath) + path.delimiter + process.env.PATH;
        console.log("⚙️ Đã nạp thành công bộ thanh quản FFmpeg tại:", ffmpegPath);
    }
} catch(e) { console.log("⚠️ Không tìm thấy thư viện ffmpeg-static!"); }

const { Client, GatewayIntentBits, Partials, EmbedBuilder, SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionsBitField, AttachmentBuilder, ActivityType, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const play = require('play-dl');
const config = require('./' + (process.env.CONFIG_FILE || 'config.json'));
const AntiSpam = require('./utils/antiSpam');

const client = new Client({
    intents: [ GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildVoiceStates ],
    partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
});

const isMainBot = (process.env.CONFIG_FILE === 'config.json' || !process.env.CONFIG_FILE);

const db = (file) => path.join(__dirname, file);
function loadDB(file) { if (fs.existsSync(db(file))) { try { return JSON.parse(fs.readFileSync(db(file), 'utf8')); } catch (e) { return {}; } } return {}; }
function saveDB(file, data) { fs.writeFileSync(db(file), JSON.stringify(data, null, 4), 'utf8'); }
const cleanId = (str) => (str ? str.replace(/\D/g, '') : null);

play.getFreeClientID().then((clientID) => { play.setToken({ soundcloud : { client_id : clientID } }).catch(e => {}); }).catch(e => {});

function isLocalAdmin(member) {
    if (!member) return false;
    if (config.globalAdmins && config.globalAdmins.includes(member.id)) return true;
    if (member.id === member.guild.ownerId || member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
    if (config.systems.guildIds && member.guild.id === config.systems.guildIds[0] && AntiSpam.isWhitelisted(member)) return true;
    
    const sConfigs = loadDB('server_configs.json');
    if (sConfigs[member.guild.id]) {
        if (sConfigs[member.guild.id].admins && sConfigs[member.guild.id].admins.includes(member.id)) return true;
        // Dòng mới: Check các role được cấp quyền qua lệnh ?add_role_owner
        if (sConfigs[member.guild.id].ownerRoles && sConfigs[member.guild.id].ownerRoles.some(rId => member.roles.cache.has(rId))) return true; 
        if (sConfigs[member.guild.id].adminRoles && sConfigs[member.guild.id].adminRoles.some(rId => member.roles.cache.has(rId))) return true;
        if (sConfigs[member.guild.id].supportRoleIds && sConfigs[member.guild.id].supportRoleIds.some(rId => member.roles.cache.has(rId))) return true;
    }
    return false;
}
const musicPlayers = {};
const spamMap = new Map();
const actionCooldowns = new Map(); 
const activeVoiceSessions = new Map();

function getIntimacy(u1, u2) {
    const dbData = loadDB('intimacy.json');
    const key = [u1, u2].sort().join('_');
    if (!dbData[key]) dbData[key] = { points: 0, status: 'none' };
    return { db: dbData, key, data: dbData[key] };
}

function createSafeEmbed(data, guildName = "") {
    const emb = new EmbedBuilder().setColor(data.color || 0x3498db);
    let tTitle = data.title || ""; let tDesc = data.description || "";
    if (tTitle && guildName) emb.setTitle(tTitle.replace(/{server}/g, guildName));
    else if (tTitle) emb.setTitle(tTitle);
    if (tDesc && guildName) emb.setDescription(tDesc.replace(/{server}/g, guildName));
    else if (tDesc) emb.setDescription(tDesc);
    let thumbUrl = data.thumbnail?.url || (typeof data.thumbnail === 'string' ? data.thumbnail : null);
    if (thumbUrl && thumbUrl.startsWith('http')) emb.setThumbnail(thumbUrl);
    let imgUrl = data.image?.url || (typeof data.image === 'string' ? data.image : null);
    if (imgUrl && imgUrl.startsWith('http')) emb.setImage(imgUrl);
    return emb;
}

// ĐÃ SỬA LỖI Ở ĐÂY SẾP NHÉ (Đổi từ 'clientReady' thành 'ready')
client.once('ready', async () => {
    console.log(`✅ System Online! Logged in as ${client.user.tag}`);
    client.user.setPresence({ activities: [{ name: 'The Hype Shop Trọng Chữ Tín!', type: ActivityType.Streaming, url: 'https://twitch.tv/discord' }], status: 'online' });

    if (!fs.existsSync(db('setups.json'))) saveDB('setups.json', { verify: {}, ticket: {} });
    if (!fs.existsSync(db('levels.json'))) saveDB('levels.json', {});
    if (!fs.existsSync(db('giveaways.json'))) saveDB('giveaways.json', {});
    if (!fs.existsSync(db('server_configs.json'))) saveDB('server_configs.json', {});
    if (!fs.existsSync(db('stock.json'))) saveDB('stock.json', { lastUpdate: Date.now(), fruits: "Chưa có dữ liệu", image: null });
    if (!fs.existsSync(db('pending_orders.json'))) saveDB('pending_orders.json', {});
    if (!fs.existsSync(db('intimacy.json'))) saveDB('intimacy.json', {});
    if (!fs.existsSync(db('panels.json'))) saveDB('panels.json', {});

    const commands = [
        new SlashCommandBuilder().setName('clear').setDescription('Xóa tin nhắn').addIntegerOption(o=>o.setName('amount').setDescription('Số lượng (1-100)').setRequired(true).setMinValue(1).setMaxValue(100)),
        new SlashCommandBuilder().setName('play').setDescription('Phát nhạc').addStringOption(o=>o.setName('url').setDescription('Link hoặc Tên').setRequired(true)),
        new SlashCommandBuilder().setName('stop').setDescription('Dừng nhạc'),
        new SlashCommandBuilder().setName('lendon').setDescription('Lên đơn hàng chờ').addUserOption(o=>o.setName('user').setDescription('Khách hàng').setRequired(true)).addStringOption(o=>o.setName('item').setDescription('Tên món').setRequired(true)),
        new SlashCommandBuilder().setName('stock').setDescription('Xem Stock Blox Fruits hiện tại'),
        new SlashCommandBuilder().setName('set_stock').setDescription('Cập nhật Stock (Chỉ Admin)').addStringOption(o=>o.setName('fruits').setDescription('Trái đang bán').setRequired(true)).addStringOption(o=>o.setName('image').setDescription('Link ảnh')),
        new SlashCommandBuilder().setName('mopanel').setDescription('Mở panel').addStringOption(o=>o.setName('name').setDescription('Tên panel').setRequired(true).setAutocomplete(true)),
        new SlashCommandBuilder().setName('setup_verify').setDescription('Bảng Verify').addStringOption(o=>o.setName('name').setDescription('Tên').setRequired(true).setAutocomplete(true)),
        new SlashCommandBuilder().setName('setup_ticket').setDescription('Bảng Ticket').addStringOption(o=>o.setName('name').setDescription('Tên').setRequired(true).setAutocomplete(true)),
        new SlashCommandBuilder().setName('gay').setDescription('Máy quét độ gay').addUserOption(o=>o.setName('user').setDescription('Người cần check')),
        new SlashCommandBuilder().setName('avt').setDescription('Lấy Avatar').addUserOption(o=>o.setName('user').setDescription('Người cần lấy')),
        new SlashCommandBuilder().setName('die').setDescription('Xem tuổi thọ').addUserOption(o=>o.setName('user').setDescription('Người cần xem')),
        new SlashCommandBuilder().setName('kiss').setDescription('Hôn một ai đó (+Thân mật)').addUserOption(o=>o.setName('user').setDescription('Người ấy').setRequired(true)),
        new SlashCommandBuilder().setName('hug').setDescription('Ôm một ai đó (+Thân mật)').addUserOption(o=>o.setName('user').setDescription('Người ấy').setRequired(true)),
        new SlashCommandBuilder().setName('dating').setDescription('Hẹn hò (Yêu cầu 50 điểm thân mật)').addUserOption(o=>o.setName('user').setDescription('Người ấy').setRequired(true)),
        new SlashCommandBuilder().setName('marry').setDescription('Cầu hôn (Yêu cầu 100 điểm thân mật)').addUserOption(o=>o.setName('user').setDescription('Người ấy').setRequired(true)),
        new SlashCommandBuilder().setName('register').setDescription('Đăng ký tài khoản TxH Panel')
    ].map(cmd => cmd.toJSON());

    try { await client.application.commands.set(commands); console.log(`✅ [${client.user.username}] Đã đăng ký bộ lệnh Slash!`); } catch (error) {}

    if (isMainBot) {
        console.log("🧹 Đang kiểm tra rác Botnet trong các kênh...");
        client.guilds.cache.forEach(async (guild) => {
            const textChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement);
            for (const [channelId, channel] of textChannels) {
                try {
                    const messages = await channel.messages.fetch({ limit: 50 });
                    messages.forEach(async (msg) => { 
                        if (msg.author.bot) return; 
const hasMentionAll = msg.content.includes('@everyone') || msg.content.includes('@here');
                        const hasLink = /(https?:\/\/[^\s]+|discord\.gg\/[^\s]+)/i.test(msg.content);
                        
                        const mediaLinks = msg.content.match(/(https?:\/\/(?:media|cdn)\.discordapp\.(?:net|com)\/[^\s]+)/gi) || [];
                        const totalMediaCount = msg.attachments.size + mediaLinks.length;

                        if (totalMediaCount >= 4 || (hasMentionAll && hasLink)) { 
                            await msg.delete().catch(() => {}); 
                        }
                    });
                } catch (err) {} 
            }
        });

        setInterval(async () => {
            const giveaways = loadDB('giveaways.json'); let updated = false; const now = Date.now();
            for (const [msgId, gaw] of Object.entries(giveaways)) {
                if (!gaw.ended && now >= gaw.endTime) {
                    gaw.ended = true; updated = true;
                    try {
                        const channel = await client.channels.fetch(gaw.channelId); const message = await channel.messages.fetch(msgId);
                        if (gaw.participants.length === 0) { message.reply('😢 Giveaway không có ai tham gia!'); } else {
                            const winners = gaw.participants.sort(() => 0.5 - Math.random()).slice(0, gaw.winnerCount); const winnersText = winners.map(id => `<@${id}>`).join(', ');
                            const embed = EmbedBuilder.from(message.embeds[0]).setColor('#5865F2').setTitle('🎉 GIVEAWAY KẾT THÚC 🎉').setDescription(`🎁 **Phần thưởng:** ${gaw.prize}\n🏆 **Trúng giải:** ${winnersText}`);
                            await message.edit({ embeds: [embed], components: [] }); await message.reply(`🎉 Chúc mừng ${winnersText}! Trúng giải **${gaw.prize}**!`);
                        }
                    } catch (e) {}
                }
            }
            if (updated) saveDB('giveaways.json', giveaways);

            const vnTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Ho_Chi_Minh"}));
            const h = vnTime.getHours(); const m = vnTime.getMinutes();
            if (h % 4 === 0 && m === 0) {
                const sConfigs = loadDB('server_configs.json'); let fruitsList = "⚠️ API đang quá tải!";
                try { const res = await fetch("https://api.blox.moe/v1/stock", { signal: AbortSignal.timeout(5000) }); if (res.ok) { const data = await res.json(); if (data && data.fruits) fruitsList = data.fruits.join('\n- '); } } catch (err) {}
                for (const [guildId, conf] of Object.entries(sConfigs)) {
                    const stockChannelId = cleanId(conf.stockChannelId);
                    if (stockChannelId) {
                        const guild = client.guilds.cache.get(guildId);
                        if (guild) {
                            const channel = guild.channels.cache.get(stockChannelId);
                            if (channel) {
                                const embed = new EmbedBuilder().setColor('#FFD700').setTitle('>>> THỜI GIAN ĐỔI MỚI SHOP ĐÃ ĐẾN! //').setDescription(`**TRÁI ÁC QUỶ ĐANG BÁN:**\n\`\`\`yaml\n${fruitsList}\n\`\`\``);
                                channel.send({ content: `🔔 **@everyone STOCK RESET LÚC ${h}:00!!**`, embeds: [embed] }).catch(()=>{});
                            }
                        }
                    }
                }
            }
        }, 30000); 
    }

    setTimeout(() => {
        const sConfigs = loadDB('server_configs.json');
        for (const [guildId, conf] of Object.entries(sConfigs)) {
            if (conf.voice247 && conf.voice247[client.user.id]) {
                const guild = client.guilds.cache.get(guildId);
                if (guild) {
                    const vChannel = guild.channels.cache.get(conf.voice247[client.user.id]);
                    if (vChannel) { try { joinVoiceChannel({ channelId: vChannel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: false, selfMute: false }); } catch (e) {} }
                }
            }
        }
    }, 5000);
});

client.on('guildMemberAdd', async (member) => {
    if (!isMainBot) return; 
    const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[member.guild.id]; if (!conf) return;
    
    const counterId = cleanId(conf.counterChannelId);
    if (counterId) { 
        const counterChannel = member.guild.channels.cache.get(counterId); 
        if (counterChannel) counterChannel.setName(`ALL MEMBERS: ${member.guild.memberCount}`).catch(()=>{}); 
    }
    
    const welcomeId = cleanId(conf.welcomeChannelId);
    if (welcomeId && conf.welcomeEmbed) {
        const wChannel = member.guild.channels.cache.get(welcomeId);
        if (wChannel) {
            const embed = createSafeEmbed(conf.welcomeEmbed, member.guild.name);
            wChannel.send({ content: `Chào mừng <@${member.id}>!`, embeds: [embed] }).catch(()=>{});
        }
    }
});

client.on('guildMemberRemove', async (member) => {
    if (!isMainBot) return; 
    const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[member.guild.id]; if (!conf) return;
    const counterId = cleanId(conf.counterChannelId);
    if (counterId) { 
        const counterChannel = member.guild.channels.cache.get(counterId); 
        if (counterChannel) counterChannel.setName(`ALL MEMBERS: ${member.guild.memberCount}`).catch(()=>{}); 
    }
});

client.on('voiceStateUpdate', async (oldState, newState) => {
    if (!isMainBot) return; 
    if (oldState.member.user.bot) return; // Bỏ qua bot, chỉ tính người thật
    if (oldState.channelId === newState.channelId) return;

    // 🟢 Xử lý khi có người VÀO kênh (hoặc chuyển từ kênh khác sang)
    if (newState.channelId) {
        // Đếm số lượng người thật (không tính bot) trong kênh mới
        const humanCount = newState.channel.members.filter(m => !m.user.bot).size;
        
        // Nếu là người đầu tiên vào kênh -> Bắt đầu đếm giờ
        if (humanCount === 1) {
            activeVoiceSessions.set(newState.channelId, {
                startTime: Date.now(),
                firstUser: newState.member.id
            });
        }
        // Đã xóa phần gửi tin nhắn lúc vào kênh để bot chạy ngầm
    }

    // 🔴 Xử lý khi có người RỜI kênh (hoặc chuyển sang kênh khác)
    if (oldState.channelId) {
        // Đếm số lượng người thật còn lại trong kênh cũ
        const humanCount = oldState.channel.members.filter(m => !m.user.bot).size;

        // Nếu người cuối cùng rời đi (kênh trống) -> Tính giờ và gửi thông báo
        if (humanCount === 0) {
            const sessionData = activeVoiceSessions.get(oldState.channelId);
            
            if (sessionData) {
                const durationMs = Date.now() - sessionData.startTime;
                
                // Quy đổi thời gian ra Ngày, Giờ, Phút, Giây
                let seconds = Math.floor(durationMs / 1000);
                let days = Math.floor(seconds / 86400); seconds %= 86400;
                let hours = Math.floor(seconds / 3600); seconds %= 3600;
                let minutes = Math.floor(seconds / 60); seconds %= 60;

                let timeParts = [];
                if (days > 0) timeParts.push(`**${days}** ngày`);
                if (hours > 0) timeParts.push(`**${hours}** giờ`);
                if (minutes > 0) timeParts.push(`**${minutes}** phút`);
                if (seconds > 0 || timeParts.length === 0) timeParts.push(`**${seconds}** giây`);
                
                const timeString = timeParts.join(' ');

                const embed = new EmbedBuilder()
                    .setColor('#F1C40F')
                    .setDescription(`🎙️ Kênh **${oldState.channel.name}** đã hoạt động được ${timeString} kể từ khi <@${sessionData.firstUser}> vào kênh thoại.`);

                try { 
                    // Gửi trực tiếp vào phần kênh chat của Kênh Thoại
                    await oldState.channel.send({ embeds: [embed] }); 
                } catch (e) {
                    console.log(`⚠️ Không có quyền gửi tin nhắn vào voice channel: ${oldState.channel.name}`);
                }

                // Xóa dữ liệu phiên để reset lại từ đầu cho lần sau
                activeVoiceSessions.delete(oldState.channelId);
            }
        }
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;
    const args = message.content.trim().split(/ +/);
    const commandName = args[0].toLowerCase();

    if (commandName === '?setup_247') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Bạn không có quyền Setup!");
        const cleanVal = cleanId(args[1]);
        const targetBot = message.mentions.users.first();
        if (!cleanVal || !targetBot) return message.reply("⚠️ Lỗi: Vui lòng nhập ID Kênh thoại!");
        if (client.user.id !== targetBot.id) return;
        const sConfigs = loadDB('server_configs.json');
        if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = { admins: [] };
        if (!sConfigs[message.guild.id].voice247) sConfigs[message.guild.id].voice247 = {};
        sConfigs[message.guild.id].voice247[client.user.id] = cleanVal; saveDB('server_configs.json', sConfigs);
        const vChannel = message.guild.channels.cache.get(cleanVal);
        if (vChannel) {
            joinVoiceChannel({ channelId: vChannel.id, guildId: message.guild.id, adapterCreator: message.guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
            return message.reply(`✅ Chốt trực 24/7 tại kênh **${vChannel.name}**!`);
        }
    }

    if (!isMainBot) return;

    // === CHẶN SPAM MEDIA BOTNET ===
    // Quét tìm các link ảnh lách luật từ cdn hoặc media của discord
    const discordMediaLinks = message.content.match(/(https?:\/\/(?:media|cdn)\.discordapp\.(?:net|com)\/[^\s]+)/gi) || [];
    const totalMedia = message.attachments.size + discordMediaLinks.length;
    
    if (totalMedia >= 4) { 
        await message.delete().catch(() => {}); 
        return; 
    }
    // ==============================

    const hasMentionAll = message.content.includes('@everyone') || message.content.includes('@here');
    const hasLink = /(https?:\/\/[^\s]+|discord\.gg\/[^\s]+)/i.test(message.content);

    if (hasMentionAll && hasLink) { await message.delete().catch(() => {}); return; }
    if (hasMentionAll && !isLocalAdmin(message.member)) { await message.delete().catch(() => {}); return; }

    await AntiSpam.handleMessage(message).catch(()=>{});

    if (!isLocalAdmin(message.member)) {
        const now = Date.now(); const userId = message.author.id;
        if (!spamMap.has(userId)) spamMap.set(userId, []);
        const userMsgs = spamMap.get(userId); userMsgs.push(now);
        const recentMsgs = userMsgs.filter(time => now - time < 5000); spamMap.set(userId, recentMsgs);
        if (recentMsgs.length >= 5) {
            try {
                await message.member.timeout(60 * 1000, 'Hệ thống Auto: Spam quá 5 tin/5s');
                await message.channel.send(`🚨 <@${userId}> đã bị chặn chat **1 phút** vì vi phạm quy định chống Spam!`);
                spamMap.delete(userId); 
            } catch (err) {}
        }
    }

    const contentText = message.content; const urlRegex = /(https?:\/\/[^\s]+)/g; const links = contentText.match(urlRegex);
    if (links && links.length > 0) {
        let link = links[0];
        if (link.includes('tiktok.com/')) {
            const sConfigs = loadDB('server_configs.json');
            const conf = sConfigs[message.guild.id] || {};
            if (conf.tiktokChannelId && message.channel.id !== conf.tiktokChannelId) {
                await message.delete().catch(() => {}); // Xóa tin nhắn rác
                const warnMsg = await message.channel.send(`🚨 <@${message.author.id}>, link TikTok cấm spam bừa bãi! Bạn chỉ được gửi và tải video tại kênh <#${conf.tiktokChannelId}>.`);
                setTimeout(() => warnMsg.delete().catch(()=>null), 5000); // Xóa cảnh báo sau 5 giây cho đỡ rác
                return;
            }
            try {
                await message.suppressEmbeds(true);
                const pendingMsg = await message.reply({ content: '⏳ Đang kéo video TikTok...', allowedMentions: { repliedUser: false } });
                const response = await fetch(`https://tikwm.com/api/?url=${link}`); const data = await response.json();
                if (data && data.data && data.data.play) {
                    const attachment = new AttachmentBuilder(data.data.play, { name: 'TxH_TikTok.mp4' });
                    await pendingMsg.edit({ content: null, files: [attachment] }).catch(async (e) => { await pendingMsg.edit({ content: '❌ Video TikTok này nặng quá 25MB!' }); });
                } else { await pendingMsg.edit({ content: '❌ Lỗi kéo video!' }); }
            } catch (err) {}
        } 
        else if (link.includes('youtube.com/shorts/') || link.includes('youtu.be/')) {
            try {
                await message.suppressEmbeds(true);
                const pendingMsg = await message.reply({ content: '⏳ Đang kéo video YouTube...', allowedMentions: { repliedUser: false } });
                const info = await play.video_info(link); const formats = info.format.filter(f => f.hasVideo && f.hasAudio);
                if (formats.length > 0) {
                    const attachment = new AttachmentBuilder(formats[0].url, { name: 'TxH_Shorts.mp4' });
                    await pendingMsg.edit({ content: null, files: [attachment] }).catch(async (e) => { await pendingMsg.edit({ content: '❌ Video nặng quá 25MB!' }); });
                } else { await pendingMsg.edit({ content: '❌ Lỗi kéo video!' }); }
            } catch (err) {}
        }
    }

if (commandName === '?help') {
        const helpEmbed = new EmbedBuilder().setColor('#3498db').setTitle(`📚 DANH SÁCH LỆNH CỦA TxH STORE`).setDescription('Dưới đây là các lệnh bạn có thể sử dụng.')
            .addFields(
                { name: '🌐 Lệnh Công Khai', value: '`.rank [@user]` - Xem cấp độ XP\n`.av [@user]` - Lấy Avatar HD\n`?gay [@user]` - Check nhân phẩm độ gay\n`?die [@user]` - Đoán tuổi thọ\n`/kiss`, `/hug`, `/dating`, `/marry` - Hệ thống Tình Yêu' },
                { name: '🛡️ Lệnh Quản Trị (chỉ ADMIN)', value: '`!taopanel` - Tạo panel\n`!setup_verify`, `!setup_ticket`, `!setup_role` - Tạo bảng chức năng\n`?lock` / `?unlock` - Khóa/Mở khóa kênh\n`?setup` - Cài đặt hệ thống\n`?setup_donhang <#kênh>`\n`?setup_stock <#kênh>`\n`?setup_247 <ID Voice> <@Bot>`\n`.addadmin @user`\n`?setup_payos <#kênh>`\n`?setup_bank` - Panel Auto Bank\n`?add_dow_tiktok <#kênh>` - Set kênh kéo TikTok\n`?add_role_owner <@Role>` - Cấp quyền Admin' },
                { name: '⚡ Lệnh Slash', value: '`/lendon` - Lên đơn hàng chờ\n`/play <Tên/Link>`, `/stop` - Phát nhạc\n`/clear <số lượng>` - Xóa tin nhắn\n`/set_stock`, `/stock` - Quản lý Stock\n`/register` - Đăng ký tài khoản Panel Web' }
            ).setFooter({ text: 'TxH Corporation System', iconURL: client.user.displayAvatarURL() });
        return message.reply({ embeds: [helpEmbed] });
    }

    if (['.av', '.avt', '.avatar', '?avt', '?av'].includes(commandName)) {
        const targetUser = message.mentions.users.first() || message.author;
        const avatarEmbed = new EmbedBuilder().setColor('#2b2d31').setTitle(`📸 Avatar của ${targetUser.username}`).setImage(targetUser.displayAvatarURL({ extension: 'png', dynamic: true, size: 1024 })).setFooter({ text: `Yêu cầu bởi ${message.author.username}` });
        return message.reply({ embeds: [avatarEmbed] });
    }

    if (['.rank', '!rank'].includes(commandName)) {
        const targetUser = message.mentions.users.first() || message.author;
        const levels = loadDB('levels.json'); const userData = levels[targetUser.id] || { xp: 0, level: 1 }; const xpNeeded = userData.level * 150; 
        const rankEmbed = new EmbedBuilder().setTitle(`📊 Hồ Sơ Cấp Độ`).setDescription(`Thông tin cấp độ của <@${targetUser.id}>`).setColor('#FFD700').setThumbnail(targetUser.displayAvatarURL({ dynamic: true })).addFields({ name: 'Cấp độ hiện tại', value: `**Level ${userData.level}**`, inline: true }, { name: 'Tiến trình XP', value: `${userData.xp} / ${xpNeeded} XP`, inline: true }).setFooter({ text: 'Nhắn tin chăm chỉ để leo rank nhé!' });
        return message.reply({ embeds: [rankEmbed] });
    }

    if (['?gay', '.gay'].includes(commandName)) {
        const targetUser = message.mentions.users.first() || message.author; const percent = Math.floor(Math.random() * 101);
        let conclusion = percent > 50 ? "GAY RÕ LUÔN ANH EM ƠI !!!" : "THẰNG NÀY LIÊM ÁC !!!";
        const gayEmbed = new EmbedBuilder().setColor('#FF69B4').setTitle('🏳️‍🌈 Máy Quét Nhân Phẩm 🏳️‍🌈').setDescription(`Mọi người xem thằng <@${targetUser.id}> có bao nhiêu % là gay nhé :>\n\n**${percent}%** cơ à haha :))\n\n**${conclusion}**`).setThumbnail(targetUser.displayAvatarURL({ dynamic: true })).setFooter({ text: `Được test bởi ${message.author.username}` });
        return message.reply({ embeds: [gayEmbed] });
    }

    if (['?die', '.die'].includes(commandName)) {
        const targetUser = message.mentions.users.first() || message.author;
        const age = Math.floor(Math.random() * (105 - 70 + 1)) + 70;
        const comment = age >= 90 ? "Thọ phết đó fennn" : "Lạc quan lên nàoo";
        const dieText = `Không biết <@${targetUser.id}> phải tuyệt vọng thế nào mới hỏi câu này...\nThôi thì tôi nói thật nhé..\n- Bạn sẽ sống tới **${age}** tuổi đấy\n\n\t\t\t\t\t\t\t\t\t\t\t\t*${comment}*`;
        const embed = new EmbedBuilder().setColor('#2b2d31').setDescription(dieText);
        return message.reply({ embeds: [embed] });
    }

    if (commandName === '?lock') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Bạn không có quyền Lock kênh!");
        await message.channel.permissionOverwrites.edit(message.guild.id, { SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false });
        const replyMsg = await message.reply("🔒 **KÊNH ĐÃ BỊ KHÓA!** Chỉ Admin và Support mới có thể nhắn tin.");
        setTimeout(() => { message.delete().catch(()=>null); replyMsg.delete().catch(()=>null); }, 3000);
        return;
    }
    
    if (commandName === '?unlock') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Bạn không có quyền Unlock kênh!");
        await message.channel.permissionOverwrites.edit(message.guild.id, { SendMessages: null, SendMessagesInThreads: null, CreatePublicThreads: null });
        const replyMsg = await message.reply("🔓 **KÊNH ĐÃ ĐƯỢC MỞ KHÓA!** Mọi người có thể chat bình thường.");
        setTimeout(() => { message.delete().catch(()=>null); replyMsg.delete().catch(()=>null); }, 3000);
        return;
    }

    if (commandName === '.addadmin') {
        if (!isLocalAdmin(message.member)) return;
        const targetUser = message.mentions.users.first();
        if (!targetUser) return;
        const sConfigs = loadDB('server_configs.json');
        if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = { admins: [] };
        if (!sConfigs[message.guild.id].admins) sConfigs[message.guild.id].admins = [];
        if (!sConfigs[message.guild.id].admins.includes(targetUser.id)) sConfigs[message.guild.id].admins.push(targetUser.id); 
        saveDB('server_configs.json', sConfigs);
        return message.reply(`✅ Đã cấp quyền Bot Admin cho <@${targetUser.id}> tại server này!`);
    }

    if (commandName === '?setup_donhang') {
        if (!isLocalAdmin(message.member)) return;
        const cleanVal = cleanId(args[1]); if (!cleanVal) return;
        const sConfigs = loadDB('server_configs.json'); if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        sConfigs[message.guild.id].orderChannelId = cleanVal; saveDB('server_configs.json', sConfigs);
        return message.reply(`✅ Đã cài đặt kênh nhận Hàng Chờ Đơn Hàng thành công tại: <#${cleanVal}>`);
    }

    if (commandName === '?setup_stock') {
        if (!isLocalAdmin(message.member)) return;
        const cleanVal = cleanId(args[1]); if (!cleanVal) return;
        const sConfigs = loadDB('server_configs.json'); if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        sConfigs[message.guild.id].stockChannelId = cleanVal; saveDB('server_configs.json', sConfigs);
        return message.reply(`⚡ Đã kết nối kênh thông báo Stock tại <#${cleanVal}>`);
    }

    if (commandName === '?setup_payos') {
        if (!isLocalAdmin(message.member)) return;
        const cleanVal = cleanId(args[1]); if (!cleanVal) return;
        const sConfigs = loadDB('server_configs.json'); if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        sConfigs[message.guild.id].payosChannelId = cleanVal; saveDB('server_configs.json', sConfigs);
        return message.reply(`✅ Đã thiết lập kênh Báo Tiền Về (PayOS) thành công tại: <#${cleanVal}>`);
    }

    if (commandName === '?setup_bank') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Lỗi quyền!");
        const embed = new EmbedBuilder().setColor('#2b2d31').setAuthor({ name: '🛒 HỆ THỐNG THANH TOÁN TỰ ĐỘNG' }).setDescription(`Chào mừng đến với **The Hype Shop**!\nĐể thanh toán dịch vụ, vui lòng bấm vào nút bên dưới và nhập số tiền cùng nội dung chuyển khoản.\n\n🔹 *Hệ thống Auto Bank 24/24*\n🔹 *Chỉ cần quét QR là xong*\n🔹 *Xác nhận giao dịch tự động siêu tốc*`).setImage('https://i.ibb.co/fYDNLL9S/mp-ezgif-com-video-to-gif-converter.gif').setFooter({ text: 'The Hype Shop System' });
        const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_open_bank').setLabel('💳 Thanh Toán').setStyle(ButtonStyle.Success));
        await message.channel.send({ embeds: [embed], components: [row] });
        return message.delete().catch(()=>null);
    }
    // =====================================
    // LỆNH SETUP KÊNH TIKTOK DUY NHẤT
    // =====================================
    if (commandName === '?add_dow_tiktok') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Lỗi quyền! Chỉ quản trị viên mới được dùng.");
        const targetChannel = message.mentions.channels.first() || message.guild.channels.cache.get(cleanId(args[1]));
        if (!targetChannel) return message.reply("⚠️ Vui lòng tag kênh! (VD: `?add_dow_tiktok #kênh-tiktok`)");
        
        const sConfigs = loadDB('server_configs.json');
        if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        sConfigs[message.guild.id].tiktokChannelId = targetChannel.id; 
        saveDB('server_configs.json', sConfigs);
        
        return message.reply(`✅ Đã khóa mục tiêu! Link TikTok từ giờ chỉ được gửi và tự động tải video tại kênh: <#${targetChannel.id}>`);
    }

    // =====================================
    // LỆNH SETUP ROLE QUẢN TRỊ VIÊN
    // =====================================
    if (commandName === '?add_role_owner') {
        // Bảo mật: Chỉ chủ Server (Owner) hoặc người cầm key Global Admin mới được setup Role này
        if (message.author.id !== message.guild.ownerId && !config.globalAdmins?.includes(message.author.id)) {
            return message.reply("❌ Quyền tối cao: Chỉ **Chủ Server (Owner)** mới được dùng lệnh này để cấp quyền!");
        }
        
        const targetRoles = message.mentions.roles;
        if (targetRoles.size === 0) return message.reply("⚠️ Vui lòng tag ít nhất 1 role! (VD: `?add_role_owner @RoleSupport @RoleAdmin`)");
        
        const sConfigs = loadDB('server_configs.json');
        if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        if (!sConfigs[message.guild.id].ownerRoles) sConfigs[message.guild.id].ownerRoles = [];
        
        let added = [];
        targetRoles.forEach(role => {
            if (!sConfigs[message.guild.id].ownerRoles.includes(role.id)) {
                sConfigs[message.guild.id].ownerRoles.push(role.id);
                added.push(role.name);
            }
        });
        saveDB('server_configs.json', sConfigs);
        
        return message.reply(`✅ Cấp quyền thành công! Các Role sau đã có full quyền sử dụng bot: **${added.join(', ')}**`);
    }

    if (commandName === '?setup') {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Bạn không có quyền Setup!");
        const type = args[1]?.toLowerCase(); const rawArg = args[2]; const arg3 = args[3];

        if (!type || !rawArg) {
            const embed = new EmbedBuilder().setColor('#e67e22').setTitle('⚙️ TRUNG TÂM CÀI ĐẶT SERVER').setDescription('Dùng lệnh `?setup <chức năng> <giá trị>` để cấu hình hệ thống!')
                .addFields(
                    { name: '🎫 Ticket', value: '`?setup ticket_category <ID Danh Mục>`\n`?setup ticket_log <#kênh>`\n`?setup support_role <@Role1 @Role2...>`' },
                    { name: '🛡️ Xác Minh & Admin', value: '`?setup verify_role <@Role>`\n`?setup unverify_role <@Role1 @Role2...>`\n`?setup admin_role <@Role1 @Role2...>`' },
                    { name: '📈 Cấp Độ (Level)', value: '`?setup level_log <#kênh>`\n`?setup level_role <Cấp> <@Role>`' },
                    { name: '👋 Chào mừng & Thống kê', value: '`?setup welcome_log <#kênh>`\n`?setup goodbye_log <#kênh>`\n`?setup counter_voice <ID Voice>`' },
                    { name: '🛒 Tính Năng Phụ', value: '`?setup_donhang <#kênh>`\n`?setup_stock <#kênh>`\n`?setup_247 <ID Kênh Voice> <@Bot>`\n`?setup_payos <#kênh>`' }
                );
            return message.reply({ embeds: [embed] });
        }

        const allIds = args.slice(2).map(cleanId).filter(Boolean); const cleanVal = allIds[0];
        const sConfigs = loadDB('server_configs.json'); if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = {};
        const conf = sConfigs[message.guild.id];

        if (type === 'support_role') { conf.supportRoleIds = allIds; saveDB('server_configs.json', sConfigs); return message.reply(`✅ Đã cài đặt Role hỗ trợ.`); }
        else if (type === 'unverify_role') { conf.unverifyRoleIds = allIds; saveDB('server_configs.json', sConfigs); return message.reply(`✅ Đã cài đặt Role tước quyền.`); }
        else if (type === 'admin_role') { conf.adminRoles = allIds; saveDB('server_configs.json', sConfigs); return message.reply(`✅ Đã cài đặt Role Admin Bot.`); }

        if (!cleanVal) return message.reply("⚠️ Lỗi: Giá trị bạn nhập không hợp lệ!");

        if (type === 'ticket_category') conf.ticketCategoryId = cleanVal;
        else if (type === 'ticket_log') conf.ticketLogChannelId = cleanVal;
        else if (type === 'verify_role') conf.verifyRoleId = cleanVal;
        else if (type === 'level_log') conf.levelUpChannelId = cleanVal;
        else if (type === 'level_role') { if (!arg3) return; if (!conf.levelRoles) conf.levelRoles = {}; conf.levelRoles[cleanVal] = cleanId(arg3); }
        else if (type === 'welcome_log') conf.welcomeChannelId = cleanVal;
        else if (type === 'goodbye_log') conf.goodbyeChannelId = cleanVal;
        else if (type === 'counter_voice') { conf.counterChannelId = cleanVal; const vc = message.guild.channels.cache.get(cleanVal); if (vc) vc.setName(`ALL MEMBERS: ${message.guild.memberCount}`).catch(()=>{}); }
        else return message.reply("❌ Loại cài đặt không hợp lệ!");

        saveDB('server_configs.json', sConfigs);
        return message.reply(`✅ Cấu hình **${type}** đã được lưu thành công với ID: \`${cleanVal}\``);
    }

    const isTaoPanel = message.content.startsWith('!taopanel');
    const isSetupVerify = message.content.startsWith('!setup_verify');
    const isSetupTicket = message.content.startsWith('!setup_ticket');
    const isSetupWelcome = message.content.startsWith('!setup_welcome');
    const isSetupGoodbye = message.content.startsWith('!setup_goodbye');

    if (isTaoPanel || isSetupVerify || isSetupTicket || isSetupWelcome || isSetupGoodbye) {
        if (!isLocalAdmin(message.member)) return message.reply("❌ Bạn không có quyền sử dụng lệnh này!");
        
        let contentText = ""; 
        let embedData = { title: "Tiêu đề mẫu", description: "*Đang chờ bạn nhập...*", color: 0x3498db };
        if (isSetupVerify) embedData.color = 0x2b2d31; if (isSetupTicket) embedData.color = 0x00ff00;

        const previewMsg = await message.channel.send({ content: "**🔎 BẢN XEM TRƯỚC MẪU:**\n" + contentText, embeds: [createSafeEmbed(embedData, message.guild.name)] });
        const filter = m => m.author.id === message.author.id && m.channel.id === message.channel.id;
        const askStep = async (prompt) => {
            const askMsg = await message.channel.send(`👉 ${prompt} *(hoặc gõ \`bỏ qua\`)*`);
            try {
                const collected = await message.channel.awaitMessages({ filter, max: 1, time: 300000, errors: ['time'] });
                const resMsg = collected.first(); const res = resMsg.content;
                await askMsg.delete().catch(()=>null); await resMsg.delete().catch(()=>null);
                return res.toLowerCase() === 'bỏ qua' ? null : res;
            } catch (err) { return "timeout"; }
        };

        let res = await askStep("Nhập **TIÊU ĐỀ (TITLE)** (Gõ `{server}` sẽ hiển thị tên Server)"); 
        if (res === "timeout") return; 
        if (res) { if (!isTaoPanel) { embedData.title = res; } else { contentText = res; } await previewMsg.edit(isTaoPanel ? {content: "**🔎 BẢN XEM TRƯỚC:**\n" + contentText} : {embeds: [createSafeEmbed(embedData, message.guild.name)]}); }

        res = await askStep("Nhập **NỘI DUNG CHÍNH** (Mẹo: `{name}` = in ra chữ, `{@user}` = tag thẳng mặt, `{server}` = tên Server)"); if (res === "timeout") return; if (res) { embedData.description = res; await previewMsg.edit({ embeds: [createSafeEmbed(embedData, message.guild.name)] }); }
        
        res = await askStep("Nhập **LINK ICON NHỎ GÓC PHẢI** (Phải bắt đầu bằng http)"); 
        if (res === "timeout") return; 
        if (res && res.startsWith('http')) { embedData.thumbnail = res; await previewMsg.edit({ embeds: [createSafeEmbed(embedData, message.guild.name)] }); }
        else if (res) { message.channel.send("⚠️ Link ảnh không hợp lệ, bỏ qua icon.").then(m => setTimeout(()=>m.delete(), 3000)); }

        res = await askStep("Nhập **LINK BANNER TO DƯỚI CÙNG** (Phải bắt đầu bằng http)"); 
        if (res === "timeout") return; 
        if (res && res.startsWith('http')) { embedData.image = res; await previewMsg.edit({ embeds: [createSafeEmbed(embedData, message.guild.name)] }); }
        else if (res) { message.channel.send("⚠️ Link ảnh không hợp lệ, bỏ qua banner.").then(m => setTimeout(()=>m.delete(), 3000)); }

        res = await askStep("Nhập **MÃ MÀU HEX** (VD: #ff0000)"); if (res === "timeout") return; if (res) { try { embedData.color = parseInt(res.replace("#", ""), 16); await previewMsg.edit({ embeds: [createSafeEmbed(embedData, message.guild.name)] }); } catch(e) {} }

        if (isSetupWelcome || isSetupGoodbye) {
            const sConfigs = loadDB('server_configs.json'); if (!sConfigs[message.guild.id]) sConfigs[message.guild.id] = { admins: [] };
            if (isSetupWelcome) sConfigs[message.guild.id].welcomeEmbed = embedData;
            if (isSetupGoodbye) sConfigs[message.guild.id].goodbyeEmbed = embedData;
            saveDB('server_configs.json', sConfigs);
            return message.channel.send(`✅ Đã lưu mẫu Panel thành công! Nhớ gõ lệnh \`?setup ${isSetupWelcome ? 'welcome_log' : 'goodbye_log'} #kênh_của_bạn\` để kích hoạt nhé!`);
        }

        const saveName = await askStep("📝 Đặt **TÊN (ID MẪU)** để lưu lại (VD: mau_1)");
        if (saveName === "timeout" || !saveName) return message.channel.send("❌ Đã hủy quá trình thiết lập!");

        if (isTaoPanel) {
            const allPanels = loadDB('panels.json'); allPanels[saveName.toLowerCase()] = { content: contentText, embed: embedData }; saveDB('panels.json', allPanels);
            await message.channel.send(`✅ Đã lưu panel: \`${saveName.toLowerCase()}\`. Dùng \`/mopanel ${saveName.toLowerCase()}\` để hiện.`);
        } else {
            const allSetups = loadDB('setups.json'); const type = isSetupVerify ? 'verify' : 'ticket'; allSetups[type][saveName.toLowerCase()] = embedData; saveDB('setups.json', allSetups);
            await message.channel.send(`✅ Đã lưu bản mẫu: \`${saveName.toLowerCase()}\`. Gõ \`/${isSetupVerify ? 'setup_verify' : 'setup_ticket'} ${saveName.toLowerCase()}\` để thả bảng này ra kênh!`);
        }
        await previewMsg.edit({ content: "*(Bản xem trước đã hoàn tất)*" });
    }

    if (!message.content.startsWith('!') && !message.content.startsWith('/') && !message.content.startsWith('.') && !message.content.startsWith('?')) {
        const levels = loadDB('levels.json'); const userId = message.author.id; const now = Date.now();
        const levelingConfig = config.leveling || { cooldownSeconds: 60, minXp: 10, maxXp: 25, roles: {} };
        const cooldownMs = levelingConfig.cooldownSeconds * 1000;
        if (!levels[userId]) levels[userId] = { xp: 0, level: 1, lastMessage: 0 };
        if (now - levels[userId].lastMessage > cooldownMs) {
            levels[userId].xp += Math.floor(Math.random() * (levelingConfig.maxXp - levelingConfig.minXp + 1)) + levelingConfig.minXp;
            levels[userId].lastMessage = now; const xpNeeded = levels[userId].level * 150; 
            if (levels[userId].xp >= xpNeeded) {
                levels[userId].xp -= xpNeeded; levels[userId].level += 1;
                const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[message.guild.id] || {};
                const targetChannelId = cleanId(conf.levelUpChannelId) || cleanId(config.systems.levelUpChannelId);
                if (targetChannelId) {
                    const levelChannel = message.guild.channels.cache.get(targetChannelId);
                    if (levelChannel) levelChannel.send(`🎉 <@${userId}> đã lên **level ${levels[userId].level}**!`).catch(()=>null);
                }
            }
            saveDB('levels.json', levels);
        }
    }
});

// CẤU TRÚC LẠI XƯƠNG SỐNG TƯƠNG TÁC BOT
client.on('interactionCreate', async (interaction) => {
    if (!interaction.inGuild()) return;

    try {
        // 🔮 1. AUTOCOMPLETE
        if (interaction.isAutocomplete()) {
            if (!isMainBot) return;
            const focusedValue = (interaction.options.getFocused() || '').toLowerCase(); let filtered = [];
            if (interaction.commandName === 'mopanel') filtered = Object.keys(loadDB('panels.json')).filter(n => n.includes(focusedValue)).slice(0, 25);
            else if (interaction.commandName === 'setup_verify') filtered = Object.keys(loadDB('setups.json').verify || {}).filter(n => n.includes(focusedValue)).slice(0, 25);
            else if (interaction.commandName === 'setup_ticket') filtered = Object.keys(loadDB('setups.json').ticket || {}).filter(n => n.includes(focusedValue)).slice(0, 25);
            await interaction.respond(filtered.map(name => ({ name, value: name }))).catch(()=>null);
            return;
        }

        // 🌟 2. MODAL SUBMIT (ĐIỀN FORM - VD: OTP, PAYOS)
        if (interaction.isModalSubmit()) {
            if (!isMainBot) return;
            
            if (interaction.customId === 'modal_register') {
                const u = interaction.fields.getTextInputValue('reg_user');
                const p = interaction.fields.getTextInputValue('reg_pass');
                const e = interaction.fields.getTextInputValue('reg_email');
                
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                pendingRegisters.set(interaction.user.id, { user: u, pass: p, email: e, otp: otp, expires: Date.now() + 300000 });

                await interaction.reply({ content: `⏳ Đang gửi mã xác thực tới \`${e}\`...`, flags: MessageFlags.Ephemeral });

                const mailOptions = {
                    from: `TxH System <${EMAIL_CUA_SEP}>`,
                    to: e,
                    subject: 'Mã xác thực đăng ký TxH Panel',
                    text: `Chào ${u},\n\nMã xác thực (OTP) của bạn là: ${otp}\nMã này sẽ hết hạn trong 5 phút.\n\nTxH System.`
                };

                try {
                    await transporter.sendMail(mailOptions);
                    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_enter_otp').setLabel('Nhập mã OTP').setStyle(ButtonStyle.Success));
                    await interaction.editReply({ content: `✅ Đã gửi mã xác thực đến email **${e}**. Vui lòng kiểm tra (cả hộp thư rác) và bấm nút bên dưới để nhập mã.`, components: [row] });
                } catch (err) {
                    console.error("Lỗi gửi mail:", err);
                    await interaction.editReply({ content: `❌ Lỗi: Không thể gửi email. Vui lòng kiểm tra lại cấu hình Gmail hoặc địa chỉ nhận!` });
                }
                return;
            }

            if (interaction.customId === 'modal_otp') {
                const inputOtp = interaction.fields.getTextInputValue('input_otp');
                const data = pendingRegisters.get(interaction.user.id);

                if (!data || Date.now() > data.expires) {
                    pendingRegisters.delete(interaction.user.id);
                    return interaction.reply({ content: '❌ Mã OTP đã hết hạn! Vui lòng /register lại.', flags: MessageFlags.Ephemeral });
                }

                if (inputOtp !== data.otp) return interaction.reply({ content: '❌ Mã OTP không chính xác!', flags: MessageFlags.Ephemeral });

                await interaction.reply({ content: '⏳ Đang khởi tạo Panel cho bạn...', flags: MessageFlags.Ephemeral });

                try {
                    const url = `http://hieusbeosauth.onlinewebshop.net/bot_api.php?secret=TXH_SECRET_KEY_123&action=register_panel&u=${encodeURIComponent(data.user)}&p=${encodeURIComponent(data.pass)}&e=${encodeURIComponent(data.email)}`;
                    const res = await fetch(url);
                    const text = await res.text();

                    if (text.includes('Success')) {
                        pendingRegisters.delete(interaction.user.id);
                        const embed = new EmbedBuilder()
                            .setColor('#2ECC71')
                            .setTitle('🎉 ĐĂNG KÝ PANEL THÀNH CÔNG')
                            .setDescription(`Chào mừng **${data.user}**!\n\n🌐 **Link Panel:** http://hieusbeosauth.onlinewebshop.net/\n👤 **Tài khoản:** \`${data.user}\`\n🔑 **Mật khẩu:** \`${data.pass}\`\n\n*Lưu ý: API Key cho tool của bạn sẽ là: \`owner=${data.user}\`*`);
                        await interaction.editReply({ content: null, embeds: [embed] });
                    } else {
                        await interaction.editReply({ content: `❌ Lỗi từ máy chủ Web: ${text}` });
                    }
                } catch (e) {
                    console.error("Fetch API Error: ", e);
                    await interaction.editReply({ content: '❌ Không thể kết nối đến máy chủ Web! (Kiểm tra lại Link API)' });
                }
                return;
            }

            if (interaction.customId === 'modal_pay_trung' || interaction.customId === 'modal_pay_hieu') {
                const amountStr = interaction.fields.getTextInputValue('amount').replace(/\D/g, '');
                const amount = parseInt(amountStr);
                const description = interaction.fields.getTextInputValue('desc');
                const isTrung = interaction.customId === 'modal_pay_trung';
                const payosClient = isTrung ? payosTrung : payosHieu;
                const ownerName = isTrung ? "Nguyễn Thành Trung" : "Nguyễn Thanh Hiếu";

                if (isNaN(amount) || amount < 2000) return interaction.reply({ content: "❌ Lỗi: Số tiền thanh toán tối thiểu là 2,000 VNĐ!", flags: MessageFlags.Ephemeral });
                await interaction.reply({ content: "⏳ Đang kết nối tới Ngân Hàng để tạo mã QR...", flags: MessageFlags.Ephemeral });

                const orderCode = Number(String(Date.now()).slice(-6) + Math.floor(Math.random() * 1000)); 
                const pendingOrders = loadDB('pending_orders.json'); pendingOrders[orderCode.toString()] = interaction.user.id; saveDB('pending_orders.json', pendingOrders);

                try {
                    const paymentLink = await payosClient.createPaymentLink({ orderCode: orderCode, amount: amount, description: description, cancelUrl: "https://discord.gg/v3X86U2ENW", returnUrl: "https://discord.gg/v3X86U2ENW" });
                    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(paymentLink.qrCode)}`;
                    const embed = new EmbedBuilder()
                        .setColor(isTrung ? '#3498db' : '#e67e22').setAuthor({ name: `🛒 HỆ THỐNG THANH TOÁN | CHỦ TK: ${ownerName.toUpperCase()}` })
                        .setDescription(`Vui lòng mở App Ngân Hàng quét mã QR để thanh toán. Hệ thống sẽ **TỰ ĐỘNG XÁC NHẬN** sau khi tiền về!`)
                        .addFields({ name: '💰 Số tiền', value: `**${amount.toLocaleString('vi-VN')} VNĐ**`, inline: true }, { name: '📝 Nội dung (BẮT BUỘC)', value: `\`${description}\``, inline: true })
                        .setImage(qrImageUrl).setFooter({ text: 'The Hype Shop System' });
                    await interaction.editReply({ content: `<@${interaction.user.id}> Mã QR của bạn đây:`, embeds: [embed] });
                } catch (error) { 
                    console.error(error);
                    await interaction.editReply('❌ Đã có lỗi xảy ra. Sếp kiểm tra lại API Key PayOS xem đúng chưa nhé!'); 
                }
                return;
            }
            return;
        }

        // 🛡️ 3. NÚT BẤM (BUTTONS)
        if (interaction.isButton()) {
            if (!isMainBot) return;

            if (interaction.customId === 'btn_enter_otp') {
                if (!pendingRegisters.has(interaction.user.id)) return interaction.reply({ content: '❌ Bạn chưa đăng ký hoặc phiên đã hết hạn!', flags: MessageFlags.Ephemeral });
                const modal = new ModalBuilder().setCustomId('modal_otp').setTitle('Xác thực Email');
                const otpIn = new TextInputBuilder().setCustomId('input_otp').setLabel('Nhập mã 6 số từ Email').setStyle(TextInputStyle.Short).setMaxLength(6).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(otpIn));
                await interaction.showModal(modal);
                return;
            }

            if (interaction.customId === 'btn_verify') {
                const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[interaction.guildId] || {};
                const verifyRoleId = cleanId(conf.verifyRoleId) || cleanId(config.systems.verifyRoleId);
                if (!verifyRoleId) return interaction.reply({ content: '❌ Admin chưa cài đặt Role xác minh. Báo Admin gõ `?setup verify_role @Role`.', flags: MessageFlags.Ephemeral });
                const verifyRole = interaction.guild.roles.cache.get(verifyRoleId);
                if (!verifyRole) return interaction.reply({ content: '❌ Lỗi hệ thống: Role xác minh không còn tồn tại trên Server.', flags: MessageFlags.Ephemeral });
                if (interaction.member.roles.cache.has(verifyRole.id)) return interaction.reply({ content: '✅ Bạn đã xác minh từ trước rồi! Cứ thế mà trải nghiệm server thôi nhé.', flags: MessageFlags.Ephemeral });
                try {
                    await interaction.member.roles.add(verifyRole);
                    const customUnverifyIds = conf.unverifyRoleIds || [];
                    const unverifyRolesArray = customUnverifyIds.length > 0 ? customUnverifyIds : (Array.isArray(config.systems.unverifyRoleIds) ? config.systems.unverifyRoleIds : []);
                    for (const unverifyId of unverifyRolesArray) { 
                        const cleanURole = cleanId(unverifyId); const uRole = interaction.guild.roles.cache.get(cleanURole); 
                        if (uRole && interaction.member.roles.cache.has(uRole.id)) await interaction.member.roles.remove(uRole); 
                    }
                    return interaction.reply({ content: '✅ Xác minh thành công! Bạn đã được cấp quyền truy cập server.', flags: MessageFlags.Ephemeral });
                } catch (error) { return interaction.reply({ content: '❌ Bot không đủ quyền. Báo Admin kéo Role Bot lên trên nhé!', flags: MessageFlags.Ephemeral }).catch(()=>null); }
            }

            if (interaction.customId === 'btn_ticket') {
                const existingChannel = interaction.guild.channels.cache.find(c => c.name === `ticket-${interaction.user.username.toLowerCase()}`);
                if (existingChannel) return interaction.reply({ content: `❌ Bạn đã có một ticket đang mở tại <#${existingChannel.id}>`, flags: MessageFlags.Ephemeral });
                const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[interaction.guildId] || {};
                let permissions = [ { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] }, { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] } ];
                const customSupportIds = conf.supportRoleIds || []; const supportRolesArray = customSupportIds.length > 0 ? customSupportIds : (Array.isArray(config.systems.supportRoleIds) ? config.systems.supportRoleIds : []);
                for (const roleId of supportRolesArray) { const cleanRole = cleanId(roleId); if (interaction.guild.roles.cache.has(cleanRole)) { permissions.push({ id: cleanRole, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }); } }
                let categoryId = cleanId(conf.ticketCategoryId) || cleanId(config.systems.ticketCategoryId);
                if (categoryId && !interaction.guild.channels.cache.has(categoryId)) categoryId = null;
                const ticketChannel = await interaction.guild.channels.create({ name: `ticket-${interaction.user.username}`, type: ChannelType.GuildText, parent: categoryId, permissionOverwrites: permissions }).catch(e => { return null; });
                if (!ticketChannel) return interaction.reply({ content: "❌ Bot không có quyền tạo kênh, vui lòng báo Admin kiểm tra lại quyền của Bot!", flags: MessageFlags.Ephemeral });
                const welcomeEmbed = new EmbedBuilder().setTitle('🎫 Ticket Hỗ Trợ').setDescription(`Xin chào <@${interaction.user.id}>!\nVui lòng mô tả vấn đề.\n*Bấm nút để đóng ticket.*`).setColor('#3498db');
                const closeBtn = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_request_close').setLabel('Đóng Ticket').setStyle(ButtonStyle.Danger).setEmoji('🔒'));
                let supportMentions = supportRolesArray.map(id => cleanId(id)).filter(id => interaction.guild.roles.cache.has(id)).map(id => `<@&${id}>`).join(' ');
                await ticketChannel.send({ content: `<@${interaction.user.id}> | ${supportMentions}`, embeds: [welcomeEmbed], components: [closeBtn] });
                return interaction.reply({ content: `✅ Ticket đã tạo tại <#${ticketChannel.id}>`, flags: MessageFlags.Ephemeral });
            }

            if (interaction.customId === 'btn_request_close') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Chỉ Admin/Support mới có quyền đóng!", flags: MessageFlags.Ephemeral });
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_confirm_close').setLabel('Chắc chắn đóng').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('btn_cancel_close').setLabel('Hủy').setStyle(ButtonStyle.Secondary));
                return interaction.reply({ content: '⚠️ Bạn có chắc muốn đóng ticket này?', components: [row], flags: MessageFlags.Ephemeral });
            }
            
            if (interaction.customId === 'btn_cancel_close') return interaction.message.delete().catch(()=>null);

            if (interaction.customId === 'btn_confirm_close') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Lỗi quyền!", flags: MessageFlags.Ephemeral });
                await interaction.update({ content: '⏳ Đang sao lưu và đóng...', components: [] });
                let messages = []; let lastId;
                for (let i = 0; i < 5; i++) { 
                    const options = { limit: 100 }; if (lastId) options.before = lastId; const fetched = await interaction.channel.messages.fetch(options);
                    if (fetched.size === 0) break; messages.push(...fetched.values()); lastId = fetched.last().id; if (fetched.size < 100) break;
                }
                messages.reverse(); let transcriptText = `========== LỊCH SỬ CHAT TICKET: ${interaction.channel.name} ==========\n\n`;
                messages.forEach(m => {
                    const time = new Date(m.createdTimestamp).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }); transcriptText += `[${time}] ${m.author.tag}:\n${m.content}\n`;
                    if (m.attachments.size > 0) transcriptText += `[Ảnh đính kèm]: ${m.attachments.map(a => a.url).join(', ')}\n`; transcriptText += `--------------------------------------------------\n`;
                });
                const attachment = new AttachmentBuilder(Buffer.from(transcriptText, 'utf8'), { name: `transcript-${interaction.channel.name}.txt` });
                const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[interaction.guildId] || {};
                const logChannelId = cleanId(conf.ticketLogChannelId) || cleanId(config.systems.ticketLogChannelId); const logChannel = interaction.guild.channels.cache.get(logChannelId);
                if (logChannel) {
                    const logEmbed = new EmbedBuilder().setTitle('🎫 TICKET ĐÃ ĐÓNG').setColor('#ff0000').addFields({ name: 'Tên Ticket', value: `${interaction.channel.name}`, inline: true }, { name: 'Người đóng', value: `<@${interaction.user.id}>`, inline: true }).setTimestamp();
                    await logChannel.send({ embeds: [logEmbed], files: [attachment] }).catch(console.error);
                }
                setTimeout(() => interaction.channel.delete().catch(()=>null), 3000);
                return;
            }

            if (interaction.customId.startsWith('role_')) {
                const roleMap = { 'role_minecraft': 'ID_ROLE_MINECRAFT', 'role_roblox': 'ID_ROLE_ROBLOX', 'role_valorant': 'ID_ROLE_VALORANT', 'role_lol': 'ID_ROLE_LOL', 'role_freefire': 'ID_ROLE_FREEFIRE', 'role_lienquan': 'ID_ROLE_LIENQUAN', 'role_csgo': 'ID_ROLE_CSGO' };
                const roleId = cleanId(roleMap[interaction.customId]);
                if (!roleId || roleId.includes('ID_ROLE')) return interaction.reply({ content: '⚠️ Admin chưa cài đặt ID Role trong Source Code!', flags: MessageFlags.Ephemeral });
                const role = interaction.guild.roles.cache.get(roleId);
                if (!role) return interaction.reply({ content: '❌ Không tìm thấy Role này trên Server!', flags: MessageFlags.Ephemeral });
                if (interaction.member.roles.cache.has(role.id)) {
                    await interaction.member.roles.remove(role); return interaction.reply({ content: `✅ Đã GỠ role **${role.name}** khỏi bạn!`, flags: MessageFlags.Ephemeral });
                } else {
                    await interaction.member.roles.add(role); return interaction.reply({ content: `✅ Đã THÊM role **${role.name}** cho bạn!`, flags: MessageFlags.Ephemeral });
                }
            }

            if (interaction.customId === 'btn_gaw_enter') {
                const giveaways = loadDB('giveaways.json'); const gaw = giveaways[interaction.message.id];
                if (!gaw) return interaction.reply({ content: '❌ Giveaway này đã lỗi hoặc không tồn tại!', flags: MessageFlags.Ephemeral });
                if (gaw.ended) return interaction.reply({ content: '❌ Giveaway này đã kết thúc rồi!', flags: MessageFlags.Ephemeral });
                if (gaw.participants.includes(interaction.user.id)) return interaction.reply({ content: 'Bạn đã tham gia sự kiện này rồi! Chúc bạn may mắn nhé 🍀', flags: MessageFlags.Ephemeral });
                gaw.participants.push(interaction.user.id); saveDB('giveaways.json', giveaways);
                return interaction.reply({ content: '🎉 Tham gia thành công! Đợi kết quả nhé!', flags: MessageFlags.Ephemeral });
            }

            if (interaction.customId === 'btn_order_complete' || interaction.customId === 'btn_order_cancel') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Lỗi quyền!", flags: MessageFlags.Ephemeral });
                const isComplete = interaction.customId === 'btn_order_complete'; const oldEmbed = interaction.message.embeds[0];
                const newEmbed = EmbedBuilder.from(oldEmbed).setColor(isComplete ? '#2ECC71' : '#E74C3C').setAuthor({ name: `${oldEmbed.author.name.split(' | ')[0]} | ${isComplete ? 'Đơn đã hoàn thành' : 'Đơn đã hủy'}` });
                newEmbed.setFields(oldEmbed.fields.map(f => f.name === 'Trạng thái' ? { name: f.name, value: isComplete ? '✅ Đã hoàn tất' : '❌ Đã hủy', inline: f.inline } : f));
                await interaction.message.delete().catch(()=>null); await interaction.channel.send({ content: interaction.message.content, embeds: [newEmbed] });
                return interaction.reply({ content: `✅ Đã xong!`, flags: MessageFlags.Ephemeral });
            }

            if (interaction.customId === 'btn_open_bank') {
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bank_trung').setLabel('💳 Thanh Toán Cho Trung').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('bank_hieu').setLabel('💳 Thanh Toán Cho Hiếu').setStyle(ButtonStyle.Secondary)
                );
                return interaction.reply({ content: "**Bạn muốn thanh toán vào tài khoản của ai?**", components: [row], flags: MessageFlags.Ephemeral });
            }

            if (interaction.customId === 'bank_trung' || interaction.customId === 'bank_hieu') {
                const isTrung = interaction.customId === 'bank_trung';
                const modal = new ModalBuilder()
                    .setCustomId(isTrung ? 'modal_pay_trung' : 'modal_pay_hieu')
                    .setTitle(`Tạo QR Thanh Toán (${isTrung ? 'Nguyễn Thành Trung' : 'Nguyễn Thanh Hiếu'})`);
                const amountInput = new TextInputBuilder().setCustomId('amount').setLabel('Số tiền thanh toán (VNĐ - VD: 50000)').setStyle(TextInputStyle.Short).setRequired(true).setMinLength(4).setMaxLength(8);
                const descInput = new TextInputBuilder().setCustomId('desc').setLabel('Nội dung chuyển khoản (Không dấu)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(25); 
                modal.addComponents(new ActionRowBuilder().addComponents(amountInput), new ActionRowBuilder().addComponents(descInput));
                await interaction.showModal(modal); 
                return;
            }
            return;
        }

        // 🛠️ 4. XỬ LÝ LỆNH GẠCH CHÉO (SLASH COMMANDS) 
        if (interaction.isChatInputCommand()) {
            if (!isMainBot) return;

            if (interaction.commandName === 'avt') {
                const targetUser = interaction.options.getUser('user') || interaction.user;
                const avatarEmbed = new EmbedBuilder().setColor('#2b2d31').setTitle(`📸 Avatar của ${targetUser.username}`).setImage(targetUser.displayAvatarURL({ extension: 'png', dynamic: true, size: 1024 })).setFooter({ text: `Yêu cầu bởi ${interaction.user.username}` });
                return interaction.reply({ embeds: [avatarEmbed] });
            }

            if (interaction.commandName === 'gay') {
                const targetUser = interaction.options.getUser('user') || interaction.user; const percent = Math.floor(Math.random() * 101);
                let conclusion = percent > 50 ? "GAY RÕ LUÔN ANH EM ƠI !!!" : "THẰNG NÀY LIÊM ÁC !!!";
                const gayEmbed = new EmbedBuilder().setColor('#FF69B4').setTitle('🏳️‍🌈 Máy Quét Nhân Phẩm 🏳️‍🌈').setDescription(`Mọi người xem thằng <@${targetUser.id}> có bao nhiêu % là gay nhé :>\n\n**${percent}%** cơ à haha :))\n\n**${conclusion}**`).setThumbnail(targetUser.displayAvatarURL({ dynamic: true })).setFooter({ text: `Được test bởi ${interaction.user.username}` });
                return interaction.reply({ embeds: [gayEmbed] });
            }

            if (interaction.commandName === 'die') {
                const targetUser = interaction.options.getUser('user') || interaction.user;
                const age = Math.floor(Math.random() * (105 - 70 + 1)) + 70;
                const comment = age >= 90 ? "Thọ phết đó fennn" : "Lạc quan lên nàoo";
                const dieText = `Không biết <@${targetUser.id}> phải tuyệt vọng thế nào mới hỏi câu này...\nThôi thì tôi nói thật nhé..\n- Bạn sẽ sống tới **${age}** tuổi đấy\n\n\t\t\t\t\t\t\t\t\t\t\t\t*${comment}*`;
                const embed = new EmbedBuilder().setColor('#2b2d31').setDescription(dieText);
                return interaction.reply({ embeds: [embed] });
            }

            if (interaction.commandName === 'kiss') {
                const target = interaction.options.getUser('user');
                if (target.id === interaction.user.id) return interaction.reply({ content: "Đừng tự kỉ thế chứ sếp, tag người khác đi!", flags: MessageFlags.Ephemeral });
                if (target.bot) return interaction.reply({ content: "Bot không biết yêu đâu nha!", flags: MessageFlags.Ephemeral });
                
                const now = Date.now(); const cdKey = interaction.user.id + '_kiss'; const lastUsed = actionCooldowns.get(cdKey) || 0;
                if (now - lastUsed < 5 * 60 * 1000) {
                    const timeLeft = Math.ceil((5 * 60 * 1000 - (now - lastUsed)) / 1000);
                    return interaction.reply({ content: `⏳ Sếp từ từ đã, tém tém lại! Đợi **${Math.floor(timeLeft/60)} phút ${timeLeft%60} giây** nữa mới được hôn tiếp nha!`, flags: MessageFlags.Ephemeral });
                }
                actionCooldowns.set(cdKey, now);

                const { db, key, data } = getIntimacy(interaction.user.id, target.id);
                const pts = Math.floor(Math.random() * 4) + 2; data.points += pts; saveDB('intimacy.json', db);
                const embed = new EmbedBuilder().setColor('#FF69B4').setDescription(`💋 <@${interaction.user.id}> vừa trao một nụ hôn nồng cháy cho <@${target.id}>!\n*(💖 Điểm thân mật tăng +${pts} -> Tổng: ${data.points})*`).setImage('https://i.ibb.co/C5zdq3C9/tenor.gif');
                return interaction.reply({ content: `<@${interaction.user.id}> <@${target.id}>`, embeds: [embed] });
            }

            if (interaction.commandName === 'hug') {
                const target = interaction.options.getUser('user');
                if (target.id === interaction.user.id) return interaction.reply({ content: "Tự ôm chính mình à? Tội nghiệp quá...", flags: MessageFlags.Ephemeral });
                if (target.bot) return interaction.reply({ content: "Máy móc sắt thép cứng lắm ôm không sướng đâu!", flags: MessageFlags.Ephemeral });

                const now = Date.now(); const cdKey = interaction.user.id + '_hug'; const lastUsed = actionCooldowns.get(cdKey) || 0;
                if (now - lastUsed < 5 * 60 * 1000) {
                    const timeLeft = Math.ceil((5 * 60 * 1000 - (now - lastUsed)) / 1000);
                    return interaction.reply({ content: `⏳ Sếp dính thính rồi à! Đợi **${Math.floor(timeLeft/60)} phút ${timeLeft%60} giây** nữa mới được ôm tiếp nha!`, flags: MessageFlags.Ephemeral });
                }
                actionCooldowns.set(cdKey, now);

                const { db, key, data } = getIntimacy(interaction.user.id, target.id);
                const pts = Math.floor(Math.random() * 3) + 1; data.points += pts; saveDB('intimacy.json', db);
                const embed = new EmbedBuilder().setColor('#FFB6C1').setDescription(`🫂 <@${interaction.user.id}> ôm chầm lấy <@${target.id}> thật ấm áp!\n*(💖 Điểm thân mật tăng +${pts} -> Tổng: ${data.points})*`).setImage('https://i.ibb.co/W4DbX4Dz/anime-hug-gif-7.gif');
                return interaction.reply({ content: `<@${interaction.user.id}> <@${target.id}>`, embeds: [embed] });
            }

            if (interaction.commandName === 'dating') {
                const target = interaction.options.getUser('user');
                if (target.id === interaction.user.id || target.bot) return interaction.reply({ content: "Đối tượng không hợp lệ!", flags: MessageFlags.Ephemeral });
                const { db, key, data } = getIntimacy(interaction.user.id, target.id);
                if (data.status === 'dating' || data.status === 'married') return interaction.reply("Hai người đã thành đôi rồi mà!");
                if (data.points < 50) return interaction.reply(`Tình cảm chưa đủ lớn nha! (Hiện tại: ${data.points}/50 điểm). Hãy cày thêm /kiss hoặc /hug!`);
                data.status = 'dating'; saveDB('intimacy.json', db);
                
                const embed = new EmbedBuilder().setColor('#e74c3c').setDescription(`💐 **TIN VUI!** <@${interaction.user.id}> đã ngỏ lời thành công với <@${target.id}>. Hai người chính thức Hẹn Hò!`).setImage('https://i.ibb.co/cSHrsQTR/f47dbb0e221db2f05d06164b57636874.gif');
                return interaction.reply({ content: `<@${interaction.user.id}> <@${target.id}>`, embeds: [embed] });
            }

            if (interaction.commandName === 'marry') {
                const target = interaction.options.getUser('user');
                if (target.id === interaction.user.id || target.bot) return interaction.reply({ content: "Đối tượng không hợp lệ!", flags: MessageFlags.Ephemeral });
                const { db, key, data } = getIntimacy(interaction.user.id, target.id);
                if (data.status === 'married') return interaction.reply("Cưới nhau rồi còn cưới gì nữa!");
                if (data.status !== 'dating') return interaction.reply("Phải hẹn hò trước rồi mới cưới được chứ! Hãy dùng lệnh /dating");
                if (data.points < 100) return interaction.reply(`Chưa đủ chín muồi để lên phường đâu! (Hiện tại: ${data.points}/100 điểm).`);
                data.status = 'married'; saveDB('intimacy.json', db);
                
                const embed = new EmbedBuilder().setColor('#f1c40f').setDescription(`💍 💒 **ĐÁM CƯỚI THẾ KỶ!** Xin chúc mừng <@${interaction.user.id}> và <@${target.id}> đã chính thức về chung một nhà!`).setImage('https://i.ibb.co/GQpmJz70/0191f989bab551e76a452b5c2fdf8c34.gif');
                return interaction.reply({ content: `<@${interaction.user.id}> <@${target.id}>`, embeds: [embed] });
            }

            if (interaction.commandName === 'register') {
                const modal = new ModalBuilder().setCustomId('modal_register').setTitle('Đăng ký Panel TxH Store');
                const userIn = new TextInputBuilder().setCustomId('reg_user').setLabel('Tên đăng nhập').setStyle(TextInputStyle.Short).setRequired(true);
                const passIn = new TextInputBuilder().setCustomId('reg_pass').setLabel('Mật khẩu').setStyle(TextInputStyle.Short).setRequired(true);
                const emailIn = new TextInputBuilder().setCustomId('reg_email').setLabel('Email (Để nhận mã OTP)').setStyle(TextInputStyle.Short).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(userIn), new ActionRowBuilder().addComponents(passIn), new ActionRowBuilder().addComponents(emailIn));
                await interaction.showModal(modal);
                return;
            }

            if (interaction.commandName === 'lendon') {
                const customer = interaction.options.getUser('user'); const item = interaction.options.getString('item');
                const sConfigs = loadDB('server_configs.json'); const orderChannelId = cleanId((sConfigs[interaction.guildId] || {}).orderChannelId);
                if (!orderChannelId) return interaction.reply({ content: '❌ Admin chưa cài đặt kênh hàng chờ! Gõ `?setup_donhang #kênh` để thiết lập trước nhé.', flags: MessageFlags.Ephemeral });
                const orderChannel = interaction.guild.channels.cache.get(orderChannelId);
                if (!orderChannel) return interaction.reply({ content: '❌ Kênh hàng chờ không tồn tại hoặc bot không có quyền truy cập!', flags: MessageFlags.Ephemeral });

                const randomCode = 'TXH_' + Math.floor(10000 + Math.random() * 90000);
                const ticketName = interaction.channel.name;

                const embed = new EmbedBuilder().setColor('#F1C40F').setAuthor({ name: `${interaction.user.username} | Đơn hàng mới`, iconURL: interaction.user.displayAvatarURL() }).setTitle(`📦 ${item}`).addFields( { name: 'Mã đơn hàng', value: `\`${randomCode}\``, inline: true }, { name: 'Ticket', value: `🔒 \`#${ticketName}\``, inline: true }, { name: 'Trạng thái', value: '⏳ Đang chờ xử lý', inline: true }).setTimestamp();
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_order_complete').setEmoji('✅').setStyle(ButtonStyle.Success), new ButtonBuilder().setCustomId('btn_order_cancel').setEmoji('❌').setStyle(ButtonStyle.Danger));
                await orderChannel.send({ content: `<@${customer.id}>`, embeds: [embed], components: [row] });
                return interaction.reply({ content: `✅ Đã lên đơn thành công cho khách hàng <@${customer.id}> và chuyển sang bảng <#${orderChannelId}>!`, flags: MessageFlags.Ephemeral });
            }

            if (interaction.commandName === 'set_stock') {
                const fruits = interaction.options.getString('fruits');
                const imageUrl = interaction.options.getString('image');
                saveDB('stock.json', { lastUpdate: Date.now(), fruits: fruits, image: imageUrl });
                const sConfigs = loadDB('server_configs.json');
                const stockChannelId = cleanId((sConfigs[interaction.guildId] || {}).stockChannelId);
                const embed = new EmbedBuilder().setColor('#00FFFF').setAuthor({ name: '⚡ [ ＢＬＯＸ ＦＲＵＩＴＳ ＳＴＯＣＫ ] ⚡' }).setTitle('>>> ＳＹＳＴＥＭ ＵＰＤＡＴＥ //').setDescription(`**DỮ LIỆU KHO HIỆN TẠI:**\n\`\`\`yaml\n${fruits}\n\`\`\``).addFields({ name: 'Người mã hóa', value: `<@${interaction.user.id}>`, inline: true }, { name: 'Đồng bộ hóa', value: `<t:${Math.floor(Date.now()/1000)}:R>`, inline: true }).setTimestamp().setFooter({ text: 'T H E  H Y P E  S H O P  |  N e t w o r k', iconURL: client.user.displayAvatarURL() });
                if (imageUrl && imageUrl.startsWith('http')) embed.setImage(imageUrl);
                if (stockChannelId) { const channel = interaction.guild.channels.cache.get(stockChannelId); if (channel) { await channel.send({ content: `🔔 **@everyone DỮ LIỆU STOCK MỚI ĐÃ ĐƯỢC CẬP NHẬT!!**`, embeds: [embed] }); } }
                return interaction.reply({ content: `✅ Đã ghi đè dữ liệu Stock thành công!`, flags: MessageFlags.Ephemeral });
            }

            if (interaction.commandName === 'stock') {
                const stockData = loadDB('stock.json');
                const embed = new EmbedBuilder().setColor('#00FFFF').setAuthor({ name: '⚡ [ ＣＵＲＲＥＮＴ ＳＴＯＣＫ ] ⚡' }).setDescription(`**CÁC TRÁI ĐANG BÁN:**\n\`\`\`yaml\n${stockData.fruits || "Đang trống"}\n\`\`\``).addFields({ name: 'Cập nhật lần cuối', value: `<t:${Math.floor((stockData.lastUpdate || Date.now())/1000)}:R>`, inline: true }).setFooter({ text: 'T H E  H Y P E  S H O P  |  N e t w o r k' });
                if (stockData.image && stockData.image.startsWith('http')) embed.setImage(stockData.image);
                return interaction.reply({ embeds: [embed] });
            }

            if (interaction.commandName === 'mopanel') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Lỗi quyền!", flags: MessageFlags.Ephemeral });
                const name = interaction.options.getString('name').toLowerCase();
                const panels = loadDB('panels.json');
                if (!panels[name]) return interaction.reply({ content: `❌ Không tìm thấy panel: \`${name}\``, flags: MessageFlags.Ephemeral });
                const embed = createSafeEmbed(panels[name].embed, interaction.guild.name);
                await interaction.channel.send({ content: panels[name].content || null, embeds: [embed] });
                return interaction.reply({ content: '✅ Đã gửi panel!', flags: MessageFlags.Ephemeral });
            }

            if (interaction.commandName === 'setup_verify') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Lỗi quyền!", flags: MessageFlags.Ephemeral });
                const name = interaction.options.getString('name').toLowerCase();
                const setups = loadDB('setups.json');
                if (!setups.verify || !setups.verify[name]) return interaction.reply({ content: `❌ Không tìm thấy mẫu: \`${name}\``, flags: MessageFlags.Ephemeral });
                const embed = createSafeEmbed(setups.verify[name], interaction.guild.name);
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_verify').setLabel('VERIFY').setStyle(ButtonStyle.Primary).setEmoji('🛡️'));
                await interaction.channel.send({ embeds: [embed], components: [row] });
                return interaction.reply({ content: '✅ Đã thả bảng Verify!', flags: MessageFlags.Ephemeral });
            }

            if (interaction.commandName === 'setup_ticket') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Lỗi quyền!", flags: MessageFlags.Ephemeral });
                const name = interaction.options.getString('name').toLowerCase();
                const setups = loadDB('setups.json');
                if (!setups.ticket || !setups.ticket[name]) return interaction.reply({ content: `❌ Không tìm thấy mẫu: \`${name}\``, flags: MessageFlags.Ephemeral });
                const embed = createSafeEmbed(setups.ticket[name], interaction.guild.name);
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_ticket').setLabel('Mở Ticket Hỗ Trợ').setStyle(ButtonStyle.Success).setEmoji('🎫'));
                await interaction.channel.send({ embeds: [embed], components: [row] });
                return interaction.reply({ content: '✅ Đã thả bảng Ticket!', flags: MessageFlags.Ephemeral });
            }

            if (interaction.commandName === 'play') {
                let query = interaction.options.getString('url').trim();
                const voiceChannel = interaction.member.voice.channel;
                if (!voiceChannel) return interaction.reply({ content: '❌ Bạn phải vào kênh thoại trước!', flags: MessageFlags.Ephemeral });

                await interaction.deferReply();
                try {
                    if (query.includes('soundcloud.com') && query.includes('?')) query = query.split('?')[0];
                    if (query.includes('youtube.com') && query.includes('&list=')) query = query.split('&list=')[0]; 

                    const validation = await play.validate(query);
                    if (!validation) return interaction.editReply('❌ Lỗi link!');

                    let videoInfo; let stream;
                    if (validation === 'yt_video') {
                        videoInfo = (await play.video_info(query)).video_details; stream = await play.stream(query);
                    } else if (validation === 'so_track') {
                        const soInfo = await play.soundcloud(query); videoInfo = { title: soInfo.name, url: soInfo.url }; stream = await play.stream(query);
                    } else if (validation === 'search') {
                        const searchResults = await play.search(query, { limit: 1, source: { soundcloud: 'tracks' } });
                        videoInfo = searchResults[0]; stream = await play.stream(videoInfo.url); query = videoInfo.url; 
                    }

                    const connection = joinVoiceChannel({ channelId: voiceChannel.id, guildId: interaction.guild.id, adapterCreator: interaction.guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
                    const resource = createAudioResource(stream.stream, { inputType: stream.type });
                    const player = createAudioPlayer();

                    player.play(resource); connection.subscribe(player);
                    musicPlayers[interaction.guild.id] = { connection, player, query };

                    player.on(AudioPlayerStatus.Idle, async () => {
                        const serverPlayer = musicPlayers[interaction.guild.id];
                        if (serverPlayer) {
                            try { 
                                const sConfigs = loadDB('server_configs.json'); const conf = sConfigs[interaction.guild.id] || {};
                                const is247 = conf.voice247 && conf.voice247[client.user.id];
                                if (is247 && serverPlayer.query) {
                                    const newValidation = await play.validate(serverPlayer.query);
                                    let newStream;
                                    if (newValidation === 'yt_video' || newValidation === 'so_track') newStream = await play.stream(serverPlayer.query);
                                    if (newStream) serverPlayer.player.play(createAudioResource(newStream.stream, { inputType: newStream.type }));
                                    return; 
                                }
                                if (!is247 && serverPlayer.connection.state.status !== 'destroyed') serverPlayer.connection.destroy(); 
                            } catch(e) {}
                        }
                    });
                    await interaction.editReply(`🎶 Đã kích hoạt vòng lặp: **${videoInfo.title || videoInfo.name}**`);
                } catch(e) { await interaction.editReply('❌ Lỗi nhạc!'); }
                return;
            }

            if (interaction.commandName === 'stop') {
                 const serverPlayer = musicPlayers[interaction.guild.id];
                 if (serverPlayer) {
                     try {
                         serverPlayer.player.stop();
                         const conf = loadDB('server_configs.json')[interaction.guild.id] || {};
                         if (!(conf.voice247 && conf.voice247[client.user.id]) && serverPlayer.connection.state.status !== 'destroyed') serverPlayer.connection.destroy();
                     } catch(e) {}
                     delete musicPlayers[interaction.guild.id];
                     return interaction.reply('🛑 Đã dừng!');
                 }
            }

            if (interaction.commandName === 'clear') {
                if (!isLocalAdmin(interaction.member)) return interaction.reply({ content: "❌ Bạn không có quyền xóa tin nhắn!", flags: MessageFlags.Ephemeral });
                const amount = interaction.options.getInteger('amount');
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                try {
                    const deletedMessages = await interaction.channel.bulkDelete(amount, true);
                    await interaction.editReply(`✅ Đã xóa **${deletedMessages.size}** tin nhắn.`);
                } catch (error) { await interaction.editReply("❌ Lỗi xóa tin nhắn."); }
            }

            return;
        }

    } catch (error) {
        console.error("🚨 Lỗi Interaction:", error);
        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({ content: '❌ Đã xảy ra lỗi khi thực hiện lệnh này. Vui lòng báo lại cho Admin!', flags: MessageFlags.Ephemeral });
            } else {
                await interaction.reply({ content: '❌ Đã xảy ra lỗi khi thực hiện lệnh này. Vui lòng báo lại cho Admin!', flags: MessageFlags.Ephemeral });
            }
        } catch (e) {}
    }
});

// ==========================================
// 🌐 NHẬN WEBHOOK TỪ PAYOS ĐỂ BÁO TIỀN VỀ
// ==========================================
if (isMainBot) {
const express = require('express');
    const cors = require('cors');
    const app = express();
    app.use(express.json());
    app.use(cors({
        origin: '*', 
        methods: ['GET', 'POST', 'OPTIONS', 'PUT', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
    }));
    app.options('*', cors());
    if (!fs.existsSync(db('web_users.json'))) saveDB('web_users.json', {});
    
    // Lưu tạm OTP
    const pendingWebRegisters = new Map();

    // ==========================================
    // 🌐 API CHO WEBSITE
    // ==========================================

    // 1. GỬI OTP ĐĂNG KÝ
    // 1. GỬI OTP ĐĂNG KÝ (BẢN CÓ LOG THEO DÕI)
    app.post('/api/send-otp', async (req, res) => {
        const { email, username, password } = req.body;
        console.log(`[API-OTP] 📩 Nhận được yêu cầu tạo tài khoản từ: ${username} | Email: ${email}`);

        const users = loadDB('web_users.json');

        if (!email || !username || !password) return res.json({ success: false, message: 'Điền đủ thông tin đi sếp!' });
        if (users[username]) return res.json({ success: false, message: 'Tên tài khoản này đã có người xài rồi!' });

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        pendingWebRegisters.set(email, { username, password, otp, expires: Date.now() + 300000 });

        try {
            console.log(`[API-OTP] ⏳ Đang kết nối tới máy chủ Gmail...`);
            await transporter.sendMail({
                from: `"TxH Store" <${EMAIL_CUA_SEP}>`,
                to: email,
                subject: 'Mã OTP Đăng Ký Web TxH Store',
                html: `<h3>Chào ${username},</h3><p>Mã OTP của bạn là: <b style="color:red; font-size: 20px;">${otp}</b></p><p>Hết hạn sau 5 phút nhé.</p>`
            });
            console.log(`[API-OTP] ✅ Đã gửi Gmail thành công! Trả kết quả về Web.`);
            res.json({ success: true, message: 'Đã gửi OTP qua Email!' });
        } catch (error) {
            console.error(`[API-OTP] ❌ LỖI GỬI MAIL RỒI SẾP ƠI:`, error);
            res.json({ success: false, message: 'Lỗi gửi mail! Xem lại log trên Panel.' });
        }
    });

    // 2. XÁC NHẬN OTP & TẠO TÀI KHOẢN
    app.post('/api/verify-otp', (req, res) => {
        const { email, otp } = req.body;
        const pendingUser = pendingWebRegisters.get(email);

        if (!pendingUser || Date.now() > pendingUser.expires) return res.json({ success: false, message: 'OTP hết hạn hoặc không tồn tại!' });
        if (pendingUser.otp !== otp) return res.json({ success: false, message: 'Mã OTP sai rồi!' });

        // Tạo tài khoản và lưu vào web_users.json
        const users = loadDB('web_users.json');
        users[pendingUser.username] = {
            email: email,
            password: pendingUser.password, // Thực tế nên mã hóa, nhưng tạm thời cứ lưu vậy
            balance: 0,
            role: 'Thành viên',
            created_at: Date.now()
        };
        saveDB('web_users.json', users);
        pendingWebRegisters.delete(email);

        res.json({ success: true, message: 'Đăng ký thành công! Hãy đăng nhập.' });
    });

    // 3. ĐĂNG NHẬP
    // 3. ĐĂNG NHẬP
    app.post('/api/login', (req, res) => {
        const { username, password } = req.body;
        const users = loadDB('web_users.json');

        if (users[username] && users[username].password === password) {
            const userInfo = { ...users[username], username };
            delete userInfo.password; 
            res.json({ success: true, message: 'Đăng nhập thành công!', user: userInfo });
        } else {
            res.json({ success: false, message: 'Sai tài khoản hoặc mật khẩu!' });
        }
    });

    // ==========================================
    // 4. API TẠO MÃ QR PAYOS CHO WEB
    // ==========================================
    app.post('/api/create-payment-link', async (req, res) => {
        try {
            const { amount, username } = req.body;
            
            // Tạo mã đơn hàng ngẫu nhiên
            const orderCode = Number(String(Date.now()).slice(-6) + Math.floor(Math.random() * 1000)); 
            
            // Lưu vào chờ thanh toán (Gắn thêm chữ WEB_ để Bot biết đơn này từ website)
            const pendingOrders = loadDB('pending_orders.json'); 
            pendingOrders[orderCode.toString()] = "WEB_" + username; 
            saveDB('pending_orders.json', pendingOrders);

            const body = {
                orderCode: orderCode,
                amount: amount,
                description: `Nap tien ${username}`.substring(0, 25), // PayOS không nhận tiếng Việt có dấu
                returnUrl: "http://txhstore.onlinewebshop.net",
                cancelUrl: "http://txhstore.onlinewebshop.net"
            };

            const paymentLinkRes = await payosTrung.createPaymentLink(body);
            res.json({ success: true, checkoutUrl: paymentLinkRes.checkoutUrl });
        } catch (error) {
            console.error("Lỗi tạo PayOS cho Web:", error);
            res.status(500).json({ success: false, message: "Lỗi Server Bot khi tạo QR" });
        }
    });

    // ==========================================
    // 5. WEBHOOK NHẬN TIỀN VÀ CỘNG SỐ DƯ
    // ==========================================
    app.post('/payos-webhook-trung', async (req, res) => {
        try { const webhookData = payosTrung.verifyPaymentWebhookData(req.body); if (webhookData.code === '00') sendWebhookToDiscord(webhookData, "TRUNG"); res.json({ success: true }); } catch (error) { res.json({ success: false }); }
    });

    app.post('/payos-webhook-hieu', async (req, res) => {
        try { const webhookData = payosHieu.verifyPaymentWebhookData(req.body); if (webhookData.code === '00') sendWebhookToDiscord(webhookData, "HIẾU"); res.json({ success: true }); } catch (error) { res.json({ success: false }); }
    });

    const sendWebhookToDiscord = (data, owner) => {
        const pendingOrders = loadDB('pending_orders.json');
        const buyerId = pendingOrders[data.orderCode.toString()];
        let buyerMention = "Không xác định";

        // Kiểm tra xem đơn là của Discord hay của Web
        if (buyerId && buyerId.startsWith("WEB_")) {
            const webUsername = buyerId.replace("WEB_", "");
            buyerMention = `Khách Web: **${webUsername}**`;
            
// 🔴 TỰ ĐỘNG CỘNG TIỀN VÀO MYSQL CỦA TRANG WEB
        const callbackUrl = `http://txhstore.onlinewebshop.net/api_callback.php?secret=TXH_VIP_AUTO_BANK_2026&username=${encodeURIComponent(webUsername)}&amount=${data.amount}`;

        fetch(callbackUrl)
            .then(res => res.json())
            .then(json => {
                if (json.success) console.log(`[PAYOS] Đã cộng ${data.amount}đ cho ${webUsername} vào thẳng MySQL!`);
                else console.log(`[PAYOS] Lỗi cộng tiền MySQL:`, json.message);
            })
            .catch(err => console.log(`[PAYOS] Lỗi không gọi được file PHP:`, err));
        } else if (buyerId) {
            buyerMention = `<@${buyerId}>`;
        }

        if (buyerId) { delete pendingOrders[data.orderCode.toString()]; saveDB('pending_orders.json', pendingOrders); }

        const senderName = data.counterAccountName || "Không xác định";
        const senderBank = data.counterAccountBankName || "Không rõ";
        const senderSTK = data.counterAccountNumber || "Không rõ";

        client.guilds.cache.forEach(async (guild) => {
            const conf = loadDB('server_configs.json')[guild.id];
            if (conf && conf.payosChannelId) {
                const logChannel = guild.channels.cache.get(cleanId(conf.payosChannelId));
                if (logChannel) {
                    const embed = new EmbedBuilder()
                        .setColor(owner === "TRUNG" ? '#3498db' : '#e67e22')
                        .setAuthor({ name: `💳 BIẾN ĐỘNG SỐ DƯ | TÀI KHOẢN CỦA ${owner}` })
                        .setTitle('>>> CÓ NGƯỜI VỪA CHUYỂN TIỀN ĐẾN! //')
                        .addFields(
                            { name: '👤 Người nạp', value: buyerMention, inline: true },
                            { name: '🏦 Tên người chuyển', value: `\`${senderName}\``, inline: true },
                            { name: '💳 Từ tài khoản', value: `\`${senderBank} - ${senderSTK}\``, inline: false },
                            { name: '💰 Số tiền', value: `**+${data.amount.toLocaleString('vi-VN')} VNĐ**`, inline: true },
                            { name: '📝 Nội dung', value: `\`${data.description}\``, inline: true },
                            { name: '🔢 Mã đơn', value: `\`${data.orderCode}\``, inline: true }
                        )
                        .setTimestamp().setFooter({ text: 'T H E  H Y P E  S H O P  |  Auto Bank' });
                    
                    const pingText = (buyerId && !buyerId.startsWith("WEB_")) ? `🎉 Khách hàng ${buyerMention} vừa thanh toán thành công!` : `🎉 ${buyerMention} vừa nạp tiền!`;
                    await logChannel.send({ content: pingText, embeds: [embed] });
                }
            }
        });
    };

    const port = process.env.SERVER_PORT || process.env.PORT || 30253;
    const localtunnel = require('localtunnel');
    const port = process.env.SERVER_PORT || process.env.PORT || 30253;

    app.listen(port, '0.0.0.0', async () => {
        console.log(`✅ Máy chủ đang chạy tại cổng ${port}`);
        try {
            // Đào hầm HTTPS thông ra thế giới
            const tunnel = await localtunnel({ port: port, subdomain: 'api-txh-bot-vip' });
            console.log(`\n======================================================`);
            console.log(`🚀🚀 COPY LINK DƯỚI ĐÂY DÁN VÀO DÒNG 4 CỦA SCRIPT.JS:`);
            console.log(`${tunnel.url}/api`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.log("Lỗi hầm:", err);
        }
    });
} 

client.login(config.token);