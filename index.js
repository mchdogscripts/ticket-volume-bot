require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const categoryIds = process.env.TICKET_CATEGORY_IDS.split(",");

// -------- SLASH COMMANDS (ALL ADMIN ONLY) --------
const commands = [
  new SlashCommandBuilder()
    .setName("cmd")
    .setDescription("Check current ticket volume")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("dashboard")
    .setDescription("Send the full TicketVolumeTracker dashboard")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ticketboterror")
    .setDescription("Notify users about ticket bot issues")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("tempclosetickets")
    .setDescription("Notify users that tickets are temporarily unavailable")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("Registering slash commands...");
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log("Slash commands registered");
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

function getStatusLabel(count) {
  if (count <= 5) return "Very Low Volume";
  if (count <= 30) return "Low Volume / Normal Operations";
  if (count <= 60) return "Moderate Volume / Busy";
  if (count <= 100) return "High Volume / Expect Delays";
  return "Critical Volume / Overloaded";
}

function getResponseEstimate(count) {
  if (count <= 5) return "Estimated Response Time: Very fast";
  if (count <= 30) return "Estimated Response Time: Normal";
  if (count <= 60) return "Estimated Response Time: Slight delays possible";
  if (count <= 100) return "Estimated Response Time: Delays expected";
  return "Estimated Response Time: Long delays expected";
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

function buildDashboard(count) {
  const status = getStatus(count);
  const label = getStatusLabel(count);
  const estimate = getResponseEstimate(count);
  const timestamp = Math.floor(Date.now() / 1000);

  return `# TicketVolumeTracker
### by machudog

━━━━━━━━━━━━━━━━━━━━

## ✅ All Systems Operational

**Current Status:** ${status}  
**Volume Classification:** ${label}  
**Active Tickets:** ${count}  
**Last System Refresh:** <t:${timestamp}:F>  
**Relative Update Time:** <t:${timestamp}:R>  

━━━━━━━━━━━━━━━━━━━━

## 📊 Ticket Volume Analysis

Tracked Categories: ${categoryIds.length}  
Update Cycle: Every 5 minutes  
System Mode: Production  

━━━━━━━━━━━━━━━━━━━━

## 🧠 Operational Summary

${estimate}

━━━━━━━━━━━━━━━━━━━━

## ⚙️ System Diagnostics

Bot Status: Online  
Ticket Scanner: Active  
Category Monitor: Active  

━━━━━━━━━━━━━━━━━━━━`;
}

// -------- EVENTS --------
client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  update();
  setInterval(update, 5 * 60 * 1000);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const guild = await client.guilds.fetch(process.env.GUILD_ID);
  const statusChannel = await guild.channels.fetch(process.env.STATUS_CHANNEL_ID);

  // ---- /cmd ----
  if (interaction.commandName === "cmd") {
    const count = await getTicketCount(guild);
    const status = getStatus(count);

    await interaction.reply({
      content: `${status}\nActive Tickets: ${count}`,
      ephemeral: true
    });
  }

  // ---- /dashboard ----
  if (interaction.commandName === "dashboard") {
    const count = await getTicketCount(guild);

    await interaction.reply({
      content: buildDashboard(count),
      ephemeral: false
    });
  }

  // ---- /ticketboterror ----
  if (interaction.commandName === "ticketboterror") {
    await statusChannel.send(`🚨 **Ticket System Notice**

We are currently experiencing issues with the ticket system.

Please bear with us — this issue can only be resolved by the developers of TicketTool.

Thank you for your patience.`);

    await interaction.reply({ content: "Sent error notice.", ephemeral: true });
  }

  // ---- /tempclosetickets ----
  if (interaction.commandName === "tempclosetickets") {
    await statusChannel.send(`⚠️ **Support Availability Notice**

Expect slower or no responses — our ticket support team is currently unavailable.

Possible reasons:
• Holidays  
• Staff availability  
• Internal issues  
• Real-life circumstances  
• Maintenance  

We appreciate your patience and understanding.`);

    await interaction.reply({ content: "Sent closure notice.", ephemeral: true });
  }
});

client.login(process.env.TOKEN);
