require("dotenv").config();
const { Client, GatewayIntentBits, ChannelType, REST, Routes, SlashCommandBuilder } = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const categoryIds = process.env.TICKET_CATEGORY_IDS.split(",");

// -------- SLASH COMMAND --------
const commands = [
  new SlashCommandBuilder()
    .setName("cmd")
    .setDescription("Check current ticket volume")
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("Registering slash command...");
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log("Slash command registered");
  } catch (err) {
    console.error(err);
  }
})();

// -------- STATUS SYSTEM --------
let lastMessage = null;

function getStatus(count) {
  if (count <= 5) return "🔵 Very Low Volume (Expect swifter responses)";
  if (count <= 30) return "🟢 Low Volume (Normal Operations)";
  if (count <= 60) return "🟡 Moderate Volume (Busy/Elevated)";
  if (count <= 100) return "🔴 High Volume (Expect Delays)";
  return "🟣 Critical Volume (Overloaded/Expect Long Delays)";
}

async function getTicketCount(guild) {
  await guild.channels.fetch();

  const tickets = guild.channels.cache.filter(c =>
    c.type === ChannelType.GuildText &&
    categoryIds.includes(c.parentId)
  );

  return tickets.size;
}

async function update() {
  const guild = await client.guilds.fetch(process.env.GUILD_ID);
  const statusChannel = await guild.channels.fetch(process.env.STATUS_CHANNEL_ID);

  const count = await getTicketCount(guild);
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

// -------- EVENTS --------
client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  update();
  setInterval(update, 5 * 60 * 1000);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "cmd") {
    const guild = await client.guilds.fetch(process.env.GUILD_ID);
    const count = await getTicketCount(guild);
    const status = getStatus(count);

    await interaction.reply({
      content: `${status}\nActive Tickets: ${count}`,
      ephemeral: true
    });
  }
});

client.login(process.env.TOKEN);
