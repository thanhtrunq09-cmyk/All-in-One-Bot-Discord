const { EmbedBuilder } = require('discord.js');
const config = require('../config.json');

async function logViolation(message, reason) {
    const logChannel = message.guild.channels.cache.get(config.logChannelId);
    if (!logChannel) return;

    const embed = new EmbedBuilder()
        .setTitle('🛡️ Anti-Spam Triggered')
        .setColor('#FF0000')
        .addFields(
            { name: 'User', value: `${message.author.tag} (${message.author.id})`, inline: true },
            { name: 'Channel', value: `<#${message.channel.id}>`, inline: true },
            { name: 'Lý do', value: reason }
            // Dòng code hiển thị nội dung tin nhắn đã được gỡ bỏ
        )
        .setTimestamp();

    await logChannel.send({ embeds: [embed] }).catch(console.error);
}

module.exports = { logViolation };