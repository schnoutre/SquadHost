const https = require('https');
const http = require('http');

function isValidDiscordWebhook(url) {
  return (
    typeof url === 'string' &&
    /^https:\/\/(?:canary\.|ptb\.)?(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/.test(
      url.trim()
    )
  );
}

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const u = new URL(url.trim());
    const data = Buffer.from(JSON.stringify(payload), 'utf8');
    const client = u.protocol === 'https:' ? https : http;

    const req = client.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === 'https:' ? 443 : 80),
        path: u.pathname + u.search,
        method: 'POST',
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': data.length,
          'User-Agent': 'SquadHost-Launcher/1.0',
        },
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ ok: true, statusCode: res.statusCode });
          } else {
            reject(new Error(`Discord a répondu HTTP ${res.statusCode} ${body.slice(0, 120)}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Délai dépassé lors de l’envoi sur Discord.'));
    });
    req.write(data);
    req.end();
  });
}

async function sendDiscordTest(webhookUrl) {
  if (!isValidDiscordWebhook(webhookUrl)) {
    throw new Error(
      'Lien Webhook Discord invalide. Dans Discord : Paramètres du salon → Intégrations → Webhooks → Copier l’URL.'
    );
  }
  return postJson(webhookUrl, {
    username: 'SquadHost',
    embeds: [
      {
        title: '✅ SquadHost est bien connecté à Discord !',
        description:
          'Tes potes recevront maintenant une alerte automatique dès que tu démarres ou arrêtes un serveur !',
        color: 0x10b981,
        footer: { text: 'SquadHost — Serveurs entre potes en 1 clic' },
        timestamp: new Date().toISOString(),
      },
    ],
  });
}

async function notifyServerStarted(webhookUrl, { server, game, address }) {
  if (!isValidDiscordWebhook(webhookUrl)) return { ok: false, skipped: true };

  const fields = [
    { name: '🎮 Jeu', value: game?.name || server.gameId, inline: true },
    { name: '👥 Places', value: `${server.maxPlayers} joueurs max`, inline: true },
  ];
  if (address) {
    fields.push({ name: '🌐 Adresse pour rejoindre', value: `\`${address}\``, inline: false });
  }
  if (server.password) {
    fields.push({ name: '🔑 Mot de passe', value: `\`${server.password}\``, inline: true });
  }
  if (game?.joinInstructions) {
    fields.push({ name: '💡 Comment rejoindre', value: game.joinInstructions, inline: false });
  }

  return postJson(webhookUrl, {
    username: 'SquadHost',
    embeds: [
      {
        title: `🟢 Serveur OUVERT : ${server.name}`,
        description: 'Le serveur vient de démarrer ! Venez jouer !',
        color: 0x22c55e,
        fields,
        footer: { text: 'Envoyé automatiquement par SquadHost' },
        timestamp: new Date().toISOString(),
      },
    ],
  });
}

async function notifyServerStopped(webhookUrl, { server, game, reason = null }) {
  if (!isValidDiscordWebhook(webhookUrl)) return { ok: false, skipped: true };

  return postJson(webhookUrl, {
    username: 'SquadHost',
    embeds: [
      {
        title: `🔴 Serveur fermé : ${server.name}`,
        description:
          reason ||
          `Le serveur **${game?.name || server.gameId}** a été sauvegardé et arrêté proprement. À bientôt !`,
        color: 0xf43f5e,
        footer: { text: 'Envoyé automatiquement par SquadHost' },
        timestamp: new Date().toISOString(),
      },
    ],
  });
}

module.exports = {
  isValidDiscordWebhook,
  sendDiscordTest,
  notifyServerStarted,
  notifyServerStopped,
};
