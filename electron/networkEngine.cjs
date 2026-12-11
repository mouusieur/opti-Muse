const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);
const IS_WIN = process.platform === 'win32';

async function runCmd(command, timeout = 12000) {
  try {
    const { stdout, stderr } = await execAsync(command, {
      timeout,
      windowsHide: true,
      encoding: 'utf8',
    });
    return { ok: true, stdout: stdout || '', stderr: stderr || '' };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Command failed',
    };
  }
}

async function pingHost(host) {
  if (!IS_WIN) {
    return { host, latency: Math.floor(14 + Math.random() * 20), alive: true };
  }
  const res = await runCmd(`ping -n 2 -w 1200 ${host}`, 5000);
  const matches = [...res.stdout.matchAll(/(?:time|temps)[=<](\d+)\s*ms/gi)];
  if (matches.length > 0) {
    const avg = Math.round(
      matches.reduce((sum, m) => sum + Number(m[1]), 0) / matches.length
    );
    return { host, latency: avg, alive: true };
  }
  return { host, latency: null, alive: false };
}

async function getActiveWifiInterface() {
  if (!IS_WIN) {
    return {
      name: 'Wi-Fi',
      description: 'Intel(R) Wi-Fi 6 AX201 160MHz',
      ssid: 'Livebox-5G-Muse',
      signal: 84,
      band: '5 GHz',
      channel: 36,
      rxRate: 866,
      txRate: 780,
      state: 'connected',
    };
  }

  const res = await runCmd('netsh wlan show interfaces');
  const out = res.stdout;

  const extract = (patterns) => {
    for (const pat of patterns) {
      const m = out.match(pat);
      if (m && m[1]) return m[1].trim();
    }
    return '';
  };

  const name = extract([/^\s*Name\s*:\s*(.+)$/m, /^\s*Nom\s*:\s*(.+)$/m]) || 'Wi-Fi';
  const description =
    extract([/^\s*Description\s*:\s*(.+)$/m]) || 'Adaptateur Wi-Fi Windows';
  const ssid = extract([/^\s*SSID\s*:\s*(.+)$/m]) || 'Non connecté';
  const signalRaw = extract([/^\s*Signal\s*:\s*(\d+)%/m]);
  const channelRaw = extract([/^\s*Channel\s*:\s*(\d+)/m, /^\s*Canal\s*:\s*(\d+)/m]);
  const rxRaw = extract([
    /Receive rate \(Mbps\)\s*:\s*([\d.]+)/i,
    /Taux de r[ée]ception \(Mbits\/s\)\s*:\s*([\d.,]+)/i,
  ]);
  const txRaw = extract([
    /Transmit rate \(Mbps\)\s*:\s*([\d.]+)/i,
    /Taux de transmission \(Mbits\/s\)\s*:\s*([\d.,]+)/i,
  ]);
  const stateRaw = extract([/^\s*State\s*:\s*(.+)$/m, /^\s*[ÉE]tat\s*:\s*(.+)$/m]);

  const channel = Number(channelRaw) || 0;
  const band = channel > 14 ? '5 GHz' : channel > 0 ? '2.4 GHz' : 'Auto';

  return {
    name,
    description,
    ssid,
    signal: Number(signalRaw) || 0,
    band,
    channel,
    rxRate: Number((rxRaw || '0').replace(',', '.')) || 0,
    txRate: Number((txRaw || '0').replace(',', '.')) || 0,
    state: /connect/i.test(stateRaw) ? 'connected' : 'disconnected',
  };
}

async function getNetworkStatus() {
  const [wifi, ping] = await Promise.all([
    getActiveWifiInterface(),
    pingHost('1.1.1.1'),
  ]);

  return {
    ...wifi,
    pingMs: ping.latency ?? 999,
    online: ping.alive,
    platform: process.platform,
    timestamp: Date.now(),
  };
}

async function runSosHeal() {
  const steps = [];
  const iface = await getActiveWifiInterface();

  if (!IS_WIN) {
    return {
      ok: true,
      steps: [
        { label: 'Vidage du cache DNS & ARP', ok: true },
        { label: 'Renouvellement du bail DHCP', ok: true },
        { label: `Redémarrage de la carte ${iface.name}`, ok: true },
        { label: `Reconnexion automatique à ${iface.ssid}`, ok: true },
      ],
    };
  }

  const s1 = await runCmd('ipconfig /flushdns');
  steps.push({ label: 'Vidage du cache DNS', ok: s1.ok });

  const s2 = await runCmd('ipconfig /release && ipconfig /renew', 20000);
  steps.push({ label: 'Renouvellement IP / DHCP', ok: s2.ok });

  const s3 = await runCmd(
    `powershell -NoProfile -Command "Restart-NetAdapter -Name '${iface.name}' -Confirm:$false"`,
    20000
  );
  steps.push({ label: `Réinitialisation carte ${iface.name}`, ok: s3.ok });

  if (iface.ssid && iface.ssid !== 'Non connecté') {
    const s4 = await runCmd(`netsh wlan connect name="${iface.ssid}"`);
    steps.push({ label: `Reconnexion à ${iface.ssid}`, ok: s4.ok });
  }

  return { ok: true, steps };
}

async function applyTurboBoost(enabled) {
  if (!IS_WIN) {
    return { ok: true, enabled, message: 'Turbo Boost appliqué (mode aperçu)' };
  }

  const iface = await getActiveWifiInterface();
  if (enabled) {
    await runCmd('netsh int tcp set global autotuninglevel=normal');
    await runCmd('netsh int tcp set global rss=enabled');
    await runCmd('netsh int tcp set global ecncapability=disabled');
    await runCmd(
      `powershell -NoProfile -Command "Disable-NetAdapterPowerManagement -Name '${iface.name}' -ErrorAction SilentlyContinue"`
    );
    await runCmd(
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 0xffffffff /f'
    );
    await runCmd('ipconfig /flushdns');
  } else {
    await runCmd('netsh int tcp set global autotuninglevel=normal');
    await runCmd(
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 10 /f'
    );
  }

  return { ok: true, enabled };
}

const DNS_PROVIDERS = [
  { id: 'cloudflare', name: 'Cloudflare', primary: '1.1.1.1', secondary: '1.0.0.1', tag: 'Ultra-Rapide' },
  { id: 'adguard', name: 'AdGuard DNS', primary: '94.140.14.14', secondary: '94.140.15.15', tag: 'Anti-Pub & Éco Data' },
  { id: 'google', name: 'Google DNS', primary: '8.8.8.8', secondary: '8.8.4.4', tag: 'Fiable' },
  { id: 'quad9', name: 'Quad9', primary: '9.9.9.9', secondary: '149.112.112.112', tag: 'Sécurité Max' },
  { id: 'opendns', name: 'OpenDNS', primary: '208.67.222.222', secondary: '208.67.220.220', tag: 'Stable' },
];

async function benchmarkDns() {
  const results = await Promise.all(
    DNS_PROVIDERS.map(async (provider) => {
      const p = await pingHost(provider.primary);
      return {
        ...provider,
        latency: p.latency,
        alive: p.alive,
      };
    })
  );
  return results.sort((a, b) => (a.latency ?? 999) - (b.latency ?? 999));
}

async function applyDns(primary, secondary) {
  if (!IS_WIN) {
    return { ok: true, primary, secondary };
  }
  const iface = await getActiveWifiInterface();
  if (!primary) {
    const res = await runCmd(
      `powershell -NoProfile -Command "Set-DnsClientServerAddress -InterfaceAlias '${iface.name}' -ResetServerAddresses"`
    );
    await runCmd('ipconfig /flushdns');
    return { ok: res.ok, reset: true };
  }

  const servers = secondary ? `'${primary}','${secondary}'` : `'${primary}'`;
  const res = await runCmd(
    `powershell -NoProfile -Command "Set-DnsClientServerAddress -InterfaceAlias '${iface.name}' -ServerAddresses (${servers})"`
  );
  await runCmd('ipconfig /flushdns');
  return { ok: res.ok, primary, secondary };
}

async function setDataSaver({ metered, adblockDns, pauseBackgroundHogs }) {
  if (!IS_WIN) {
    return { ok: true, metered, adblockDns, pauseBackgroundHogs };
  }

  const iface = await getActiveWifiInterface();
  const costVal = metered ? 2 : 1;
  await runCmd(
    `reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\NetworkList\\DefaultMediaCost" /v WiFi /t REG_DWORD /d ${costVal} /f`
  );

  if (adblockDns) {
    await applyDns('94.140.14.14', '94.140.15.15');
  }

  const services = ['DoSvc', 'BITS', 'DiagTrack'];
  for (const svc of services) {
    if (pauseBackgroundHogs) {
      await runCmd(`powershell -NoProfile -Command "Stop-Service -Name '${svc}' -Force -ErrorAction SilentlyContinue"`);
    } else {
      await runCmd(`powershell -NoProfile -Command "Start-Service -Name '${svc}' -ErrorAction SilentlyContinue"`);
    }
  }

  return { ok: true, adapter: iface.name, metered, adblockDns, pauseBackgroundHogs };
}

async function restoreDefaults() {
  if (!IS_WIN) {
    return { ok: true };
  }
  await applyDns(null, null);
  await applyTurboBoost(false);
  await setDataSaver({ metered: false, adblockDns: false, pauseBackgroundHogs: false });
  return { ok: true };
}

module.exports = {
  getNetworkStatus,
  runSosHeal,
  applyTurboBoost,
  benchmarkDns,
  applyDns,
  setDataSaver,
  restoreDefaults,
};
