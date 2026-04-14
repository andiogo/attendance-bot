const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, Events } = require("discord.js");
const fs = require("fs");
const config = require("./config.json");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
});

const DATA_FILE = "./data.json";

// -------------------- DATA HELPERS --------------------
function loadData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// -------------------- WEEK LOGIC --------------------
function getWeekNumber(startDateStr, currentDate = new Date()) {
  const start = new Date(startDateStr);
  const diff = currentDate - start;
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 7)) + 1;
}

function formatDate(date = new Date()) {
  return date.toISOString().split("T")[0];
}

// -------------------- CREATE WEEK MESSAGE --------------------
async function createWeekMessage(channel) {
  const weekNumber = getWeekNumber(config.startDate);
  const date = formatDate();

  const embed = new EmbedBuilder()
    .setTitle(`📅 Attendance — Week ${weekNumber}`)
    .setDescription(`Date: ${date}`)
    .setColor(0x00AE86);

  const button = new ButtonBuilder()
    .setCustomId("mark_attendance")
    .setLabel("Mark Attendance")
    .setStyle(ButtonStyle.Primary);

  const row = new ActionRowBuilder().addComponents(button);

  const message = await channel.send({
    embeds: [embed],
    components: [row]
  });

  return { message, weekNumber, date };
}

// -------------------- BOT READY --------------------
client.once(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user.tag}`);

  const channel = client.channels.cache.find(
    c => c.name === config.channelName
  );

  if (!channel) {
    console.error("Channel not found");
    return;
  }

  await createWeekMessage(channel);
});

// -------------------- INTERACTIONS --------------------
client.on(Events.InteractionCreate, async interaction => {

  // BUTTON CLICK
  if (interaction.isButton() && interaction.customId === "mark_attendance") {

    const menu = new StringSelectMenuBuilder()
      .setCustomId("select_attendance")
      .setPlaceholder("Select attendees")
      .setMinValues(1)
      .setMaxValues(config.team.length)
      .addOptions(
        config.team.map(p => ({
          label: p.name,
          value: p.id
        }))
      );

    const row = new ActionRowBuilder().addComponents(menu);

    await interaction.reply({
      content: "Select who attended:",
      components: [row],
      ephemeral: true
    });
  }

  // SELECT MENU
  if (interaction.isStringSelectMenu() && interaction.customId === "select_attendance") {

    const selected = interaction.values;

    const data = loadData();

    const weekNumber = getWeekNumber(config.startDate);
    const date = formatDate();

    const key = `week_${weekNumber}_${date}`;

    const presentNames = config.team
      .filter(p => selected.includes(p.id))
      .map(p => p.name);

    const absentNames = config.team
      .filter(p => !selected.includes(p.id))
      .map(p => p.name);

    data.weeks[key] = {
      weekNumber,
      date,
      present: selected,
      createdAt: new Date().toISOString()
    };

    saveData(data);

    await interaction.update({
      content:
`📅 Week ${weekNumber} (${date})

✅ PRESENT:
${presentNames.join("\n")}

❌ ABSENT:
${absentNames.join("\n")}

Saved successfully.`,
      components: []
    });
  }
});

client.login(config.token);
