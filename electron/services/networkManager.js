const os = require('os');
const dgram = require('dgram');
const http = require('http');
const https = require('https');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const { ensurePlayitAgent } = require('./runtimeManager');

class NetworkManager extends EventEmitter {
  constructor() {
    super();
    this.playitProcess = null;
    this.playitStatus = {
      state: 'stopped', // stopped | starting | claim_required | online | error
      claimUrl: null,
      tunnels: [],
      logs: [],
      error: null,
    };
    this.upnpGateway = null;
    this.mappedPorts = [];
  }

  /**
   * Récupère l'adresse IP locale LAN de ce PC (ex: 192.168.1.42)
   */
  getLocalIp() {
    const nets = os.networkInterfaces();
    const candidates = [];
    for (const name of Object.keys(nets)) {
      const lower = name.toLowerCase();
      if (lower.includes('vethernet') || lower.includes('vmware') || lower.includes('virtualbox')) {
        continue;
      }
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          candidates.push(net.address);
        }
      }
    }
    return candidates[0] || '127.0.0.1';
  }

  /**
   * Récupère l'IP publique internet (pour le mode UPnP)
   */
  getPublicIp() {
    return new Promise((resolve) => {
      const req = https.get('https://api.ipify.org?format=json', { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data).ip || null);
          } catch {
            resolve(null);
          }
        });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
    });
  }

  /**
   * Mode 1 (Recommandé) : Démarre le tunnel gratuit Playit.gg (zéro port forwarding!)
   */
  async startPlayit() {
    if (this.playitProcess) {
      return this.playitStatus;
    }

    this.playitStatus = {
      state: 'starting',
      claimUrl: null,
      tunnels: [],
      logs: ['Préparation du tunnel Playit.gg...'],
      error: null,
    };
    this.emit('playit-update', this.playitStatus);

    try {
      const exePath = await ensurePlayitAgent((msg) => {
        this._pushPlayitLog(msg);
      });

      this._pushPlayitLog('Démarrage de Playit.gg...');
      const proc = spawn(exePath, [], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.playitProcess = proc;

      const handleChunk = (buf) => {
        const clean = buf
          .toString('utf8')
          .replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '')
          .replace(/\r/g, '\n');

        for (const rawLine of clean.split('\n')) {
          const line = rawLine.trim();
          if (!line) continue;
          this._pushPlayitLog(line);

          // Détecter le lien d'activation (première utilisation uniquement)
          const claimMatch = line.match(/https:\/\/playit\.gg\/claim\/[a-zA-Z0-9_-]+/);
          if (claimMatch) {
            this.playitStatus.claimUrl = claimMatch[0];
            this.playitStatus.state = 'claim_required';
            this.emit('playit-update', this.playitStatus);
          }

          // Détecter les adresses de tunnels actifs (ex: xyz.gl.joinmc.link => 127.0.0.1:25565)
          const tunnelMatch = line.match(
            /([a-z0-9.-]+\.(?:joinmc\.link|ply\.gg|playit\.gg)(?::\d+)?)\s*(?:=>|->)\s*([0-9.:]+)/i
          );
          if (tunnelMatch) {
            const publicAddr = tunnelMatch[1];
            const localTarget = tunnelMatch[2];
            if (!this.playitStatus.tunnels.some((t) => t.publicAddr === publicAddr)) {
              this.playitStatus.tunnels.push({ publicAddr, localTarget });
            }
            this.playitStatus.state = 'online';
            this.playitStatus.claimUrl = null;
            this.emit('playit-update', this.playitStatus);
          }

          if (
            line.toLowerCase().includes('tunnel running') ||
            line.toLowerCase().includes('tunnels:')
          ) {
            if (this.playitStatus.state !== 'claim_required') {
              this.playitStatus.state = 'online';
              this.emit('playit-update', this.playitStatus);
            }
          }
        }
      };

      proc.stdout.on('data', handleChunk);
      proc.stderr.on('data', handleChunk);

      proc.on('exit', (code) => {
        this.playitProcess = null;
        this.playitStatus.state = 'stopped';
        this._pushPlayitLog(`Tunnel Playit.gg arrêté (code ${code ?? 0}).`);
        this.emit('playit-update', this.playitStatus);
      });

      proc.on('error', (err) => {
        this.playitProcess = null;
        this.playitStatus.state = 'error';
        this.playitStatus.error = err.message;
        this._pushPlayitLog(`Erreur Playit.gg : ${err.message}`);
        this.emit('playit-update', this.playitStatus);
      });

      return this.playitStatus;
    } catch (err) {
      this.playitStatus.state = 'error';
      this.playitStatus.error = err.message;
      this._pushPlayitLog(`Erreur : ${err.message}`);
      this.emit('playit-update', this.playitStatus);
      return this.playitStatus;
    }
  }

  stopPlayit() {
    if (this.playitProcess) {
      try {
        this.playitProcess.kill();
      } catch {}
      this.playitProcess = null;
    }
    this.playitStatus.state = 'stopped';
    this.playitStatus.tunnels = [];
    this.emit('playit-update', this.playitStatus);
    return this.playitStatus;
  }

  getPlayitStatus() {
    return this.playitStatus;
  }

  _pushPlayitLog(line) {
    this.playitStatus.logs.push(line);
    if (this.playitStatus.logs.length > 60) {
      this.playitStatus.logs = this.playitStatus.logs.slice(-60);
    }
    this.emit('playit-update', this.playitStatus);
  }

  /**
   * Mode 2 : Ouverture automatique des ports via UPnP IGD (Box Internet)
   * Implémentation 100% pure Node.js (SSDP + SOAP) sans module natif C++
   */
  async discoverUpnpGateway(timeoutMs = 3500) {
    return new Promise((resolve) => {
      const socket = dgram.createSocket('udp4');
      const searchTargets = [
        'urn:schemas-upnp-org:device:InternetGatewayDevice:1',
        'urn:schemas-upnp-org:service:WANIPConnection:1',
        'urn:schemas-upnp-org:service:WANPPPConnection:1',
      ];

      let resolved = false;
      const done = (val) => {
        if (resolved) return;
        resolved = true;
        try { socket.close(); } catch {}
        resolve(val);
      };

      const timer = setTimeout(() => done(null), timeoutMs);

      socket.on('message', async (msg) => {
        const text = msg.toString('utf8');
        const locMatch = text.match(/LOCATION:\s*(http[^\r\n]+)/i);
        if (!locMatch) return;
        const location = locMatch[1].trim();
        try {
          const control = await this._parseUpnpDescription(location);
          if (control) {
            clearTimeout(timer);
            this.upnpGateway = control;
            done(control);
          }
        } catch {
          // try next response
        }
      });

      socket.on('error', () => {
        clearTimeout(timer);
        done(null);
      });

      socket.bind(() => {
        for (const st of searchTargets) {
          const packet = Buffer.from(
            [
              'M-SEARCH * HTTP/1.1',
              'HOST: 239.255.255.250:1900',
              'MAN: "ssdp:discover"',
              'MX: 2',
              `ST: ${st}`,
              '',
              '',
            ].join('\r\n')
          );
          socket.send(packet, 0, packet.length, 1900, '239.255.255.250');
        }
      });
    });
  }

  _parseUpnpDescription(locationUrl) {
    return new Promise((resolve, reject) => {
      http
        .get(locationUrl, { timeout: 3000 }, (res) => {
          let xml = '';
          res.on('data', (c) => (xml += c));
          res.on('end', () => {
            const serviceMatch = xml.match(
              /<service>[\s\S]*?<serviceType>(urn:schemas-upnp-org:service:WAN(?:IP|PPP)Connection:\d+)<\/serviceType>[\s\S]*?<controlURL>([^<]+)<\/controlURL>[\s\S]*?<\/service>/i
            );
            if (!serviceMatch) return resolve(null);
            const serviceType = serviceMatch[1].trim();
            const controlPath = serviceMatch[2].trim();
            const controlUrl = new URL(controlPath, locationUrl).toString();
            resolve({ serviceType, controlUrl, locationUrl });
          });
        })
        .on('error', reject);
    });
  }

  _upnpSoapRequest(gateway, action, bodyXml) {
    return new Promise((resolve, reject) => {
      const envelope = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
  <s:Body>
    <u:${action} xmlns:u="${gateway.serviceType}">
      ${bodyXml}
    </u:${action}>
  </s:Body>
</s:Envelope>`;

      const u = new URL(gateway.controlUrl);
      const req = http.request(
        {
          hostname: u.hostname,
          port: u.port || 80,
          path: u.pathname + u.search,
          method: 'POST',
          timeout: 4000,
          headers: {
            'Content-Type': 'text/xml; charset="utf-8"',
            'Content-Length': Buffer.byteLength(envelope),
            SOAPAction: `"${gateway.serviceType}#${action}"`,
          },
        },
        (res) => {
          let resp = '';
          res.on('data', (c) => (resp += c));
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(resp);
            } else {
              reject(new Error(`UPnP HTTP ${res.statusCode}`));
            }
          });
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('UPnP timeout'));
      });
      req.write(envelope);
      req.end();
    });
  }

  async openUpnpPorts(ports, description = 'SquadHost') {
    const gateway = this.upnpGateway || (await this.discoverUpnpGateway());
    if (!gateway) {
      return {
        ok: false,
        reason:
          'Ta box internet ne répond pas en UPnP (ou UPnP est désactivé). Utilise le Tunnel Playit.gg en 1 clic !',
      };
    }

    const localIp = this.getLocalIp();
    const opened = [];
    const errors = [];

    for (const item of ports) {
      const protocols = item.protocol === 'BOTH' ? ['TCP', 'UDP'] : [item.protocol || 'UDP'];
      for (const proto of protocols) {
        try {
          await this._upnpSoapRequest(
            gateway,
            'AddPortMapping',
            `<NewRemoteHost></NewRemoteHost>
             <NewExternalPort>${item.port}</NewExternalPort>
             <NewProtocol>${proto}</NewProtocol>
             <NewInternalPort>${item.port}</NewInternalPort>
             <NewInternalClient>${localIp}</NewInternalClient>
             <NewEnabled>1</NewEnabled>
             <NewPortMappingDescription>${description}</NewPortMappingDescription>
             <NewLeaseDuration>0</NewLeaseDuration>`
          );
          opened.push({ port: item.port, protocol: proto });
          this.mappedPorts.push({ port: item.port, protocol: proto });
        } catch (err) {
          errors.push(`${proto}/${item.port}: ${err.message}`);
        }
      }
    }

    const publicIp = await this.getPublicIp();
    return {
      ok: opened.length > 0,
      opened,
      errors,
      localIp,
      publicIp,
    };
  }

  async closeAllUpnpPorts() {
    if (!this.upnpGateway || this.mappedPorts.length === 0) return;
    for (const item of this.mappedPorts) {
      try {
        await this._upnpSoapRequest(
          this.upnpGateway,
          'DeletePortMapping',
          `<NewRemoteHost></NewRemoteHost>
           <NewExternalPort>${item.port}</NewExternalPort>
           <NewProtocol>${item.protocol}</NewProtocol>`
        );
      } catch {
        // ignore cleanup errors
      }
    }
    this.mappedPorts = [];
  }

  /**
   * Ajoute automatiquement les règles Pare-feu Windows (avec demande UAC propre)
   * pour éviter que Windows bloque les potes en LAN / UPnP
   */
  openWindowsFirewall(ports, serverName = 'SquadHost') {
    return new Promise((resolve) => {
      const safeName = String(serverName || 'SquadHost').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 32) || 'SquadHost';
      const cmds = [];
      for (const item of ports || []) {
        const portNum = Number(item.port);
        if (!portNum || portNum < 1 || portNum > 65535) continue;
        const protos = item.protocol === 'BOTH' ? ['TCP', 'UDP'] : [item.protocol || 'UDP'];
        for (const proto of protos) {
          const ruleName = `SquadHost - ${safeName} (${proto} ${portNum})`;
          cmds.push(
            `netsh advfirewall firewall delete rule name="${ruleName}" >$null 2>&1; ` +
            `netsh advfirewall firewall add rule name="${ruleName}" dir=in action=allow protocol=${proto} localport=${portNum}`
          );
        }
      }

      if (cmds.length === 0) {
        return resolve({ ok: false, error: 'Aucun port valide à ouvrir.' });
      }

      const fullScript = cmds.join('; ');
      const encoded = Buffer.from(fullScript, 'utf16le').toString('base64');

      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-NonInteractive','-EncodedCommand','${encoded}'`,
        ],
        { windowsHide: true, timeout: 60000 },
        (err) => {
          if (err) {
            return resolve({
              ok: false,
              error: 'Autorisation Windows annulée ou refusée. Tu peux réessayer en cliquant sur Oui.',
            });
          }
          resolve({
            ok: true,
            rulesCount: cmds.length,
            message: `${cmds.length} règle(s) Pare-feu Windows ajoutée(s) avec succès !`,
          });
        }
      );
    });
  }
}

module.exports = {
  NetworkManager,
};
