require("dotenv").config();
const { Client, GatewayIntentBits, ChannelType } = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

let lastMessage = null;

const categoryIds = process.env.TICKET_CATEGORY_IDS.split(",");

function getStatus(count) {
  if (count <= 5) return "🔵 Very Low Volume (Expect swifter responses)";
  if (count <= 30) return "🟢 Low Volume (Normal Operations)";
  if (count <= 60) return "🟡 Moderate Volume (Busy/Elevated)";
  if (count <= 100) return "🔴 High Volume (Expect Delays)";
  return "🟣 Critical Volume (Overloaded/Expect Long Delays)";
}

async function update() {
  const guild = await client.guilds.fetch(process.env.GUILD_ID);
  await guild.channels.fetch();

  const statusChannel = await guild.channels.fetch(process.env.STATUS_CHANNEL_ID);

  const tickets = guild.channels.cache.filter(c =>
    c.type === ChannelType.GuildText &&
    categoryIds.includes(c.parentId)
  );

  const count = tickets.size;
  const status = getStatus(count);

  const content = `## ${status}
Active Tickets: ${count}
Last Updated: <t:${Math.floor(Date.now()/1000)}:R>`;

  if (!lastMessage) {
    lastMessage = await statusChannel.send(content);
  } else {
    await lastMessage.edit(content);
  }
}

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);

  update();
  setInterval(update, 2 * 60 * 1000);
});

client.login(process.env.TOKEN);